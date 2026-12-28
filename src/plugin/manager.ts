import { randomBytes, randomUUID } from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  AcpxRuntime,
  createFileSessionStore,
  type AcpAgentRegistry,
  type AcpElicitationHandler,
  type AcpPermissionDecision,
  type AcpPermissionHandler,
  type AcpRuntime,
  type AcpRuntimeEnsureInput,
  type AcpRuntimeEvent,
  type AcpRuntimeHandle,
  type AcpRuntimeTurn,
  type AcpRuntimeTurnResult,
} from 'acpx/runtime';
import {
  defaultLiveRegistryDir,
  removeLiveRegistration,
  writeLiveRegistration,
} from '../shared/live-registry.ts';
import {
  buildAgentRegistry,
  defaultAcpxStateDir,
  defaultTargetsFilePath,
  resolveTargets,
} from '../shared/targets.ts';
import {
  listSavedAcpxSessions,
  readSavedAcpxSessionMessages,
  readSavedAcpxSessionOptions,
} from '../shared/session-store-view.ts';
import type {
  BufferedTurnEvent,
  LivePluginRegistration,
  LiveSessionSnapshot,
  PluginStatusPayload,
  ResolvedTarget,
  SessionTokenUsage,
  WaitingItem,
} from '../shared/types.ts';
import { runSessionElicitation, type SessionFormDomain } from './elicitation.ts';
import { buildPermissionClaims } from './permissions.ts';

const EVENT_RING_MAX = 200;
const DEFAULT_PROMPT_TIMEOUT_SEC = 1800;
const TARGETS_CONTEXT_HEADER = '\n\nConfigured ACP targets:\n';

export interface OpenCodeToolCallContext {
  readonly sessionID: string;
  readonly agent: string;
  readonly messageID: string;
  readonly id: string;
  readonly signal: AbortSignal;
  readonly progress: (update: Record<string, unknown>) => Promise<void>;
}

export interface OpenCodePluginBridgeContext {
  readonly directory: string;
  readonly homeDir?: string;
  readonly bridgeScriptPath?: string;
  readonly targetsFilePath?: string;
  readonly sessionsDir?: string;
  readonly liveRegistryDir?: string;
  readonly permission: {
    readonly assert: (input: {
      readonly action: string;
      readonly resources: readonly string[];
      readonly save?: readonly string[];
      readonly metadata?: Record<string, unknown>;
      readonly sessionID: string;
      readonly agent: string;
      readonly source?: { readonly type: 'tool'; readonly messageID: string; readonly id: string };
    }) => Promise<void>;
  };
  readonly session: {
    readonly synthetic: (input: {
      readonly sessionID: string;
      readonly text: string;
      readonly description?: string;
      readonly metadata?: Record<string, string | number | boolean | null | Record<string, unknown>>;
      readonly resume?: boolean;
    }) => Promise<unknown>;
    readonly form?: SessionFormDomain;
  };
}

export interface AcpDelegateInput {
  readonly agent: string;
  readonly prompt: string;
  readonly description?: string;
  readonly sessionKey?: string;
  readonly mode?: 'persistent' | 'oneshot';
  readonly cwd?: string;
  readonly model?: string;
  readonly effort?: string;
  readonly agentMode?: string;
  readonly background?: boolean;
  readonly timeoutSec?: number;
}

export interface AcpSessionActionInput {
  readonly action: 'list' | 'status' | 'events' | 'messages' | 'cancel' | 'set_mode' | 'set_model' | 'close';
  readonly agent?: string;
  readonly sessionKey?: string;
  readonly cwd?: string;
  readonly cursor?: number;
  readonly value?: string;
  readonly discardRemote?: boolean;
  readonly role?: 'all' | 'user' | 'assistant';
  readonly limit?: number;
  readonly last?: boolean;
  readonly includeTools?: boolean;
  readonly includeThinking?: boolean;
}

interface ManagedSessionEntry {
  readonly id: string;
  readonly agent: string;
  readonly sessionKey: string;
  readonly cwd: string;
  readonly target: ResolvedTarget;
  readonly runtime: AcpRuntimeLike;
  readonly isOneshot: boolean;
  handle: AcpRuntimeHandle;
  label?: string;
  state: LiveSessionSnapshot['state'];
  requestId?: string;
  toolTitle?: string;
  lastText?: string;
  error?: string;
  model?: string;
  agentMode?: string;
  effort?: string;
  startedAt?: number;
  updatedAt: number;
  nextCursor: number;
  readonly events: BufferedTurnEvent[];
  readonly waiters: Map<string, WaitingItem>;
  activeTurn: AcpRuntimeTurn | null;
}

type AcpRuntimeLike = Pick<
  AcpRuntime,
  'ensureSession' | 'startTurn' | 'getStatus' | 'setMode' | 'setModel' | 'setConfigOption' | 'cancel' | 'close' | 'shutdown'
>;

export type RuntimeFactory = (options: {
  readonly cwd: string;
  readonly fs: boolean;
  readonly terminal: boolean;
  readonly agentRegistry: AcpAgentRegistry;
}) => AcpRuntimeLike;

export class AcpHarnessManager {
  readonly instanceId: string;
  private readonly host: OpenCodePluginBridgeContext;
  private readonly runtimeFactory: RuntimeFactory;
  private readonly dynamicRegistry: AcpAgentRegistry;
  private readonly runtimesByCaps = new Map<string, AcpRuntimeLike>();
  private readonly sessions = new Map<string, ManagedSessionEntry>();
  private readonly sessionsDir: string;
  private readonly liveDir: string;
  private server: http.Server | null = null;
  private registration: LivePluginRegistration | null = null;
  private closed = false;

