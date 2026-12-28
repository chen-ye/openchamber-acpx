import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { guestStatusViewSchema } from '@openchamber/sdk/schemas';
import { writeLiveRegistration } from '../src/shared/live-registry.ts';
import { AcpStatusService, createStatusHttpServer } from '../src/service/main.ts';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'acp-service-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('AcpStatusService', () => {
  test('aggregates live plugin sessions and saved disk sessions into valid GuestStatusView and forwards actions', async () => {
    const root = makeTempDir();
    const liveDir = path.join(root, 'live');
    const sessionsDir = path.join(root, 'sessions');
    const targetsFile = path.join(root, 'targets.json');
    mkdirSync(liveDir, { recursive: true });
    mkdirSync(sessionsDir, { recursive: true });
    writeFileSync(targetsFile, JSON.stringify({ targets: {} }), 'utf8');

    const cancelledCalls: Array<Record<string, unknown>> = [];
    const pluginServer = http.createServer((req, res) => {
      if (req.headers.authorization !== 'Bearer plugin-secret') {
        res.writeHead(401).end('{}');
        return;
      }
      if (req.method === 'GET' && req.url === '/status') {
        res.writeHead(200, { 'content-type': 'application/json' }).end(
          JSON.stringify({
            instanceId: 'inst-1',
            cwd: '/repo/app',
            pid: process.pid,
            targets: [],
            sessions: [
              {
                id: 'remote-ws:/repo/app:audit',
                agent: 'remote-ws',
                sessionKey: 'audit',
                cwd: '/repo/app',
                transport: 'ws',
                state: 'running',
                toolTitle: 'Reading src/auth.ts',
                updatedAt: Date.now(),
                eventCount: 4,
                instanceId: 'inst-1',
              },
            ],
          }),
        );
        return;
      }
      if (req.method === 'POST' && req.url === '/cancel') {
        let raw = '';
        req.on('data', (c) => (raw += String(c)));
        req.on('end', () => {
          cancelledCalls.push(JSON.parse(raw) as Record<string, unknown>);
          res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true }));
        });
        return;
      }
      res.writeHead(404).end('{}');
    });
    await new Promise<void>((resolve) => pluginServer.listen(0, '127.0.0.1', resolve));
    const pluginAddr = pluginServer.address();
    if (!pluginAddr || typeof pluginAddr === 'string') throw new Error('Expected TCP port');

    writeLiveRegistration(
      {
        instanceId: 'inst-1',
        pid: process.pid,
        cwd: '/repo/app',
        port: pluginAddr.port,
        token: 'plugin-secret',
        startedAt: Date.now(),
      },
      liveDir,
    );

    const savedId = 'rec-saved-1';
    writeFileSync(
      path.join(sessionsDir, `${savedId}.json`),
      JSON.stringify({
        schema: 'acpx.session.v1',
        acpx_record_id: savedId,
        acp_session_id: 'acp-1',
        agent_command: 'gemini --acp',
        cwd: '/repo/app',
        name: 'saved-notes',
        title: 'Schema notes',
        created_at: '2026-12-01T00:00:00.000Z',
        last_used_at: '2026-12-01T00:01:00.000Z',
        updated_at: '2026-12-01T00:01:00.000Z',
        cumulative_token_usage: { input_tokens: 10, output_tokens: 20, total_tokens: 30 },
        messages: [
          { User: { id: 'u1', content: [{ Text: 'Check schema' }] } },
          { Agent: { id: 'a1', content: [{ Text: 'Checked schema' }], tool_results: {} } },
        ],
      }),
      'utf8',
    );

    const service = new AcpStatusService({ liveRegistryDir: liveDir, sessionsDir, targetsFilePath: targetsFile });
    const httpServer = createStatusHttpServer(service, 'svc-tok');
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const svcAddr = httpServer.address();
    if (!svcAddr || typeof svcAddr === 'string') throw new Error('Expected TCP port');

    try {
      const health = await fetch(`http://127.0.0.1:${svcAddr.port}/health`, {
        headers: { authorization: 'Bearer svc-tok' },
      });
      expect(health.status).toBe(200);

      const unauth = await fetch(`http://127.0.0.1:${svcAddr.port}/status`);
      expect(unauth.status).toBe(401);

      const statusRes = await fetch(`http://127.0.0.1:${svcAddr.port}/status?directory=%2Frepo%2Fapp`, {
        headers: { authorization: 'Bearer svc-tok' },
      });
      expect(statusRes.status).toBe(200);
      const view = (await statusRes.json()) as Record<string, unknown>;
      const parsed = guestStatusViewSchema.safeParse(view);
      expect(parsed.success).toBe(true);
      if (!parsed.success) throw new Error('Schema failed');

      expect(parsed.data.rows.length).toBe(2);
      const liveRow = parsed.data.rows[0];
      expect(liveRow?.kind).toBe('line');
      if (liveRow?.kind === 'line') {
        expect(liveRow.label).toContain('remote-ws · audit');
        expect(liveRow.badge?.label).toBe('WS');
        const cancelBtn = liveRow.actions?.find((a) => a.kind === 'button' && a.label === 'Cancel');
        expect(cancelBtn).toBeDefined();
        if (cancelBtn) {
          const postRes = await fetch(`http://127.0.0.1:${svcAddr.port}/status`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: 'Bearer svc-tok',
            },
            body: JSON.stringify({ id: cancelBtn.id }),
          });
          expect(postRes.status).toBe(200);
          expect(cancelledCalls).toEqual([{ agent: 'remote-ws', sessionKey: 'audit', cwd: '/repo/app' }]);
        }
      }

      const savedRow = parsed.data.rows[1];
      if (savedRow?.kind === 'line') {
        const closeBtn = savedRow.actions?.find((a) => a.kind === 'button' && a.label === 'Close');
        expect(closeBtn).toBeDefined();
        if (closeBtn) {
          const closeRes = await fetch(`http://127.0.0.1:${svcAddr.port}/status`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: 'Bearer svc-tok',
            },
            body: JSON.stringify({ id: closeBtn.id }),
          });
          expect(closeRes.status).toBe(200);
          const updatedRecord = JSON.parse(readFileSync(path.join(sessionsDir, `${savedId}.json`), 'utf8')) as {
            closed?: boolean;
          };
          expect(updatedRecord.closed).toBe(true);
        }
      }

      // Sidepanel endpoints should read persisted snake_case transcripts including closed records.
      const panelSessionsRes = await fetch(`http://127.0.0.1:${svcAddr.port}/sessions?includeClosed=1`, {
        headers: { authorization: 'Bearer svc-tok' },
      });
      expect(panelSessionsRes.status).toBe(200);
      const panelSessions = (await panelSessionsRes.json()) as {
        sessions: Array<{ acpxRecordId?: string; state: string; tokenUsage?: { totalTokens?: number } }>;
      };
      expect(panelSessions.sessions.some((s) => s.acpxRecordId === savedId && s.state === 'closed')).toBe(true);

      const panelMsgsRes = await fetch(
        `http://127.0.0.1:${svcAddr.port}/sessions/messages?recordId=${encodeURIComponent(savedId)}`,
        { headers: { authorization: 'Bearer svc-tok' } },
      );
      expect(panelMsgsRes.status).toBe(200);
      const panelMsgs = (await panelMsgsRes.json()) as {
        totalMessages: number;
        title?: string;
        tokenUsage?: { totalTokens?: number };
      };
      expect(panelMsgs.totalMessages).toBe(2);
      expect(panelMsgs.title).toBe('Schema notes');
      expect(panelMsgs.tokenUsage?.totalTokens).toBe(30);
    } finally {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
      await new Promise<void>((resolve) => pluginServer.close(() => resolve()));
    }
  });

  test('renders waiting state with warning dot and waitingOn title', async () => {
    const root = makeTempDir();
    const liveDir = path.join(root, 'live');
    const sessionsDir = path.join(root, 'sessions');
    const targetsFile = path.join(root, 'targets.json');
    mkdirSync(liveDir, { recursive: true });
    mkdirSync(sessionsDir, { recursive: true });
    writeFileSync(targetsFile, JSON.stringify({ targets: {} }), 'utf8');

    const pluginServer = http.createServer((req, res) => {
      if (req.headers.authorization !== 'Bearer wait-tok') {
        res.writeHead(401).end('{}');
        return;
      }
      if (req.method === 'GET' && req.url === '/status') {
        res.writeHead(200, { 'content-type': 'application/json' }).end(
          JSON.stringify({
            instanceId: 'inst-wait',
            cwd: '/repo/app',
            pid: process.pid,
            targets: [],
            sessions: [
              {
                id: 'agy:/repo/app:fix',
                agent: 'agy',
                sessionKey: 'fix',
                cwd: '/repo/app',
                transport: 'stdio',
                state: 'waiting',
                waitingOn: [{ kind: 'permission', id: 'tc-9', title: 'Edit src/app.ts', since: Date.now() }],
                updatedAt: Date.now(),
                eventCount: 2,
                instanceId: 'inst-wait',
              },
            ],
          }),
        );
        return;
      }
      res.writeHead(404).end('{}');
    });
    await new Promise<void>((resolve) => pluginServer.listen(0, '127.0.0.1', resolve));
    const addr = pluginServer.address();
    if (!addr || typeof addr === 'string') throw new Error('Expected TCP port');

    writeLiveRegistration(
      { instanceId: 'inst-wait', pid: process.pid, cwd: '/repo/app', port: addr.port, token: 'wait-tok', startedAt: Date.now() },
      liveDir,
    );

    const service = new AcpStatusService({ liveRegistryDir: liveDir, sessionsDir, targetsFilePath: targetsFile });
    try {
      const view = await service.buildStatusView('/repo/app');
      const row = view.rows[0];
      expect(row?.kind).toBe('line');
      if (row?.kind === 'line') {
        expect(row.dot).toBe('warning');
        expect(row.value).toBe('waiting');
        expect(row.content?.kind === 'text' ? row.content.text : '').toContain('waiting: Edit src/app.ts');
        expect(row.actions?.some((a) => a.kind === 'button' && a.label === 'Cancel')).toBe(true);
      }
    } finally {
      await new Promise<void>((resolve) => pluginServer.close(() => resolve()));
    }
  });
});
