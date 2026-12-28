import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AcpRuntimeEvent, AcpRuntimeHandle, AcpRuntimeTurn, AcpRuntimeTurnInput, AcpRuntimeTurnResult } from 'acpx/runtime';
import { createAcpHarnessesPlugin, type RawOpenCodePluginContext } from '../plugin/src/index.ts';
import { AcpHarnessManager, type RuntimeFactory } from '../src/plugin/manager.ts';
import { listLiveRegistrations } from '../src/shared/live-registry.ts';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'acp-plugin-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function createControlledRuntime(behavior: {
  readonly failPromptStart?: boolean;
  readonly triggerPermission?: boolean;
  readonly triggerElicitation?: boolean;
}) {
  const calls: Array<{ readonly method: string; readonly payload: unknown }> = [];
  let cancelResolve: (() => void) | undefined;

  const factory: RuntimeFactory = (opts) => ({
    async ensureSession(input) {
      calls.push({ method: 'ensureSession', payload: { ...input, fs: opts.fs, terminal: opts.terminal } });
      return {
        sessionKey: input.sessionKey,
        backend: 'acpx',
        runtimeSessionName: `rt-${input.sessionKey}`,
        acpxRecordId: `rec-${input.sessionKey}`,
        cwd: input.cwd,
      } satisfies AcpRuntimeHandle;
    },
    startTurn(input: AcpRuntimeTurnInput): AcpRuntimeTurn {
      calls.push({ method: 'startTurn', payload: { text: input.text, requestId: input.requestId } });
      let settleResult!: (res: AcpRuntimeTurnResult) => void;
      const result = new Promise<AcpRuntimeTurnResult>((res) => {
        settleResult = res;
      });

      const promptStarted = behavior.failPromptStart
        ? Promise.reject(new Error('Remote handshake rejected (401)'))
        : Promise.resolve();

      async function* eventStream(): AsyncIterable<AcpRuntimeEvent> {
        if (behavior.failPromptStart) return;
        yield {
          type: 'tool_call',
          text: 'Inspecting src/index.ts',
          toolCallId: 'tc-1',
          title: 'Inspect src/index.ts',
          status: 'in_progress',
        };
        if (behavior.triggerPermission && input.onPermissionRequest) {
          const decision = await input.onPermissionRequest(
            {
              sessionId: 'acp-ses-1',
              inferredKind: 'edit',
              raw: {
                sessionId: 'acp-ses-1',
                toolCall: { toolCallId: 'tc-edit-1', title: 'Edit src/auth.ts', kind: 'edit' },
                options: [
                  { optionId: 'allow-1', kind: 'allow_once', name: 'Allow once' },
                  { optionId: 'reject-1', kind: 'reject_once', name: 'Reject' },
                ],
              },
            },
            { signal: new AbortController().signal },
          );
          calls.push({ method: 'permissionDecision', payload: decision });
        }
        if (behavior.triggerElicitation && input.onElicitation) {
          const elicitationResult = await input.onElicitation(
            {
              sessionId: 'acp-ses-1',
              mode: 'form',
              message: 'Pick target env',
              requestedSchema: {
                type: 'object',
                required: ['env'],
                properties: {
                  env: { type: 'string', enum: ['staging', 'prod'] },
                },
              },
            },
            { requestId: 'el-1', signal: new AbortController().signal },
          );
          calls.push({ method: 'elicitationResult', payload: elicitationResult });
        }
        if (input.text === 'wait-for-cancel') {
          await new Promise<void>((resolve) => {
            cancelResolve = resolve;
          });
          settleResult({ status: 'cancelled', stopReason: 'cancelled' });
          return;
        }
        yield {
          type: 'tool_call',
          text: 'Inspecting src/index.ts',
          toolCallId: 'tc-1',
          title: 'Inspect src/index.ts',
          status: 'completed',
        };
        yield { type: 'text_delta', text: 'Verified auth checks.' };
        settleResult({ status: 'completed', stopReason: 'end_turn' });
      }

      return {
        requestId: input.requestId,
        promptStarted,
        events: eventStream(),
        result,
        async cancel() {
          calls.push({ method: 'turn.cancel', payload: input.requestId });
          cancelResolve?.();
        },
        async closeStream() {},
      };
    },
    async getStatus() {
      return { acpxRecordId: 'rec-default', summary: 'ok' };
    },
    async setMode(input) {
      calls.push({ method: 'setMode', payload: input.mode });
    },
    async setModel(input) {
      calls.push({ method: 'setModel', payload: input.model });
    },
    async setConfigOption(input) {
      calls.push({ method: 'setConfigOption', payload: { key: input.key, value: input.value } });
      return undefined;
    },
    async cancel() {
      calls.push({ method: 'runtime.cancel', payload: null });
    },
    async close() {
      calls.push({ method: 'runtime.close', payload: null });
    },
    async shutdown() {
      calls.push({ method: 'runtime.shutdown', payload: null });
    },
  });

  return { factory, calls };
}