  constructor(
    host: OpenCodePluginBridgeContext,
    deps: { readonly runtimeFactory?: RuntimeFactory } = {},
  ) {
    this.host = host;
    this.instanceId = `acp-${process.pid}-${randomBytes(4).toString('hex')}`;
    this.liveDir = host.liveRegistryDir ?? defaultLiveRegistryDir(host.homeDir);

    const dynamicRegistry: AcpAgentRegistry = {
      resolve: (agentName) => {
        const targets = this.listTargets(host.directory);
        return buildAgentRegistry(targets).resolve(agentName);
      },
      list: () => {
        const targets = this.listTargets(host.directory);
        return buildAgentRegistry(targets).list();
      },
    };

    const stateDir = host.sessionsDir ? path.dirname(host.sessionsDir) : defaultAcpxStateDir(host.homeDir);
    this.sessionsDir = host.sessionsDir ?? path.join(stateDir, 'sessions');
    const factory: RuntimeFactory =
      deps.runtimeFactory ??
      ((opts) =>
        new AcpxRuntime({
          cwd: opts.cwd,
          sessionStore: createFileSessionStore({ stateDir }),
          agentRegistry: opts.agentRegistry,
          permissionMode: 'approve-reads',
          nonInteractivePermissions: 'fail',
          elicitationModes: ['form'],
          fs: opts.fs,
          terminal: opts.terminal,
        }));

    this.dynamicRegistry = dynamicRegistry;
    this.runtimeFactory = factory;
  }

  private runtimeForCapabilities(fs: boolean, terminal: boolean): AcpRuntimeLike {
    const key = `${fs}:${terminal}`;
    const existing = this.runtimesByCaps.get(key);
    if (existing) return existing;
    const created = this.runtimeFactory({
      cwd: this.host.directory,
      fs,
      terminal,
      agentRegistry: this.dynamicRegistry,
    });
    this.runtimesByCaps.set(key, created);
    return created;
  }

