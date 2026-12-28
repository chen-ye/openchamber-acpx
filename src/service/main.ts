import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, watch, type FSWatcher } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  createServiceHost,
  GUEST_STATUS_CONTROL_LABEL_MAX,
  GUEST_STATUS_VIEW_NOTE_MAX,
  GUEST_STATUS_VIEW_ROWS_MAX,
  GUEST_STATUS_VIEW_TEXT_MAX,
  type GuestStatusAction,
  type GuestStatusRow,
  type GuestStatusView,
} from '@openchamber/sdk';
import { guestStatusViewSchema } from '@openchamber/sdk/schemas';
import {
  defaultLiveRegistryDir,
  fetchAllLivePluginStatuses,
  fetchPluginEvents,
  sendPluginSessionAction,
  type PluginEventsResponse,
} from '../shared/live-registry.ts';
import {
  listSavedAcpxSessions,
  markSavedAcpxSessionClosed,
  readSavedAcpxSessionMessages,
} from '../shared/session-store-view.ts';
import { defaultAcpxSessionsDir } from '../shared/targets.ts';
import { resolveTargets } from '../shared/targets.ts';
import type { LivePluginRegistration, LiveSessionSnapshot, SessionMessagesResult } from '../shared/types.ts';

export interface StatusActionTarget {
  readonly action: 'cancel' | 'close';
  readonly session: LiveSessionSnapshot;
  readonly registration?: LivePluginRegistration;
}

export interface ServiceConfig {
  readonly liveRegistryDir?: string;
  readonly sessionsDir?: string;
  readonly targetsFilePath?: string;
}

export interface MergedSessionItem {
  readonly session: LiveSessionSnapshot;
  readonly registration?: LivePluginRegistration;
}

