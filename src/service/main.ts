import { createHash } from 'node:crypto';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import {
  GUEST_STATUS_CONTROL_LABEL_MAX,
  GUEST_STATUS_VIEW_NOTE_MAX,
  GUEST_STATUS_VIEW_ROWS_MAX,
  GUEST_STATUS_VIEW_TEXT_MAX,
  type GuestStatusAction,
  type GuestStatusRow,
  type GuestStatusView,
} from '@openchamber/sdk';
import { guestStatusViewSchema } from '@openchamber/sdk/schemas';
import { fetchAllLivePluginStatuses, sendPluginSessionAction } from '../shared/live-registry.ts';
import { listSavedAcpxSessions, markSavedAcpxSessionClosed } from '../shared/session-store-view.ts';
import { resolveTargets } from '../shared/targets.ts';
import type { LivePluginRegistration, LiveSessionSnapshot } from '../shared/types.ts';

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

function clampText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1))}…`;
}

function shortId(prefix: string, raw: string): string {
  const hash = createHash('sha256').update(raw).digest('hex').slice(0, 12);
  return `${prefix}-${hash}`;
}

function dotForState(state: LiveSessionSnapshot['state']): 'accent' | 'success' | 'error' | 'muted' {
  switch (state) {
    case 'running':
      return 'accent';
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

export class AcpStatusService {
  private readonly config: ServiceConfig;
  private readonly actionTargets = new Map<string, StatusActionTarget>();

  constructor(config: ServiceConfig = {}) {
    this.config = config;
  }

  async buildStatusView(directory?: string | null): Promise<GuestStatusView> {
    const targets = resolveTargets({
      cwd: directory ?? undefined,
      targetsFilePath: this.config.targetsFilePath,
    });
    const liveResults = await fetchAllLivePluginStatuses(this.config.liveRegistryDir);
    const savedSessions = listSavedAcpxSessions({
      sessionsDir: this.config.sessionsDir,
      targets,
      includeClosed: false,
    });

    const regByInstance = new Map<string, LivePluginRegistration>();
    const mergedByKey = new Map<string, { readonly session: LiveSessionSnapshot; readonly registration?: LivePluginRegistration }>();

    for (const { registration, status } of liveResults) {
      regByInstance.set(registration.instanceId, registration);
      for (const session of status.sessions) {
        if (session.state === 'closed') continue;
        mergedByKey.set(session.id, { session, registration });
      }
    }

    for (const saved of savedSessions) {
      if (!mergedByKey.has(saved.id)) {
        mergedByKey.set(saved.id, { session: saved });
      }
    }

    const sorted = [...mergedByKey.values()].sort((a, b) => {
      if (a.session.state === 'running' && b.session.state !== 'running') return -1;
      if (a.session.state !== 'running' && b.session.state === 'running') return 1;
      if (directory) {
        const aMatch = a.session.cwd === directory ? 1 : 0;
        const bMatch = b.session.cwd === directory ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
      }
      return b.session.updatedAt - a.session.updatedAt;
    });

    this.actionTargets.clear();
    const rows: GuestStatusRow[] = [];

    const authWarnings = targets.filter((t) => t.authIssue);
    const maxSessionRows = authWarnings.length > 0 ? GUEST_STATUS_VIEW_ROWS_MAX - 1 : GUEST_STATUS_VIEW_ROWS_MAX;

    for (const item of sorted.slice(0, maxSessionRows)) {
      const { session, registration } = item;
      const rowId = shortId('sess', session.id);
      const actions: GuestStatusAction[] = [];

      if (session.state === 'running' && registration) {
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

      const detail =
        session.state === 'running'
          ? session.toolTitle ?? 'running turn'
          : session.state === 'error'
            ? session.error ?? 'turn failed'
            : session.lastText ?? session.cwd;

      rows.push({
        kind: 'line',
        id: rowId,
        label: clampText(`${session.agent} · ${session.sessionKey}`, GUEST_STATUS_CONTROL_LABEL_MAX),
        dot: dotForState(session.state),
        badge: badgeForTransport(session.transport),
        content: {
          kind: 'text',
          text: clampText(detail, GUEST_STATUS_VIEW_TEXT_MAX),
          tone: session.state === 'error' ? 'error' : 'muted',
        },
        value: session.state,
        valueTone: session.state === 'running' ? 'accent' : session.state === 'error' ? 'error' : 'muted',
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
      let body = '';
      req.on('data', (chunk) => {
        body += String(chunk);
      });
      req.on('end', () => {
        let actionId = '';
        try {
          const parsed = JSON.parse(body || '{}') as { id?: unknown };
          if (typeof parsed.id === 'string') actionId = parsed.id;
        } catch {
          res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ message: 'Invalid JSON body' }));
          return;
        }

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
      });
      return;
    }

    res.writeHead(404, { 'content-type': 'application/json' }).end('{}');
  });
}

const isEntrypoint =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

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
}