  async startControlServer(): Promise<LivePluginRegistration> {
    if (this.registration) return this.registration;
    const token = randomBytes(24).toString('hex');
    const server = http.createServer((req, res) => {
      void this.handleControlHttp(req, res, token);
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        server.off('error', reject);
        resolve();
      });
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      server.close();
      throw new Error('Failed to bind plugin loopback control server');
    }
    this.server = server;
    this.registration = {
      instanceId: this.instanceId,
      pid: process.pid,
      cwd: this.host.directory,
      port: addr.port,
      token,
      startedAt: Date.now(),
    };
    writeLiveRegistration(this.registration, this.liveDir);
    return this.registration;
  }

  listTargets(cwd: string = this.host.directory): ResolvedTarget[] {
    return resolveTargets({
      cwd,
      homeDir: this.host.homeDir ?? os.homedir(),
      env: process.env,
      targetsFilePath: this.host.targetsFilePath ?? defaultTargetsFilePath(this.host.homeDir),
      bridgeScriptPath: this.host.bridgeScriptPath,
    });
  }

  buildDelegateToolContextSuffix(): string {
    const targets = this.listTargets(this.host.directory);
    const lines = targets.map((t) => {
      const status = !t.available
        ? `unavailable: ${t.unavailableReason}`
        : t.authIssue
          ? `auth warning: ${t.authIssue}`
          : 'ready';
      return `- ${t.id} [${t.transport}${t.isRemote ? ', remote' : ', local'}] (${status}): ${t.description}`;
    });
    return `${TARGETS_CONTEXT_HEADER}${lines.join('\n')}`;
  }

  applyDelegateToolDescription(existingDescription: string): string {
    const markerIdx = existingDescription.indexOf(TARGETS_CONTEXT_HEADER);
    const base = markerIdx >= 0 ? existingDescription.slice(0, markerIdx) : existingDescription;
    return `${base}${this.buildDelegateToolContextSuffix()}`;
  }

  hasActiveTurns(): boolean {
    for (const entry of this.sessions.values()) {
      if (entry.state === 'running' && entry.activeTurn) return true;
    }
    return false;
  }

  getStatusPayload(): PluginStatusPayload {
    const targets = this.listTargets(this.host.directory).map((t) => ({
      id: t.id,
      name: t.name,
      transport: t.transport,
      available: t.available,
      unavailableReason: t.unavailableReason,
      authIssue: t.authIssue,
    }));
    const sessions = [...this.sessions.values()]
      .map((entry) => this.toSnapshot(entry))
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return {
      instanceId: this.instanceId,
      cwd: this.host.directory,
      pid: process.pid,
      targets,
      sessions,
    };
  }

  async delegate(input: AcpDelegateInput, context: OpenCodeToolCallContext): Promise<{
    readonly content: string;
    readonly metadata: Record<string, unknown>;
  }> {
    if (this.closed) throw new Error('ACP plugin manager has been shut down.');

    // Read context.signal immediately to opt into OpenCode cooperative stop semantics.
    const signal = context.signal;
    const agent = input.agent.trim();
    const requestId = randomUUID();
    const explicitSessionKey = input.sessionKey?.trim() || undefined;
    const ensureMode = input.mode ?? (explicitSessionKey ? 'persistent' : 'oneshot');
    const sessionKey =
      explicitSessionKey ?? (ensureMode === 'oneshot' ? `oneshot-${requestId.slice(0, 8)}` : 'default');
    const cwd = path.resolve(input.cwd ?? this.host.directory);
    const target = this.resolveTargetForCall(agent, cwd);
    const runtime = target.isRemote
      ? this.runtimeForCapabilities(false, false)
      : this.runtimeForCapabilities(target.fs, target.terminal);
    const runInBackground = input.background ?? true;
    const effectiveModel = input.model ?? target.defaultModel;
    const effectiveAgentMode = input.agentMode ?? target.defaultAgentMode;

    const ensureInput: AcpRuntimeEnsureInput = {
      sessionKey,
      agent: target.id,
      mode: ensureMode,
      cwd,
      ...(effectiveModel ? { sessionOptions: { model: effectiveModel } } : {}),
    };
    const handle = await runtime.ensureSession(ensureInput);
    const entry = this.upsertEntry(
      target,
      runtime,
      handle,
      sessionKey,
      cwd,
      ensureMode === 'oneshot' ? requestId : undefined,
    );
    const label = input.description?.trim();
    entry.label = label || undefined;

    const savedOptions =
      (effectiveModel || input.effort) && handle.acpxRecordId
        ? readSavedAcpxSessionOptions(handle.acpxRecordId, {
            sessionsDir: this.sessionsDir,
            homeDir: this.host.homeDir,
          })
        : undefined;

    if (effectiveAgentMode && runtime.setMode) {
      await runtime.setMode({ handle, mode: effectiveAgentMode });
      entry.agentMode = effectiveAgentMode;
    }
    if (effectiveModel && runtime.setModel && savedOptions?.currentModelId !== effectiveModel) {
      await runtime.setModel({ handle, model: effectiveModel });
      entry.model = effectiveModel;
    } else if (effectiveModel) {
      entry.model = effectiveModel;
    }
    if (input.effort && runtime.setConfigOption) {
      const effortKey = resolveEffortConfigOptionKey(savedOptions?.configOptions);
      if (!effortKey) {
        const advertised = (savedOptions?.configOptions ?? [])
          .map((opt) => opt.id)
          .filter((id): id is string => Boolean(id));
        throw new Error(
          `ACP target "${target.id}" does not advertise a thinking/effort config option (advertised: ${advertised.join(', ')})`,
        );
      }
      await runtime.setConfigOption({ handle, key: effortKey, value: input.effort });
      entry.effort = input.effort;
    }

    const onPermissionRequest = this.createPermissionHandler(entry, target.id, sessionKey, context);
    const onElicitation = this.createElicitationHandler(entry, target.name, context);
    const timeoutMs = (input.timeoutSec ?? DEFAULT_PROMPT_TIMEOUT_SEC) * 1000;

    const turn = runtime.startTurn({
      handle,
      text: input.prompt,
      mode: 'prompt',
      requestId,
      timeoutMs,
      onPermissionRequest,
      onElicitation,
    });

    entry.activeTurn = turn;
    entry.state = 'running';
    entry.requestId = requestId;
    entry.startedAt = Date.now();
    entry.updatedAt = entry.startedAt;
    entry.error = undefined;
    entry.toolTitle = label || `Starting ${target.id} (${target.transport})`;

    if (runInBackground) {
      const onStartAbort = () => {
        void turn.cancel({ reason: 'Background startup aborted' }).catch(() => {});
      };
      signal.addEventListener('abort', onStartAbort, { once: true });
      try {
        await turn.promptStarted;
      } catch (err) {
        entry.activeTurn = null;
        entry.state = ensureMode === 'oneshot' ? 'closed' : 'error';
        entry.error = err instanceof Error ? err.message : String(err);
        entry.updatedAt = Date.now();
        if (ensureMode === 'oneshot') {
          await runtime.close({ handle, reason: 'Oneshot startup failed' }).catch(() => {});
        }
        throw err;
      } finally {
        signal.removeEventListener('abort', onStartAbort);
      }

      void this.runBackgroundTurn(entry, turn, context.sessionID, ensureMode);
      const output = `Started **${target.id}** (${target.transport}) turn in background for session \`${sessionKey}\` (\`requestId\`: \`${requestId}\`). You will be woken automatically on completion, or you can inspect/cancel via \`acp_session\`.`;
      const summary = formatDelegateSummary(entry.model, entry.agentMode, entry.effort, entry.toolTitle);
      return {
        content: output,
        metadata: {
          status: 'running',
          agent: target.id,
          sessionKey,
          requestId,
          transport: target.transport,
          model: entry.model,
          agentMode: entry.agentMode,
          effort: entry.effort,
          toolTitle: entry.toolTitle,
          summary,
        },
      };
    }

    const onForegroundAbort = () => {
      void turn.cancel({ reason: 'OpenCode tool call aborted' }).catch(() => {});
    };
    signal.addEventListener('abort', onForegroundAbort, { once: true });

    try {
      const { text, toolSummary, result } = await this.consumeTurn(entry, turn, async (toolTitle) => {
        await context.progress({
          status: 'running',
          agent: target.id,
          sessionKey,
          requestId,
          toolTitle,
        });
      });

      if (result.status === 'failed') {
        throw new Error(`ACP turn failed (${target.id} · ${sessionKey}): ${result.error.message}`);
      }
      if (result.status === 'cancelled') {
        const cancelledOut = text
          ? `${text}\n\n_(ACP turn cancelled; stopReason: ${result.stopReason ?? 'cancelled'})_`
          : `ACP turn cancelled (${target.id} · ${sessionKey}).`;
        return {
          content: cancelledOut,
          metadata: {
            status: 'cancelled',
            agent: target.id,
            sessionKey,
            requestId,
            transport: target.transport,
            model: entry.model,
            agentMode: entry.agentMode,
            effort: entry.effort,
            toolTitle: 'Cancelled',
            summary: formatDelegateSummary(entry.model, entry.agentMode, entry.effort, 'Cancelled'),
          },
        };
      }

      const savedOptions = handle.acpxRecordId
        ? readSavedAcpxSessionOptions(handle.acpxRecordId, {
            sessionsDir: this.sessionsDir,
            homeDir: this.host.homeDir,
          })
        : undefined;
      const durationMs = entry.startedAt ? Date.now() - entry.startedAt : undefined;
      const finalOutput = formatTurnMarkdown(target, sessionKey, requestId, text, toolSummary, {
        durationMs,
        savedOptions,
        model: entry.model,
        agentMode: entry.agentMode,
        effort: entry.effort,
      });
      const toolTitle = toolSummary.length > 0 ? `${toolSummary.length} tool call(s)` : 'Completed';
      const tokensLabel = formatTokenCount(savedOptions?.tokenUsage);
      return {
        content: finalOutput,
        metadata: {
          status: 'completed',
          agent: target.id,
          sessionKey,
          requestId,
          transport: target.transport,
          stopReason: result.stopReason ?? 'end_turn',
          model: entry.model,
          agentMode: entry.agentMode,
          effort: entry.effort,
          durationMs,
          ...(savedOptions?.tokenUsage ? { tokenUsage: savedOptions.tokenUsage } : {}),
          toolTitle,
          summary: formatDelegateSummary(entry.model, entry.agentMode, entry.effort, tokensLabel ? `${toolTitle} · ${tokensLabel}` : toolTitle),
        },
      };
    } finally {
      signal.removeEventListener('abort', onForegroundAbort);
      if (entry.activeTurn === turn) {
        entry.activeTurn = null;
      }
      if (ensureMode === 'oneshot') {
        entry.state = 'closed';
        await runtime.close({ handle, reason: 'Oneshot completed' }).catch(() => {});
      }
    }
  }

  async sessionAction(input: AcpSessionActionInput): Promise<{
    readonly content: string;
    readonly metadata: Record<string, unknown>;
  }> {
    const cwd = path.resolve(input.cwd ?? this.host.directory);
    if (input.action === 'list') {
      const payload = this.getStatusPayload();
      const readyCount = payload.targets.filter((t) => t.available && !t.authIssue).length;
      return {
        content: JSON.stringify(payload, null, 2),
        metadata: {
          action: 'list',
          sessionCount: payload.sessions.length,
          summary: `${payload.sessions.length} session(s) · ${readyCount} target(s) ready`,
        },
      };
    }

    const agent = input.agent?.trim();
    if (!agent) {
      throw new Error(`Parameter "agent" is required for acp_session action "${input.action}"`);
    }
    const sessionKey = (input.sessionKey ?? 'default').trim() || 'default';

    if (input.action === 'messages') {
      const liveEntry = this.findExistingEntry(agent, sessionKey, cwd);
      let acpxRecordId = liveEntry?.handle.acpxRecordId;
      if (!acpxRecordId) {
        const saved = listSavedAcpxSessions({
          sessionsDir: this.sessionsDir,
          homeDir: this.host.homeDir,
          includeClosed: true,
          includeOneshot: true,
        }).find(
          (item) =>
            item.agent === agent &&
            item.sessionKey === sessionKey &&
            path.resolve(item.cwd) === cwd,
        );
        acpxRecordId = saved?.acpxRecordId;
      }
      if (!acpxRecordId) {
        throw new Error(`No session record found for ${agent} · ${sessionKey} in ${cwd}.`);
      }
      const messages = readSavedAcpxSessionMessages(acpxRecordId, {
        sessionsDir: this.sessionsDir,
        homeDir: this.host.homeDir,
        role: input.role,
        limit: input.limit ?? 10,
        last: input.last,
        includeTools: input.includeTools ?? true,
        includeThinking: input.includeThinking ?? false,
      });
      if (!messages) {
        throw new Error(`No persisted transcript found on disk for ${agent} · ${sessionKey} (${acpxRecordId}).`);
      }
      return {
        content: JSON.stringify(messages, null, 2),
        metadata: {
          action: 'messages',
          agent,
          sessionKey,
          totalMessages: messages.totalMessages,
          returned: messages.messages.length,
          summary: `${messages.messages.length}/${messages.totalMessages} msg(s) · ${agent} · ${sessionKey}`,
        },
      };
    }

    const entry = this.requireExistingEntry(agent, sessionKey, cwd);

    switch (input.action) {
      case 'status': {
        const runtimeStatus = entry.runtime.getStatus
          ? await entry.runtime.getStatus({ handle: entry.handle }).catch(() => undefined)
          : undefined;
        const snapshot = this.toSnapshot(entry);
        const result = { snapshot, runtimeStatus };
        return {
          content: JSON.stringify(result, null, 2),
          metadata: {
            action: 'status',
            agent: entry.agent,
            sessionKey,
            state: snapshot.state,
            summary: `${snapshot.state} · ${entry.agent} · ${sessionKey}`,
          },
        };
      }
      case 'events': {
        const after = input.cursor ?? 0;
        const events = entry.events.filter((ev) => ev.cursor > after);
        const nextCursor = events.at(-1)?.cursor ?? entry.nextCursor - 1;
        const state = this.effectiveState(entry);
        const result = {
          agent: entry.agent,
          sessionKey,
          state,
          nextCursor: Math.max(0, nextCursor),
          events,
        };
        return {
          content: JSON.stringify(result, null, 2),
          metadata: {
            action: 'events',
            agent: entry.agent,
            sessionKey,
            count: events.length,
            summary: `${events.length} event(s) · ${entry.agent} · ${sessionKey}`,
          },
        };
      }
      case 'cancel': {
        await this.cancelSession(entry.agent, sessionKey, cwd);
        const result = { cancelled: true, agent: entry.agent, sessionKey, state: this.effectiveState(entry) };
        return {
          content: JSON.stringify(result),
          metadata: {
            action: 'cancel',
            agent: entry.agent,
            sessionKey,
            summary: `cancelled · ${entry.agent} · ${sessionKey}`,
          },
        };
      }
      case 'set_mode': {
        if (!input.value) throw new Error('Parameter "value" is required for action "set_mode"');
        if (!entry.runtime.setMode) throw new Error('Selected runtime does not support setMode');
        await entry.runtime.setMode({ handle: entry.handle, mode: input.value });
        entry.agentMode = input.value;
        const result = { updated: 'mode', value: input.value, agent: entry.agent, sessionKey };
        return {
          content: JSON.stringify(result),
          metadata: {
            action: 'set_mode',
            agent: entry.agent,
            sessionKey,
            summary: `mode=${input.value} · ${entry.agent} · ${sessionKey}`,
          },
        };
      }
      case 'set_model': {
        if (!input.value) throw new Error('Parameter "value" is required for action "set_model"');
        if (!entry.runtime.setModel) throw new Error('Selected runtime does not support setModel');
        await entry.runtime.setModel({ handle: entry.handle, model: input.value });
        entry.model = input.value;
        const result = { updated: 'model', value: input.value, agent: entry.agent, sessionKey };
        return {
          content: JSON.stringify(result),
          metadata: {
            action: 'set_model',
            agent: entry.agent,
            sessionKey,
            summary: `model=${input.value} · ${entry.agent} · ${sessionKey}`,
          },
        };
      }
      case 'close': {
        await this.closeSession(entry.agent, sessionKey, cwd, Boolean(input.discardRemote));
        const result = { closed: true, agent: entry.agent, sessionKey };
        return {
          content: JSON.stringify(result),
          metadata: {
            action: 'close',
            agent: entry.agent,
            sessionKey,
            summary: `closed · ${entry.agent} · ${sessionKey}`,
          },
        };
      }
    }
  }

  async cancelSession(agent: string, sessionKey: string, cwd: string): Promise<void> {
    const entry = this.findExistingEntry(agent, sessionKey, cwd);
    if (!entry) throw new Error(`No active session found for ${agent} · ${sessionKey}`);
    if (entry.activeTurn) {
      await entry.activeTurn.cancel({ reason: 'Cancelled via OpenChamber ACPX control' });
    } else {
      await entry.runtime.cancel({ handle: entry.handle, reason: 'Cancelled via OpenChamber ACPX control' });
    }
    entry.state = 'idle';
    entry.toolTitle = 'Cancelled';
    entry.updatedAt = Date.now();
  }

  async closeSession(agent: string, sessionKey: string, cwd: string, discardRemote: boolean = false): Promise<void> {
    const entry = this.findExistingEntry(agent, sessionKey, cwd);
    if (!entry) throw new Error(`No managed session found for ${agent} · ${sessionKey}`);
    await entry.runtime.close({
      handle: entry.handle,
      reason: 'Closed via OpenChamber ACPX control',
      discardPersistentState: discardRemote,
    });
    entry.activeTurn = null;
    entry.state = 'closed';
    entry.toolTitle = 'Closed';
    entry.updatedAt = Date.now();
  }

  async shutdown(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    removeLiveRegistration(this.instanceId, this.liveDir);
    if (this.server) {
      await new Promise<void>((resolve) => this.server?.close(() => resolve()));
      this.server = null;
    }
    await Promise.allSettled(
      [...this.runtimesByCaps.values()].map((rt) => rt.shutdown?.() ?? Promise.resolve()),
    );
  }

  private resolveTargetForCall(agent: string, cwd: string): ResolvedTarget {
    const targets = this.listTargets(cwd);
    const found = targets.find((t) => t.id === agent);
    if (!found) {
      const available = targets.map((t) => t.id).join(', ');
      throw new Error(`Unknown ACP target "${agent}". Available: ${available}`);
    }
    if (!found.available) {
      throw new Error(`ACP target "${found.id}" is unavailable: ${found.unavailableReason ?? 'not installed'}`);
    }
    if (found.authIssue) {
      throw new Error(`ACP target "${found.id}" is missing credentials: ${found.authIssue}`);
    }
    return found;
  }

  private requireExistingEntry(agent: string, sessionKey: string, cwd: string): ManagedSessionEntry {
    const resolvedCwd = path.resolve(cwd);
    const persistent = this.sessions.get(sessionMapKey(agent, resolvedCwd, sessionKey));
    if (persistent) return persistent;

    let latestRunning: ManagedSessionEntry | undefined;
    for (const entry of this.sessions.values()) {
      if (entry.agent !== agent || entry.cwd !== resolvedCwd || entry.sessionKey !== sessionKey) continue;
      if (entry.state !== 'running') continue;
      if (!latestRunning || entry.updatedAt > latestRunning.updatedAt) {
        latestRunning = entry;
      }
    }
    if (latestRunning) return latestRunning;

    throw new Error(`No managed session found for ${agent} · ${sessionKey} in ${resolvedCwd}. Start one with acp_delegate first.`);
  }

  private findExistingEntry(agent: string, sessionKey: string, cwd: string): ManagedSessionEntry | undefined {
    const resolvedCwd = path.resolve(cwd);
    const exact = this.sessions.get(sessionMapKey(agent, resolvedCwd, sessionKey));
    if (exact) return exact;

    let latestRunning: ManagedSessionEntry | undefined;
    let latestAny: ManagedSessionEntry | undefined;
    for (const candidate of this.sessions.values()) {
      if (candidate.agent !== agent || candidate.sessionKey !== sessionKey || candidate.cwd !== resolvedCwd) continue;
      if (!latestAny || candidate.updatedAt > latestAny.updatedAt) {
        latestAny = candidate;
      }
      if (candidate.activeTurn && (!latestRunning || candidate.updatedAt > latestRunning.updatedAt)) {
        latestRunning = candidate;
      }
    }
    return latestRunning ?? latestAny;
  }

  private effectiveState(entry: ManagedSessionEntry): LiveSessionSnapshot['state'] {
    if (entry.waiters.size > 0) return 'waiting';
    if (entry.activeTurn) return 'running';
    return entry.state;
  }

  private upsertEntry(
    target: ResolvedTarget,
    runtime: AcpRuntimeLike,
    handle: AcpRuntimeHandle,
    sessionKey: string,
    cwd: string,
    oneshotRequestId?: string,
  ): ManagedSessionEntry {
    const key = sessionMapKey(target.id, cwd, sessionKey, oneshotRequestId);
    const existing = oneshotRequestId ? undefined : this.sessions.get(key);
    if (existing) {
      existing.handle = handle;
      existing.updatedAt = Date.now();
      return existing;
    }
    const created: ManagedSessionEntry = {
      id: oneshotRequestId
        ? `${target.id}:${cwd}:${sessionKey}:oneshot:${oneshotRequestId}`
        : `${target.id}:${cwd}:${sessionKey}`,
      agent: target.id,
      sessionKey,
      cwd,
      target,
      runtime,
      isOneshot: Boolean(oneshotRequestId),
      handle,
      state: 'idle',
      updatedAt: Date.now(),
      nextCursor: 1,
      events: [],
      waiters: new Map(),
      activeTurn: null,
    };
    this.sessions.set(key, created);
    return created;
  }

  private pushBufferedEvent(entry: ManagedSessionEntry, event: Omit<BufferedTurnEvent, 'cursor' | 'timestamp'>): void {
    const now = Date.now();
    const prev = entry.events.at(-1);
    // Coalesce adjacent streaming text/thought deltas so the 200-slot ring retains full turns,
    // while advancing cursor so pollers filtering `cursor > after` always observe new text.
    if (
      prev &&
      (event.type === 'text_delta' || event.type === 'thought_delta') &&
      prev.type === event.type
    ) {
      entry.events[entry.events.length - 1] = {
        ...prev,
        text: prev.text + event.text,
        cursor: entry.nextCursor++,
        timestamp: now,
      };
      entry.updatedAt = now;
      return;
    }
    const record: BufferedTurnEvent = {
      ...event,
      cursor: entry.nextCursor++,
      timestamp: now,
    };
    entry.events.push(record);
    if (entry.events.length > EVENT_RING_MAX) {
      entry.events.splice(0, entry.events.length - EVENT_RING_MAX);
    }
    entry.updatedAt = record.timestamp;
  }

  private async consumeTurn(
    entry: ManagedSessionEntry,
    turn: AcpRuntimeTurn,
    onProgress?: (toolTitle: string) => Promise<void>,
  ): Promise<{ readonly text: string; readonly toolSummary: string[]; readonly result: AcpRuntimeTurnResult }> {
    const chunks: string[] = [];
    const toolSummary: string[] = [];
    let rollingTail = '';
    let lastProgressAt = 0;

    const drainEvents = (async () => {
      for await (const ev of turn.events) {
        const mapped = mapRuntimeEvent(ev);
        if (mapped) {
          this.pushBufferedEvent(entry, mapped);
          if (mapped.type === 'text_delta') {
            chunks.push(mapped.text);
            rollingTail = (rollingTail + mapped.text).slice(-240);
            entry.lastText = rollingTail;
          } else if (mapped.type === 'tool_call') {
            const title = mapped.title ?? mapped.text;
            entry.toolTitle = title;
            if (mapped.status === 'completed' || mapped.status === 'failed') {
              toolSummary.push(`${title} (${mapped.status})`);
            }
          } else if (mapped.type === 'status') {
            entry.toolTitle = mapped.text;
          }
        }
        if (onProgress) {
          const now = Date.now();
          if (ev.type === 'tool_call' || ev.type === 'status' || now - lastProgressAt >= 200) {
            lastProgressAt = now;
            await onProgress(entry.toolTitle ?? 'Running').catch(() => {});
          }
        }
      }
    })();

    const result = await turn.result;
    await drainEvents;

    if (result.status === 'completed') {
      entry.state = 'idle';
      entry.toolTitle = 'Completed';
      this.pushBufferedEvent(entry, { type: 'done', text: result.stopReason ?? 'end_turn' });
    } else if (result.status === 'cancelled') {
      entry.state = 'idle';
      entry.toolTitle = 'Cancelled';
      this.pushBufferedEvent(entry, { type: 'done', text: 'cancelled' });
    } else {
      entry.state = 'error';
      entry.error = result.error.message;
      entry.toolTitle = `Failed: ${result.error.message}`;
      this.pushBufferedEvent(entry, { type: 'error', text: result.error.message });
    }
    entry.updatedAt = Date.now();
    return { text: chunks.join(''), toolSummary, result };
  }

  private async runBackgroundTurn(
    entry: ManagedSessionEntry,
    turn: AcpRuntimeTurn,
    parentSessionID: string,
    ensureMode: 'persistent' | 'oneshot',
  ): Promise<void> {
    const description = entry.label ?? `${entry.agent} · ${entry.sessionKey}`;
    try {
      const { text, toolSummary, result } = await this.consumeTurn(entry, turn);
      const durationMs = entry.startedAt ? Date.now() - entry.startedAt : undefined;
      const savedOptions = entry.handle.acpxRecordId
        ? readSavedAcpxSessionOptions(entry.handle.acpxRecordId, {
            sessionsDir: this.sessionsDir,
            homeDir: this.host.homeDir,
          })
        : undefined;
      const model = entry.model ?? savedOptions?.currentModelId;
      const mode = entry.agentMode ?? savedOptions?.currentAgentMode;
      const effort = entry.effort ?? savedOptions?.currentThoughtLevel;
      const stopReason = result.status === 'failed' ? undefined : result.stopReason;
      const body =
        result.status === 'failed'
          ? `Error: ${result.error.message}`
          : formatTurnMarkdown(entry.target, entry.sessionKey, turn.requestId, text, toolSummary, {
              durationMs,
              savedOptions,
              model,
              agentMode: mode,
              effort,
            });
      const attrParts = [
        `agent="${entry.agent}"`,
        `sessionKey="${entry.sessionKey}"`,
        `requestId="${turn.requestId}"`,
        `status="${result.status}"`,
        ...(model ? [`model="${model}"`] : []),
        ...(mode ? [`mode="${mode}"`] : []),
        ...(effort ? [`effort="${effort}"`] : []),
        ...(stopReason ? [`stopReason="${stopReason}"`] : []),
        ...(savedOptions?.acpSessionId ? [`acpSessionId="${savedOptions.acpSessionId}"`] : []),
      ];
      await this.host.session.synthetic({
        sessionID: parentSessionID,
        description,
        text: `<acp-result ${attrParts.join(' ')}>\n${body}\n</acp-result>`,
        metadata: {
          source: 'openchamber-acpx',
          agent: entry.agent,
          sessionKey: entry.sessionKey,
          requestId: turn.requestId,
          status: result.status,
          ...(model ? { model } : {}),
          ...(mode ? { agentMode: mode } : {}),
          ...(effort ? { effort } : {}),
          ...(stopReason ? { stopReason } : {}),
          ...(durationMs !== undefined ? { durationMs } : {}),
          ...(savedOptions?.acpSessionId ? { acpSessionId: savedOptions.acpSessionId } : {}),
          ...(savedOptions?.tokenUsage ? { tokenUsage: { ...savedOptions.tokenUsage } } : {}),
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      entry.state = 'error';
      entry.error = message;
      entry.updatedAt = Date.now();
      await this.host.session
        .synthetic({
          sessionID: parentSessionID,
          description,
          text: `<acp-result agent="${entry.agent}" sessionKey="${entry.sessionKey}" requestId="${turn.requestId}" status="failed">\n${message}\n</acp-result>`,
          metadata: {
            source: 'openchamber-acpx',
            agent: entry.agent,
            sessionKey: entry.sessionKey,
            requestId: turn.requestId,
            status: 'failed',
          },
        })
        .catch(() => {});
    } finally {
      if (entry.activeTurn === turn) {
        entry.activeTurn = null;
      }
      if (ensureMode === 'oneshot') {
        entry.state = 'closed';
        await entry.runtime.close({ handle: entry.handle, reason: 'Oneshot completed' }).catch(() => {});
      }
    }
  }

  private createPermissionHandler(
    entry: ManagedSessionEntry,
    agentId: string,
    sessionKey: string,
    context: OpenCodeToolCallContext,
  ): AcpPermissionHandler {
    return async (request, { signal }): Promise<AcpPermissionDecision> => {
      const toolCall = request.raw.toolCall;
      if (toolCall.toolCallId?.startsWith('interaction_') || signal.aborted) {
        return { outcome: 'cancel' };
      }
      const title = toolCall.title ?? toolCall.toolCallId ?? 'ACP tool call';
      const waiterKey = `permission:${toolCall.toolCallId ?? randomUUID()}`;
      entry.waiters.set(waiterKey, {
        kind: 'permission',
        id: toolCall.toolCallId ?? waiterKey,
        title,
        since: Date.now(),
      });
      entry.updatedAt = Date.now();
      try {
        const claims = buildPermissionClaims({
          request,
          targetId: agentId,
          isRemote: entry.target.isRemote,
          cwd: entry.cwd,
          sessionKey,
          homeDir: this.host.homeDir,
        });
        for (const claim of claims) {
          await this.host.permission.assert({
            action: claim.action,
            resources: claim.resources,
            save: claim.save,
            metadata: claim.metadata,
            sessionID: context.sessionID,
            agent: context.agent,
            source: {
              type: 'tool',
              messageID: context.messageID,
              id: context.id,
            },
          });
        }
        const allowOpt =
          request.raw.options.find((opt) => opt.kind === 'allow_once') ??
          request.raw.options.find((opt) => opt.kind === 'allow_always');
        return allowOpt ? { outcome: 'selected', optionId: allowOpt.optionId } : { outcome: 'allow_once' };
      } catch (err) {
        // Never throw from onPermissionRequest — acpx falls through to permissionMode if a handler throws.
        const message = err instanceof Error ? err.message : String(err);
        this.pushBufferedEvent(entry, {
          type: 'error',
          text: `Permission rejected for ${title}: ${message}`,
        });
        return signal.aborted ? { outcome: 'cancel' } : { outcome: 'reject_once' };
      } finally {
        entry.waiters.delete(waiterKey);
        entry.updatedAt = Date.now();
      }
    };
  }

  private createElicitationHandler(
    entry: ManagedSessionEntry,
    targetName: string,
    context: OpenCodeToolCallContext,
  ): AcpElicitationHandler {
    return async (request, { signal }) => {
      const waiterKey = `form:${randomUUID()}`;
      const title =
        request.mode === 'form' && typeof request.message === 'string' && request.message.trim()
          ? request.message.trim()
          : `${targetName} input required`;
      entry.waiters.set(waiterKey, {
        kind: 'form',
        id: waiterKey,
        title,
        since: Date.now(),
      });
      entry.updatedAt = Date.now();
      try {
        return await runSessionElicitation(this.host.session.form, context.sessionID, targetName, request, signal);
      } finally {
        entry.waiters.delete(waiterKey);
        entry.updatedAt = Date.now();
      }
    };
  }

  private toSnapshot(entry: ManagedSessionEntry): LiveSessionSnapshot {
    const saved = entry.handle.acpxRecordId
      ? readSavedAcpxSessionOptions(entry.handle.acpxRecordId, {
          sessionsDir: this.sessionsDir,
          homeDir: this.host.homeDir,
        })
      : undefined;
    const waitingOn = entry.waiters.size > 0 ? [...entry.waiters.values()] : undefined;
    return {
      id: entry.id,
      acpxRecordId: entry.handle.acpxRecordId,
      acpSessionId: saved?.acpSessionId,
      title: saved?.title ?? entry.label,
      agent: entry.agent,
      sessionKey: entry.sessionKey,
      cwd: entry.cwd,
      transport: entry.target.transport,
      state: this.effectiveState(entry),
      isOneshot: entry.isOneshot,
      requestId: entry.requestId,
      toolTitle: entry.toolTitle,
      lastText: entry.lastText,
      error: entry.error,
      ...(waitingOn ? { waitingOn } : {}),
      currentModelId: entry.model ?? saved?.currentModelId,
      currentAgentMode: entry.agentMode ?? saved?.currentAgentMode,
      currentThoughtLevel: entry.effort ?? saved?.currentThoughtLevel,
      tokenUsage: saved?.tokenUsage,
      startedAt: entry.startedAt,
      updatedAt: entry.updatedAt,
      eventCount: entry.events.length,
      instanceId: this.instanceId,
    };
  }

  private async handleControlHttp(req: http.IncomingMessage, res: http.ServerResponse, token: string): Promise<void> {
    if (req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(401, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
      return;
    }
    const parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    const urlPath = parsedUrl.pathname;
    if (req.method === 'GET' && urlPath === '/status') {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(this.getStatusPayload()));
      return;
    }
    if (req.method === 'GET' && urlPath === '/events') {
      const agent = parsedUrl.searchParams.get('agent') ?? '';
      const sessionKey = parsedUrl.searchParams.get('sessionKey') ?? 'default';
      const cwd = parsedUrl.searchParams.get('cwd') ?? this.host.directory;
      const cursor = Number(parsedUrl.searchParams.get('cursor') ?? '0');
      const entry = this.findExistingEntry(agent, sessionKey, cwd);
      if (!entry) {
        res.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: false, error: 'Session not found' }));
        return;
      }
      const after = Number.isFinite(cursor) ? cursor : 0;
      const events = entry.events.filter((ev) => ev.cursor > after);
      const nextCursor = events.at(-1)?.cursor ?? entry.nextCursor - 1;
      res.writeHead(200, { 'content-type': 'application/json' }).end(
        JSON.stringify({
          agent: entry.agent,
          sessionKey: entry.sessionKey,
          state: this.effectiveState(entry),
          nextCursor: Math.max(0, nextCursor),
          events,
        }),
      );
      return;
    }
    if (req.method === 'POST' && (urlPath === '/cancel' || urlPath === '/close')) {
      const body = await readRequestJson(req);
      const agent = typeof body.agent === 'string' ? body.agent : '';
      const sessionKey = typeof body.sessionKey === 'string' ? body.sessionKey : 'default';
      const cwd = typeof body.cwd === 'string' ? body.cwd : this.host.directory;
      try {
        if (urlPath === '/cancel') await this.cancelSession(agent, sessionKey, cwd);
        else await this.closeSession(agent, sessionKey, cwd, false);
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        res.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: false, error: message }));
      }
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: false, error: 'Not found' }));
  }
}