function clampText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1))}…`;
}

function shortId(prefix: string, raw: string): string {
  const hash = createHash('sha256').update(raw).digest('hex').slice(0, 12);
  return `${prefix}-${hash}`;
}

function dotForState(state: LiveSessionSnapshot['state']): 'accent' | 'warning' | 'success' | 'error' | 'muted' {
  switch (state) {
    case 'running':
      return 'accent';
    case 'waiting':
      return 'warning';
    case 'idle':
      return 'success';
    case 'error':
      return 'error';
    case 'closed':
      return 'muted';
  }
}

function badgeForTransport(transport: LiveSessionSnapshot['transport']): {
  readonly label: string;
  readonly tone: 'default' | 'info' | 'accent';
} {
  if (transport === 'ws') return { label: 'WS', tone: 'info' };
  if (transport === 'http') return { label: 'HTTP', tone: 'info' };
  return { label: 'stdio', tone: 'default' };
}

function statePriority(state: LiveSessionSnapshot['state']): number {
  switch (state) {
    case 'waiting':
      return 0;
    case 'running':
      return 1;
    case 'error':
      return 2;
    case 'idle':
      return 3;
    case 'closed':
      return 4;
  }
}

function detailForSession(session: LiveSessionSnapshot): string {
  if (session.state === 'waiting') {
    const first = session.waitingOn?.[0];
    return first ? `waiting: ${first.title}` : 'waiting for user input';
  }
  if (session.state === 'running') return session.toolTitle ?? 'running turn';
  if (session.state === 'error') return session.error ?? 'turn failed';
  return session.title ?? session.lastText ?? session.cwd;
}

function sameDir(a: string, b: string): boolean {
  return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
}

export class AcpStatusService {
  private readonly config: ServiceConfig;
  private readonly actionTargets = new Map<string, StatusActionTarget>();

  constructor(config: ServiceConfig = {}) {
    this.config = config;
  }

  private async collectSessions(options: {
    readonly directory?: string | null;
    readonly includeClosed?: boolean;
    readonly includeOneshot?: boolean;
  }): Promise<{
    readonly targets: ReturnType<typeof resolveTargets>;
    readonly merged: MergedSessionItem[];
  }> {
    const includeClosed = options.includeClosed ?? false;
    const includeOneshot = options.includeOneshot ?? false;
    const targets = resolveTargets({
      cwd: options.directory ?? undefined,
      targetsFilePath: this.config.targetsFilePath,
    });
    const liveResults = await fetchAllLivePluginStatuses(this.config.liveRegistryDir);
    const savedSessions = listSavedAcpxSessions({
      sessionsDir: this.config.sessionsDir,
      targets,
      includeClosed,
      includeOneshot,
    });

    const mergedByKey = new Map<string, MergedSessionItem>();
    const liveRecordIds = new Set<string>();

    for (const { registration, status } of liveResults) {
      for (const session of status.sessions) {
        if (session.isOneshot && !includeOneshot) continue;
        if (session.state === 'closed' && !includeClosed) continue;
        mergedByKey.set(session.id, { session, registration });
        if (session.acpxRecordId) liveRecordIds.add(session.acpxRecordId);
      }
    }

    for (const saved of savedSessions) {
      if (saved.acpxRecordId && liveRecordIds.has(saved.acpxRecordId)) continue;
      if (!mergedByKey.has(saved.id)) {
        mergedByKey.set(saved.id, { session: saved });
      }
    }

    const merged = [...mergedByKey.values()].sort((a, b) => {
      const pDiff = statePriority(a.session.state) - statePriority(b.session.state);
      if (pDiff !== 0) return pDiff;
      if (options.directory) {
        const aMatch = sameDir(a.session.cwd, options.directory) ? 1 : 0;
        const bMatch = sameDir(b.session.cwd, options.directory) ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
      }
      return b.session.updatedAt - a.session.updatedAt;
    });

    return { targets, merged };
  }

  async listSessionsPayload(options: {
    readonly directory?: string | null;
    readonly includeClosed?: boolean;
    readonly includeOneshot?: boolean;
  }): Promise<{
    readonly targets: ReadonlyArray<{
      readonly id: string;
      readonly name: string;
      readonly transport: LiveSessionSnapshot['transport'];
      readonly available: boolean;
      readonly authIssue?: string;
    }>;
    readonly sessions: ReadonlyArray<LiveSessionSnapshot & { readonly live: boolean }>;
  }> {
    const { targets, merged } = await this.collectSessions(options);
    return {
      targets: targets.map((t) => ({
        id: t.id,
        name: t.name,
        transport: t.transport,
        available: t.available,
        ...(t.authIssue ? { authIssue: t.authIssue } : {}),
      })),
      sessions: merged.map(({ session, registration }) => ({
        ...session,
        live: Boolean(registration && session.state !== 'closed'),
      })),
    };
  }

  async readMessagesPayload(
    recordId: string,
    options: {
      readonly role?: 'all' | 'user' | 'assistant';
      readonly limit?: number;
      readonly last?: boolean;
      readonly includeTools?: boolean;
      readonly includeThinking?: boolean;
    },
  ): Promise<SessionMessagesResult | null> {
    if (!recordId) return null;
    return (
      readSavedAcpxSessionMessages(recordId, {
        sessionsDir: this.config.sessionsDir,
        ...options,
      }) ?? null
    );
  }

  async readEventsPayload(query: {
    readonly agent: string;
    readonly sessionKey: string;
    readonly cwd: string;
    readonly cursor?: number;
  }): Promise<PluginEventsResponse | null> {
    const { merged } = await this.collectSessions({
      directory: query.cwd,
      includeClosed: true,
      includeOneshot: true,
    });
    const match = merged.find(
      (item) =>
        item.registration &&
        item.session.agent === query.agent &&
        item.session.sessionKey === query.sessionKey &&
        sameDir(item.session.cwd, query.cwd),
    );
    if (!match?.registration) return null;
    return fetchPluginEvents(match.registration, query);
  }

  async executeSessionAction(payload: {
    readonly action: 'cancel' | 'close';
    readonly agent: string;
    readonly sessionKey: string;
    readonly cwd: string;
    readonly acpxRecordId?: string;
  }): Promise<{ readonly ok: boolean; readonly statusCode: number; readonly message?: string }> {
    const { merged } = await this.collectSessions({
      directory: payload.cwd,
      includeClosed: true,
      includeOneshot: true,
    });
    const match = merged.find(
      (item) =>
        item.session.agent === payload.agent &&
        item.session.sessionKey === payload.sessionKey &&
        sameDir(item.session.cwd, payload.cwd) &&
        (!payload.acpxRecordId || item.session.acpxRecordId === payload.acpxRecordId),
    );

    if (match?.registration) {
      const result = await sendPluginSessionAction(match.registration, payload.action, {
        agent: match.session.agent,
        sessionKey: match.session.sessionKey,
        cwd: match.session.cwd,
      });
      if (!result.ok) {
        return { ok: false, statusCode: 409, message: result.error ?? `Failed to ${payload.action} session.` };
      }
      return { ok: true, statusCode: 200 };
    }

    const recordId = payload.acpxRecordId ?? match?.session.acpxRecordId;
    if (payload.action === 'close' && recordId) {
      const closed = markSavedAcpxSessionClosed(recordId, {
        sessionsDir: this.config.sessionsDir,
      });
      if (!closed) {
        return { ok: false, statusCode: 404, message: 'Saved session record not found on disk.' };
      }
      return { ok: true, statusCode: 200 };
    }

    return { ok: false, statusCode: 409, message: 'No active plugin process owns this session.' };
  }

  async buildStatusView(directory?: string | null): Promise<GuestStatusView> {
    const { targets, merged: sorted } = await this.collectSessions({
      directory,
      includeClosed: false,
      includeOneshot: false,
    });

    this.actionTargets.clear();
    const rows: GuestStatusRow[] = [];

    const authWarnings = targets.filter((t) => t.authIssue);
    const maxSessionRows = authWarnings.length > 0 ? GUEST_STATUS_VIEW_ROWS_MAX - 1 : GUEST_STATUS_VIEW_ROWS_MAX;

    for (const item of sorted.slice(0, maxSessionRows)) {
      const { session, registration } = item;
      const rowId = shortId('sess', session.id);
      const actions: GuestStatusAction[] = [];

      if ((session.state === 'running' || session.state === 'waiting') && registration) {
        const cancelId = shortId('cancel', session.id);
        this.actionTargets.set(cancelId, { action: 'cancel', session, registration });
        actions.push({
          kind: 'button',
          id: cancelId,
          label: 'Cancel',
          variant: 'outline',
        });
      }

      if (registration || session.acpxRecordId) {
        const closeId = shortId('close', session.id);
        this.actionTargets.set(closeId, { action: 'close', session, registration });
        actions.push({
          kind: 'button',
          id: closeId,
          label: 'Close',
          variant: 'destructive',
          confirm: clampText(`Close ${session.agent} (${session.sessionKey})?`, GUEST_STATUS_CONTROL_LABEL_MAX),
        });
      }

      const detail = detailForSession(session);
      const valueTone =
        session.state === 'waiting'
          ? 'warning'
          : session.state === 'running'
            ? 'accent'
            : session.state === 'error'
              ? 'error'
              : 'muted';

      rows.push({
        kind: 'line',
        id: rowId,
        label: clampText(`${session.agent} · ${session.sessionKey}`, GUEST_STATUS_CONTROL_LABEL_MAX),
        dot: dotForState(session.state),
        badge: badgeForTransport(session.transport),
        content: {
          kind: 'text',
          text: clampText(detail, GUEST_STATUS_VIEW_TEXT_MAX),
          tone: session.state === 'error' ? 'error' : session.state === 'waiting' ? 'warning' : 'muted',
        },
        value: session.state,
        valueTone,
        tooltip: clampText(`${session.cwd} (${session.state})`, GUEST_STATUS_VIEW_TEXT_MAX),
        ...(actions.length > 0 ? { actions } : {}),
      });
    }

    if (rows.length === 0) {
      const ready = targets.filter((t) => t.available && !t.authIssue).map((t) => t.id);
      const summary =
        ready.length > 0
          ? `Ready targets: ${ready.join(', ')}. No active ACP sessions.`
          : 'No ACP targets ready. Install claude/gemini/agy/opencode or add targets.json.';
      rows.push({
        kind: 'note',
        id: 'empty-note',
        text: clampText(summary, GUEST_STATUS_VIEW_NOTE_MAX),
        tone: ready.length > 0 ? 'muted' : 'warning',
      });
    }

    if (authWarnings.length > 0 && rows.length < GUEST_STATUS_VIEW_ROWS_MAX) {
      const first = authWarnings[0]!;
      rows.push({
        kind: 'note',
        id: 'auth-warning',
        text: clampText(`${first.id}: ${first.authIssue}`, GUEST_STATUS_VIEW_NOTE_MAX),
        tone: 'warning',
      });
    }

    const view: GuestStatusView = { rows };
    const checked = guestStatusViewSchema.safeParse(view);
    if (!checked.success) {
      return {
        rows: [
          {
            kind: 'note',
            id: 'schema-fallback',
            text: 'ACP status formatting error',
            tone: 'error',
          },
        ],
      };
    }
    return view;
  }

  async handleAction(actionId: string): Promise<{ readonly ok: boolean; readonly statusCode: number; readonly message?: string }> {
    const target = this.actionTargets.get(actionId);
    if (!target) {
      return { ok: false, statusCode: 404, message: 'Session is no longer active. Refresh and try again.' };
    }

    const { action, session, registration } = target;
    if (registration) {
      const result = await sendPluginSessionAction(registration, action, {
        agent: session.agent,
        sessionKey: session.sessionKey,
        cwd: session.cwd,
      });
      if (!result.ok) {
        return { ok: false, statusCode: 409, message: result.error ?? `Failed to ${action} session.` };
      }
      return { ok: true, statusCode: 200 };
    }

    if (action === 'close' && session.acpxRecordId) {
      const closed = markSavedAcpxSessionClosed(session.acpxRecordId, {
        sessionsDir: this.config.sessionsDir,
      });
      if (!closed) {
        return { ok: false, statusCode: 404, message: 'Saved session record not found on disk.' };
      }
      return { ok: true, statusCode: 200 };
    }

    return { ok: false, statusCode: 409, message: 'No active plugin process owns this session.' };
  }
}

function readBodyJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += String(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}') as Record<string, unknown>);
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function parseBoolParam(raw: string | null): boolean {
  return raw === '1' || raw === 'true';
}

export function createStatusHttpServer(service: AcpStatusService, token: string): http.Server {
  return http.createServer((req, res) => {
    if (req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(401, { 'content-type': 'application/json' }).end('{}');
      return;
    }

    const parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (req.method === 'GET' && parsedUrl.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
      return;
    }

    if (parsedUrl.pathname === '/status' && req.method === 'GET') {
      const directory = parsedUrl.searchParams.get('directory');
      service.buildStatusView(directory).then(
        (view) => {
          res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(view));
        },
        (err) => {
          const message = err instanceof Error ? err.message : String(err);
          res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ message }));
        },
      );
      return;
    }

    if (parsedUrl.pathname === '/status' && req.method === 'POST') {
      readBodyJson(req).then(
        (parsed) => {
          const actionId = typeof parsed.id === 'string' ? parsed.id : '';
          service.handleAction(actionId).then(
            (outcome) => {
              if (outcome.ok) {
                res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }));
              } else {
                res
                  .writeHead(outcome.statusCode, { 'content-type': 'application/json' })
                  .end(JSON.stringify({ message: outcome.message ?? 'Action failed' }));
              }
            },
            (err) => {
              const message = err instanceof Error ? err.message : String(err);
              res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ message }));
            },
          );
        },
        () => {
          res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ message: 'Invalid JSON body' }));
        },
      );
      return;
    }

    if (parsedUrl.pathname === '/sessions' && req.method === 'GET') {
      const directory = parsedUrl.searchParams.get('directory');
      const includeClosed = parseBoolParam(parsedUrl.searchParams.get('includeClosed'));
      const includeOneshot = parseBoolParam(parsedUrl.searchParams.get('includeOneshot'));
      service.listSessionsPayload({ directory, includeClosed, includeOneshot }).then(
        (payload) => {
          res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(payload));
        },
        (err) => {
          const message = err instanceof Error ? err.message : String(err);
          res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ message }));
        },
      );
      return;
    }

    if (parsedUrl.pathname === '/sessions/messages' && req.method === 'GET') {
      const recordId = parsedUrl.searchParams.get('recordId') ?? '';
      const roleRaw = parsedUrl.searchParams.get('role');
      const role = roleRaw === 'user' || roleRaw === 'assistant' ? roleRaw : 'all';
      const limitRaw = parsedUrl.searchParams.get('limit');
      const limit = limitRaw ? Number(limitRaw) : undefined;
      const last = parseBoolParam(parsedUrl.searchParams.get('last'));
      const includeTools = parsedUrl.searchParams.get('includeTools') !== '0';
      const includeThinking = parseBoolParam(parsedUrl.searchParams.get('includeThinking'));

      service
        .readMessagesPayload(recordId, {
          role,
          limit: limit && Number.isFinite(limit) && limit > 0 ? limit : undefined,
          last,
          includeTools,
          includeThinking,
        })
        .then(
          (payload) => {
            if (!payload) {
              res.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ message: 'Session transcript not found' }));
              return;
            }
            res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(payload));
          },
          (err) => {
            const message = err instanceof Error ? err.message : String(err);
            res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ message }));
          },
        );
      return;
    }

    if (parsedUrl.pathname === '/sessions/events' && req.method === 'GET') {
      const agent = parsedUrl.searchParams.get('agent') ?? '';
      const sessionKey = parsedUrl.searchParams.get('sessionKey') ?? 'default';
      const cwd = parsedUrl.searchParams.get('cwd') ?? '';
      const cursorRaw = parsedUrl.searchParams.get('cursor');
      const cursor = cursorRaw ? Number(cursorRaw) : 0;

      service
        .readEventsPayload({
          agent,
          sessionKey,
          cwd,
          cursor: Number.isFinite(cursor) ? cursor : 0,
        })
        .then(
          (payload) => {
            if (!payload) {
              res.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ message: 'Live session events unavailable' }));
              return;
            }
            res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(payload));
          },
          (err) => {
            const message = err instanceof Error ? err.message : String(err);
            res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ message }));
          },
        );
      return;
    }

    if (parsedUrl.pathname === '/sessions/action' && req.method === 'POST') {
      readBodyJson(req).then(
        (parsed) => {
          const action = parsed.action === 'cancel' || parsed.action === 'close' ? parsed.action : null;
          const agent = typeof parsed.agent === 'string' ? parsed.agent : '';
          const sessionKey = typeof parsed.sessionKey === 'string' ? parsed.sessionKey : 'default';
          const cwd = typeof parsed.cwd === 'string' ? parsed.cwd : '';
          const acpxRecordId = typeof parsed.acpxRecordId === 'string' ? parsed.acpxRecordId : undefined;
          if (!action || !agent) {
            res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ message: 'Missing action or agent' }));
            return;
          }
          service.executeSessionAction({ action, agent, sessionKey, cwd, acpxRecordId }).then(
            (outcome) => {
              if (outcome.ok) {
                res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }));
              } else {
                res
                  .writeHead(outcome.statusCode, { 'content-type': 'application/json' })
                  .end(JSON.stringify({ message: outcome.message ?? 'Action failed' }));
              }
            },
            (err) => {
              const message = err instanceof Error ? err.message : String(err);
              res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ message }));
            },
          );
        },
        () => {
          res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ message: 'Invalid JSON body' }));
        },
      );
      return;
    }

    res.writeHead(404, { 'content-type': 'application/json' }).end('{}');
  });
}

const isEntrypoint =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

function startDirectoryInvalidationWatchers(
  onChanged: (source: string) => void,
  debounceMs: number = 200,
): () => void {
  const dirs = [
    { source: 'sessions', dir: defaultAcpxSessionsDir() },
    { source: 'live', dir: defaultLiveRegistryDir() },
  ];
  const watchers: FSWatcher[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastSource = 'sessions';

  const schedule = (source: string) => {
    lastSource = source;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      onChanged(lastSource);
    }, debounceMs);
  };

  for (const { source, dir } of dirs) {
    try {
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      const watcher = watch(dir, { persistent: false }, (_eventType, filename) => {
        if (filename && typeof filename === 'string' && !filename.endsWith('.json')) return;
        schedule(source);
      });
      watcher.on('error', () => {
        // Ignore transient watcher errors; panel still keeps a slow fallback poll.
      });
      watchers.push(watcher);
    } catch {
      // Ignore watch setup failures (e.g. restricted FS / inotify limits).
    }
  }

  return () => {
    if (timer) clearTimeout(timer);
    for (const watcher of watchers) {
      try {
        watcher.close();
      } catch {
        // Ignore close errors during shutdown.
      }
    }
  };
}

if (isEntrypoint) {
  const port = Number(process.env.OPENCHAMBER_SERVICE_PORT);
  const token = process.env.OPENCHAMBER_SERVICE_TOKEN ?? '';
  if (!Number.isFinite(port) || port <= 0 || !token) {
    process.stderr.write('[openchamber-acpx service] Missing OPENCHAMBER_SERVICE_PORT or OPENCHAMBER_SERVICE_TOKEN\n');
    process.exit(1);
  }
  const service = new AcpStatusService();
  const server = createStatusHttpServer(service, token);
  server.listen(port, '127.0.0.1');

  const serviceHost = createServiceHost({ env: process.env });
  if (serviceHost) {
    const stopWatchers = startDirectoryInvalidationWatchers((source) => {
      void serviceHost.emit('sessions-changed', { source }).catch(() => {});
    });
    server.once('close', stopWatchers);
  }
}