describe('AcpHarnessManager & OpenCode plugin integration', () => {
  test('registers tools, handles foreground permission/elicitation & remote fs=false isolation', async () => {
    const root = makeTempDir();
    const liveDir = path.join(root, 'live');
    const sessionsDir = path.join(root, 'sessions');
    const targetsFile = path.join(root, 'targets.json');
    const fakeBridge = path.join(root, 'bridge.js');
    mkdirSync(liveDir, { recursive: true });
    mkdirSync(sessionsDir, { recursive: true });
    writeFileSync(fakeBridge, '// fake bridge\n', 'utf8');
    writeFileSync(
      targetsFile,
      JSON.stringify({
        targets: {
          'remote-ws': {
            transport: 'ws',
            url: 'wss://agents.example.com/acp',
          },
        },
      }),
      'utf8',
    );

    const { factory, calls } = createControlledRuntime({ triggerPermission: true, triggerElicitation: true });
    const permissionAsserts: unknown[] = [];
    const syntheticEvents: unknown[] = [];
    const progressUpdates: unknown[] = [];
    let allowPermission = true;

    const manager = new AcpHarnessManager(
      {
        directory: root,
        bridgeScriptPath: fakeBridge,
        targetsFilePath: targetsFile,
        sessionsDir,
        liveRegistryDir: liveDir,
        permission: {
          async assert(input) {
            permissionAsserts.push(input);
            if (!allowPermission) throw new Error('User rejected');
          },
        },
        session: {
          async synthetic(input) {
            syntheticEvents.push(input);
          },
          form: {
            async create() {
              return { id: 'frm_1' };
            },
            async get() {
              return { id: 'frm_1', state: { status: 'answered', answer: { env: 'staging' } } };
            },
            async cancel() {},
          },
        },
      },
      { runtimeFactory: factory },
    );

    const registeredTools = new Map<string, { description: string; execute: (input: Record<string, unknown>, ctx: any) => Promise<any> }>();
    const sessionHooks = new Map<string, (ev: any) => Promise<void> | void>();

    const mockCtx = {
      location: { directory: root },
      permission: { assert: async () => {} },
      session: {
        synthetic: async () => {},
        hook: async (name: string, cb: (ev: any) => Promise<void> | void) => {
          sessionHooks.set(name, cb);
          return { dispose: async () => {} };
        },
      },
      tool: {
        transform: async (fn: (editor: { add: (tool: any) => void }) => void) => {
          fn({
            add(tool) {
              registeredTools.set(tool.name, tool);
            },
          });
          return { dispose: async () => {} };
        },
      },
    } as unknown as RawOpenCodePluginContext;

    const plugin = createAcpHarnessesPlugin({ managerFactory: () => manager });
    const cleanup = await plugin.setup(mockCtx);

    try {
      expect(registeredTools.has('acp_delegate')).toBe(true);
      expect(registeredTools.has('acp_session')).toBe(true);
      expect(listLiveRegistrations(liveDir).length).toBe(1);

      const contextEvent = {
        tools: { acp_delegate: { description: registeredTools.get('acp_delegate')!.description } },
      };
      await sessionHooks.get('context')?.(contextEvent);
      await sessionHooks.get('compaction')?.(contextEvent);
      expect(contextEvent.tools.acp_delegate.description).toContain('remote-ws [ws, remote]');
      expect(contextEvent.tools.acp_delegate.description.split('Configured ACP targets:').length - 1).toBe(1);

      const toolCtrl = new AbortController();
      const delegateTool = registeredTools.get('acp_delegate')!;
      const res = (await delegateTool.execute(
        { agent: 'remote-ws', sessionKey: 'audit', prompt: 'Check auth', background: false },
        {
          sessionID: 'ses_parent',
          agent: 'orchestrator',
          messageID: 'msg_1',
          id: 'call_1',
          signal: toolCtrl.signal,
          progress: async (u: unknown) => {
            progressUpdates.push(u);
          },
        },
      )) as { content: string; metadata: Record<string, unknown> };

      expect(res.metadata.status).toBe('completed');
      expect(res.content).toContain('Verified auth checks.');
      expect('output' in res).toBe(false);
      expect(progressUpdates.length).toBeGreaterThan(0);
      expect(permissionAsserts.length).toBe(1);

      // Remote targets must always bind fs=false and terminal=false.
      const ensureCall = calls.find((c) => c.method === 'ensureSession')?.payload as Record<string, unknown>;
      expect(ensureCall.fs).toBe(false);
      expect(ensureCall.terminal).toBe(false);
      expect(calls.find((c) => c.method === 'permissionDecision')?.payload).toEqual({
        outcome: 'selected',
        optionId: 'allow-1',
      });
      expect(calls.find((c) => c.method === 'elicitationResult')?.payload).toEqual({
        action: 'accept',
        content: { env: 'staging' },
      });

      // Rejected OpenCode permission must return reject_once rather than throwing into fallback mode.
      allowPermission = false;
      await delegateTool.execute(
        { agent: 'remote-ws', sessionKey: 'audit', prompt: 'Try edit', background: false },
        {
          sessionID: 'ses_parent',
          agent: 'orchestrator',
          messageID: 'msg_2',
          id: 'call_2',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );
      const permCalls = calls.filter((c) => c.method === 'permissionDecision');
      expect(permCalls.at(-1)?.payload).toEqual({ outcome: 'reject_once' });
    } finally {
      if (typeof cleanup === 'function') await cleanup();
    }

    expect(listLiveRegistrations(liveDir).length).toBe(0);
  });

  test('background mode fails fast on promptStarted rejection and emits synthetic wake on success', async () => {
    const root = makeTempDir();
    const targetsFile = path.join(root, 'targets.json');
    const fakeBridge = path.join(root, 'bridge.js');
    writeFileSync(fakeBridge, '// fake\n', 'utf8');
    writeFileSync(
      targetsFile,
      JSON.stringify({ targets: { 'remote-http': { transport: 'http', url: 'https://example.com/acp' } } }),
      'utf8',
    );

    const failing = createControlledRuntime({ failPromptStart: true });
    const failingManager = new AcpHarnessManager(
      {
        directory: root,
        bridgeScriptPath: fakeBridge,
        targetsFilePath: targetsFile,
        sessionsDir: path.join(root, 's1'),
        liveRegistryDir: path.join(root, 'l1'),
        permission: { assert: async () => {} },
        session: { synthetic: async () => {} },
      },
      { runtimeFactory: failing.factory },
    );

    await expect(
      failingManager.delegate(
        { agent: 'remote-http', prompt: 'hi', background: true },
        {
          sessionID: 'ses_1',
          agent: 'orchestrator',
          messageID: 'm1',
          id: 'c1',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      ),
    ).rejects.toThrow('Remote handshake rejected (401)');

    const syntheticWakeups: Array<Record<string, unknown>> = [];
    const succeeding = createControlledRuntime({});
    const okManager = new AcpHarnessManager(
      {
        directory: root,
        bridgeScriptPath: fakeBridge,
        targetsFilePath: targetsFile,
        sessionsDir: path.join(root, 's2'),
        liveRegistryDir: path.join(root, 'l2'),
        permission: { assert: async () => {} },
        session: {
          synthetic: async (payload) => {
            syntheticWakeups.push(payload);
          },
        },
      },
      { runtimeFactory: succeeding.factory },
    );

    const bgRes = await okManager.delegate(
      { agent: 'remote-http', sessionKey: 'bg-job', prompt: 'run check', background: true },
      {
        sessionID: 'ses_parent',
        agent: 'orchestrator',
        messageID: 'm2',
        id: 'c2',
        signal: new AbortController().signal,
        progress: async () => {},
      },
    );
    expect(bgRes.metadata.status).toBe('running');

    // Allow background task to finish draining and send synthetic notification.
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(syntheticWakeups.length).toBe(1);
    expect(String(syntheticWakeups[0]?.text)).toContain('Verified auth checks.');
    await okManager.shutdown();
    await failingManager.shutdown();
  });

  test('control server cancel endpoint stops in-flight ACP turn', async () => {
    const root = makeTempDir();
    const liveDir = path.join(root, 'live');
    const targetsFile = path.join(root, 'targets.json');
    const fakeBridge = path.join(root, 'bridge.js');
    mkdirSync(liveDir, { recursive: true });
    writeFileSync(fakeBridge, '// fake\n', 'utf8');
    writeFileSync(
      targetsFile,
      JSON.stringify({ targets: { 'remote-ws': { transport: 'ws', url: 'wss://example.com/acp' } } }),
      'utf8',
    );

    const controlled = createControlledRuntime({});
    const manager = new AcpHarnessManager(
      {
        directory: root,
        bridgeScriptPath: fakeBridge,
        targetsFilePath: targetsFile,
        sessionsDir: path.join(root, 'sessions'),
        liveRegistryDir: liveDir,
        permission: { assert: async () => {} },
        session: { synthetic: async () => {} },
      },
      { runtimeFactory: controlled.factory },
    );

    const reg = await manager.startControlServer();
    try {
      const pendingTurn = manager.delegate(
        { agent: 'remote-ws', sessionKey: 'slow', prompt: 'wait-for-cancel', background: false },
        {
          sessionID: 'ses_p',
          agent: 'orchestrator',
          messageID: 'm3',
          id: 'c3',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );

      await new Promise((resolve) => setTimeout(resolve, 30));
      const cancelRes = await fetch(`http://127.0.0.1:${reg.port}/cancel`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${reg.token}`,
        },
        body: JSON.stringify({ agent: 'remote-ws', sessionKey: 'slow', cwd: root }),
      });
      expect(cancelRes.status).toBe(200);

      const outcome = await pendingTurn;
      expect(outcome.metadata.status).toBe('cancelled');
    } finally {
      await manager.shutdown();
    }
  });

  test('closes background oneshot handles and isolates oneshot entries from persistent default session', async () => {
    const root = makeTempDir();
    const sessionsDir = path.join(root, 'sessions');
    const targetsFile = path.join(root, 'targets.json');
    const fakeBridge = path.join(root, 'bridge.js');
    mkdirSync(sessionsDir, { recursive: true });
    writeFileSync(fakeBridge, '// fake\n', 'utf8');
    writeFileSync(
      targetsFile,
      JSON.stringify({ targets: { 'remote-ws': { transport: 'ws', url: 'wss://example.com/acp' } } }),
      'utf8',
    );

    const controlled = createControlledRuntime({});
    const syntheticWakeups: Array<Record<string, unknown>> = [];
    const manager = new AcpHarnessManager(
      {
        directory: root,
        bridgeScriptPath: fakeBridge,
        targetsFilePath: targetsFile,
        sessionsDir,
        liveRegistryDir: path.join(root, 'live'),
        permission: { assert: async () => {} },
        session: {
          synthetic: async (payload) => {
            syntheticWakeups.push(payload);
          },
        },
      },
      { runtimeFactory: controlled.factory },
    );

    try {
      // Persistent session under explicit default key.
      await manager.delegate(
        { agent: 'remote-ws', sessionKey: 'default', prompt: 'hello persistent', background: false },
        {
          sessionID: 'ses_p',
          agent: 'orchestrator',
          messageID: 'm1',
          id: 'c1',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );

      // Overlapping call omitting sessionKey/mode/background should default to fresh background oneshot.
      const bgOneshot = await manager.delegate(
        {
          agent: 'remote-ws',
          description: 'Quick auth sanity check',
          prompt: 'hello oneshot',
        },
        {
          sessionID: 'ses_p',
          agent: 'orchestrator',
          messageID: 'm2',
          id: 'c2',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );
      expect(bgOneshot.metadata.status).toBe('running');
      expect(String(bgOneshot.metadata.sessionKey)).toStartWith('oneshot-');

      await new Promise((resolve) => setTimeout(resolve, 40));

      expect(controlled.calls.filter((c) => c.method === 'runtime.close').length).toBe(1);
      expect(syntheticWakeups.length).toBe(1);
      expect(syntheticWakeups[0]?.description).toBe('Quick auth sanity check');

      // Persistent session must still be idle (not clobbered to closed by oneshot).
      const status = await manager.sessionAction({ action: 'status', agent: 'remote-ws', sessionKey: 'default' });
      expect(status.metadata.state).toBe('idle');
    } finally {
      await manager.shutdown();
    }
  });

  test('acp_session errors on missing session without spawning and maps effort to thought_level', async () => {
    const root = makeTempDir();
    const sessionsDir = path.join(root, 'sessions');
    const targetsFile = path.join(root, 'targets.json');
    const fakeBridge = path.join(root, 'bridge.js');
    mkdirSync(sessionsDir, { recursive: true });
    writeFileSync(fakeBridge, '// fake\n', 'utf8');
    writeFileSync(
      targetsFile,
      JSON.stringify({ targets: { 'remote-ws': { transport: 'ws', url: 'wss://example.com/acp' } } }),
      'utf8',
    );
    // Simulate persisted ACP session record advertising thought_level + matching current_model_id.
    writeFileSync(
      path.join(sessionsDir, `${encodeURIComponent('rec-effort-check')}.json`),
      JSON.stringify({
        acpx_record_id: 'rec-effort-check',
        acpx: {
          current_model_id: 'gemini-4-carbon',
          config_options: [
            { id: 'model', category: 'model' },
            { id: 'thought_level', category: 'thought_level' },
          ],
        },
      }),
      'utf8',
    );

    const controlled = createControlledRuntime({});
    const manager = new AcpHarnessManager(
      {
        directory: root,
        bridgeScriptPath: fakeBridge,
        targetsFilePath: targetsFile,
        sessionsDir,
        liveRegistryDir: path.join(root, 'live'),
        permission: { assert: async () => {} },
        session: { synthetic: async () => {} },
      },
      { runtimeFactory: controlled.factory },
    );

    try {
      await expect(
        manager.sessionAction({ action: 'status', agent: 'remote-ws', sessionKey: 'does-not-exist' }),
      ).rejects.toThrow('No managed session found');
      expect(controlled.calls.filter((c) => c.method === 'ensureSession').length).toBe(0);

      await manager.delegate(
        {
          agent: 'remote-ws',
          sessionKey: 'effort-check',
          model: 'gemini-4-carbon',
          effort: 'high',
          prompt: 'check config option mapping',
          background: false,
        },
        {
          sessionID: 'ses_p',
          agent: 'orchestrator',
          messageID: 'm3',
          id: 'c3',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );

      // Should skip redundant setModel when current_model_id already matches, and use thought_level for effort.
      expect(controlled.calls.filter((c) => c.method === 'setModel').length).toBe(0);
      expect(controlled.calls.find((c) => c.method === 'setConfigOption')?.payload).toEqual({
        key: 'thought_level',
        value: 'high',
      });
    } finally {
      await manager.shutdown();
    }
  });

  test('tracks waiting/waitingOn during pending permission, coalesces text deltas, and serves acp_session messages', async () => {
    const root = makeTempDir();
    const sessionsDir = path.join(root, 'sessions');
    const targetsFile = path.join(root, 'targets.json');
    const fakeBridge = path.join(root, 'bridge.js');
    mkdirSync(sessionsDir, { recursive: true });
    writeFileSync(fakeBridge, '// fake\n', 'utf8');
    writeFileSync(
      targetsFile,
      JSON.stringify({ targets: { 'remote-ws': { transport: 'ws', url: 'wss://example.com/acp' } } }),
      'utf8',
    );
    writeFileSync(
      path.join(sessionsDir, `${encodeURIComponent('rec-wait')}.json`),
      JSON.stringify({
        schema: 'acpx.session.v1',
        acpx_record_id: 'rec-wait',
        agent_command: 'agy acp',
        cwd: root,
        name: 'wait',
        messages: [
          { User: { id: 'u1', content: [{ Text: 'run check' }] } },
          { Agent: { id: 'a1', content: [{ Text: 'Hello world' }] } },
        ],
      }),
      'utf8',
    );

    let releasePermission!: () => void;
    let permObservedState: string | undefined;
    let permObservedWaitingOn: unknown;

    const factory: RuntimeFactory = () => ({
      async ensureSession(input) {
        return {
          sessionKey: input.sessionKey,
          backend: 'acpx',
          runtimeSessionName: 'rt-wait',
          acpxRecordId: 'rec-wait',
          cwd: input.cwd,
        };
      },
      startTurn(input) {
        let settle!: (res: AcpRuntimeTurnResult) => void;
        const result = new Promise<AcpRuntimeTurnResult>((res) => {
          settle = res;
        });
        async function* stream(): AsyncIterable<AcpRuntimeEvent> {
          yield { type: 'text_delta', text: 'Hello ' };
          yield { type: 'text_delta', text: 'world' };
          await input.onPermissionRequest?.(
            {
              sessionId: 'acp-wait',
              inferredKind: 'edit',
              raw: {
                sessionId: 'acp-wait',
                toolCall: { toolCallId: 'tc-wait-1', title: 'Edit src/main.ts', kind: 'edit' },
                options: [{ optionId: 'allow', kind: 'allow_once', name: 'Allow' }],
              },
            },
            { signal: new AbortController().signal },
          );
          yield { type: 'text_delta', text: 'done.' };
          settle({ status: 'completed', stopReason: 'end_turn' });
        }
        return {
          requestId: input.requestId,
          promptStarted: Promise.resolve(),
          events: stream(),
          result,
          async cancel() {},
          async closeStream() {},
        };
      },
      async getStatus() {
        return { acpxRecordId: 'rec-wait', summary: 'ok' };
      },
      async cancel() {},
      async close() {},
      async shutdown() {},
    });

    const manager = new AcpHarnessManager(
      {
        directory: root,
        bridgeScriptPath: fakeBridge,
        targetsFilePath: targetsFile,
        sessionsDir,
        liveRegistryDir: path.join(root, 'live'),
        permission: {
          assert: async () => {
            await new Promise<void>((resolve) => {
              releasePermission = resolve;
            });
          },
        },
        session: { synthetic: async () => {} },
      },
      { runtimeFactory: factory },
    );

    try {
      const turnPromise = manager.delegate(
        { agent: 'remote-ws', sessionKey: 'wait', prompt: 'run check', background: false },
        {
          sessionID: 'ses_p',
          agent: 'orchestrator',
          messageID: 'm1',
          id: 'c1',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );

      await new Promise((r) => setTimeout(r, 30));
      const statusMid = await manager.sessionAction({ action: 'status', agent: 'remote-ws', sessionKey: 'wait' });
      const parsedMid = JSON.parse(statusMid.content) as {
        snapshot: { state: string; waitingOn?: Array<{ kind: string; title: string }> };
      };
      permObservedState = parsedMid.snapshot.state;
      permObservedWaitingOn = parsedMid.snapshot.waitingOn;
      const eventsMidRes = await manager.sessionAction({ action: 'events', agent: 'remote-ws', sessionKey: 'wait' });
      const eventsMidPayload = JSON.parse(eventsMidRes.content) as {
        nextCursor: number;
        events: Array<{ type: string; text: string; cursor: number }>;
      };
      expect(eventsMidPayload.events.find((e) => e.type === 'text_delta')?.text).toBe('Hello world');
      const midCursor = eventsMidPayload.nextCursor;

      releasePermission();
      await turnPromise;

      expect(permObservedState).toBe('waiting');
      expect((permObservedWaitingOn as Array<{ title: string }>)?.[0]?.title).toBe('Edit src/main.ts');

      const eventsAfterRes = await manager.sessionAction({
        action: 'events',
        agent: 'remote-ws',
        sessionKey: 'wait',
        cursor: midCursor,
      });
      const eventsAfterPayload = JSON.parse(eventsAfterRes.content) as {
        events: Array<{ type: string; text: string; cursor: number }>;
      };
      // Coalesced text_delta must advance cursor so pollers filtering `cursor > midCursor` observe updates.
      const coalescedAfter = eventsAfterPayload.events.find((e) => e.type === 'text_delta');
      expect(coalescedAfter?.text).toBe('Hello worlddone.');
      expect(coalescedAfter?.cursor).toBeGreaterThan(midCursor);

      const eventsRes = await manager.sessionAction({ action: 'events', agent: 'remote-ws', sessionKey: 'wait' });
      const eventsPayload = JSON.parse(eventsRes.content) as { events: Array<{ type: string; text: string }> };
      const textEvents = eventsPayload.events.filter((e) => e.type === 'text_delta');
      // Adjacent "Hello " + "world" + "done." deltas still occupy a single ring slot.
      expect(textEvents.length).toBe(1);
      expect(textEvents[0]?.text).toBe('Hello worlddone.');

      const msgRes = await manager.sessionAction({
        action: 'messages',
        agent: 'remote-ws',
        sessionKey: 'wait',
        last: true,
      });
      const msgPayload = JSON.parse(msgRes.content) as { totalMessages: number; messages: Array<{ id?: string }> };
      expect(msgPayload.totalMessages).toBe(2);
      expect(msgPayload.messages[0]?.id).toBe('a1');
    } finally {
      await manager.shutdown();
    }
  });

  test('cancels running oneshot via findExistingEntry and honors per-target fs/terminal on local stdio targets', async () => {
    const root = makeTempDir();
    const sessionsDir = path.join(root, 'sessions');
    const targetsFile = path.join(root, 'targets.json');
    const fakeBin = path.join(root, 'fake-acp.js');
    mkdirSync(sessionsDir, { recursive: true });
    writeFileSync(fakeBin, '#!/usr/bin/env node\n', { encoding: 'utf8', mode: 0o755 });
    writeFileSync(
      targetsFile,
      JSON.stringify({
        targets: {
          'sandboxed-local': {
            transport: 'stdio',
            command: [fakeBin],
            fs: false,
            terminal: false,
          },
        },
      }),
      'utf8',
    );

    const controlled = createControlledRuntime({});
    const observedCaps: Array<{ fs: boolean; terminal: boolean }> = [];
    const manager = new AcpHarnessManager(
      {
        directory: root,
        targetsFilePath: targetsFile,
        sessionsDir,
        liveRegistryDir: path.join(root, 'live'),
        permission: { assert: async () => {} },
        session: { synthetic: async () => {} },
      },
      {
        runtimeFactory: (opts) => {
          observedCaps.push({ fs: opts.fs, terminal: opts.terminal });
          return controlled.factory(opts);
        },
      },
    );

    try {
      const started = await manager.delegate(
        { agent: 'sandboxed-local', prompt: 'wait-for-cancel', background: true },
        {
          sessionID: 'ses_p',
          agent: 'orchestrator',
          messageID: 'm1',
          id: 'c1',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );
      const oneshotKey = String(started.metadata.sessionKey);
      expect(oneshotKey).toStartWith('oneshot-');
      expect(observedCaps).toEqual([{ fs: false, terminal: false }]);

      await new Promise((r) => setTimeout(r, 30));
      await manager.cancelSession('sandboxed-local', oneshotKey, root);
      await new Promise((r) => setTimeout(r, 40));

      expect(controlled.calls.some((c) => c.method === 'turn.cancel')).toBe(true);
    } finally {
      await manager.shutdown();
    }
  });
});