function sessionMapKey(
  agent: string,
  cwd: string,
  sessionKey: string,
  oneshotRequestId?: string,
): string {
  const base = `${agent}\0${path.resolve(cwd)}\0${sessionKey}`;
  return oneshotRequestId ? `${base}\0oneshot\0${oneshotRequestId}` : base;
}

function resolveEffortConfigOptionKey(
  configOptions: ReadonlyArray<{ readonly id?: string; readonly category?: string }> | undefined,
): string | undefined {
  if (!configOptions || configOptions.length === 0) return 'reasoning_effort';
  const match =
    configOptions.find((opt) => opt.category === 'thought_level' && opt.id) ??
    configOptions.find((opt) => opt.id === 'thought_level') ??
    configOptions.find((opt) => opt.id === 'reasoning_effort');
  return match?.id;
}

function mapRuntimeEvent(ev: AcpRuntimeEvent): Omit<BufferedTurnEvent, 'cursor' | 'timestamp'> | null {
  switch (ev.type) {
    case 'text_delta':
      return {
        type: ev.stream === 'thought' ? 'thought_delta' : 'text_delta',
        text: ev.text,
      };
    case 'tool_call':
      return {
        type: 'tool_call',
        text: ev.text,
        toolCallId: ev.toolCallId,
        status: ev.status,
        title: ev.title,
      };
    case 'status':
      return { type: 'status', text: ev.text };
    case 'done':
      return { type: 'done', text: ev.stopReason ?? 'end_turn' };
    case 'error':
      return { type: 'error', text: ev.message };
  }
}

function formatDelegateSummary(
  model: string | undefined,
  agentMode: string | undefined,
  effort: string | undefined,
  tail: string,
): string {
  return [model, agentMode, effort, tail].filter(Boolean).join(' · ');
}

function formatTokenCount(usage: SessionTokenUsage | undefined): string | undefined {
  if (!usage || typeof usage.totalTokens !== 'number') return undefined;
  return `${usage.totalTokens.toLocaleString('en-US')} tokens`;
}

function formatTurnMarkdown(
  target: ResolvedTarget,
  sessionKey: string,
  requestId: string,
  text: string,
  toolSummary: readonly string[],
  meta: {
    readonly durationMs?: number;
    readonly savedOptions?: { readonly tokenUsage?: SessionTokenUsage; readonly acpSessionId?: string };
    readonly model?: string;
    readonly agentMode?: string;
    readonly effort?: string;
  } = {},
): string {
  const parts: string[] = [];
  if (text.trim()) {
    parts.push(text.trim());
  } else {
    parts.push(`_${target.name} completed without text output._`);
  }
  if (toolSummary.length > 0) {
    const shown = toolSummary.slice(-8).map((line) => `- ${line}`);
    const omitted =
      toolSummary.length > 8
        ? `\n- _(${toolSummary.length - 8} earlier tool calls — inspect via \`acp_session({ action: "messages", agent: "${target.id}", sessionKey: "${sessionKey}" })\`)_`
        : '';
    parts.push(`<details>\n<summary>ACP Tool Activity (${toolSummary.length})</summary>\n\n${shown.join('\n')}${omitted}\n</details>`);
  }
  const commentFields = [
    `agent=${target.id}`,
    `sessionKey=${sessionKey}`,
    `requestId=${requestId}`,
    ...(meta.model ? [`model=${meta.model}`] : []),
    ...(meta.agentMode ? [`mode=${meta.agentMode}`] : []),
    ...(meta.effort ? [`effort=${meta.effort}`] : []),
    ...(meta.durationMs !== undefined ? [`durationMs=${meta.durationMs}`] : []),
    ...(formatTokenCount(meta.savedOptions?.tokenUsage)
      ? [`tokens=${meta.savedOptions?.tokenUsage?.totalTokens}`]
      : []),
    ...(meta.savedOptions?.acpSessionId ? [`acpSessionId=${meta.savedOptions.acpSessionId}`] : []),
  ];
  parts.push(`<!-- acp: ${commentFields.join(' ')} -->`);
  return parts.join('\n\n');
}

function readRequestJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(raw) as unknown;
        resolve(parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}
