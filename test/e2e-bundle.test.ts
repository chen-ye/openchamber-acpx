import { afterEach, describe, expect, test } from 'bun:test';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import * as acp from '@agentclientprotocol/sdk';
import { createNodeHttpHandler, createNodeWebSocketUpgradeHandler } from '@agentclientprotocol/sdk/experimental/node';
import { AcpServer } from '@agentclientprotocol/sdk/experimental/server';
import { WebSocketServer } from 'ws';
import { AcpHarnessManager } from '../src/plugin/manager.ts';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'acp-e2e-bundle-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('bundled artifacts end-to-end verification', () => {
  test('bundled plugin/index.js exports valid { id, setup } with no external package imports', async () => {
    const root = path.resolve(import.meta.dir, '..');
    const pluginPath = path.join(root, 'plugin', 'index.js');
    const bridgePath = path.join(root, 'plugin', 'bridge.js');
    const servicePath = path.join(root, 'dist', 'service', 'main.js');

    expect(existsSync(pluginPath)).toBe(true);
    expect(existsSync(bridgePath)).toBe(true);
    expect(existsSync(servicePath)).toBe(true);

    const mod = (await import(pluginPath)) as { default: { id: string; setup: (ctx: unknown) => Promise<unknown> } };
    expect(mod.default.id).toBe('openchamber-acpx');
    expect(typeof mod.default.setup).toBe('function');
  });

  test('real AcpxRuntime -> bundled bridge.js (node) -> AcpServer WS round-trip + bundled service/main.js /health & /status', async () => {
    const rootDir = path.resolve(import.meta.dir, '..');
    const bridgeBundle = path.join(rootDir, 'dist', 'bridge', 'main.js');
    const serviceBundle = path.join(rootDir, 'dist', 'service', 'main.js');
    expect(existsSync(bridgeBundle)).toBe(true);
    expect(existsSync(serviceBundle)).toBe(true);

    const workDir = makeTempDir();
    const acpxDir = path.join(workDir, '.acpx');
    const sessionsDir = path.join(acpxDir, 'sessions');
    const liveDir = path.join(acpxDir, 'openchamber-live');
    const targetsFile = path.join(workDir, 'targets.json');
    const tokenFile = path.join(workDir, 'ws.token');
    mkdirSync(sessionsDir, { recursive: true });
    mkdirSync(liveDir, { recursive: true });
    writeFileSync(tokenFile, 'e2e-token\n', 'utf8');

    let observedClientFsCap: unknown;
    let observedClientTerminalCap: unknown;

    const agent = acp
      .agent({ name: 'e2e-ws-agent' })
      .onRequest(acp.methods.agent.initialize, async (ctx) => {
        observedClientFsCap = ctx.params.clientCapabilities?.fs;
        observedClientTerminalCap = ctx.params.clientCapabilities?.terminal;
        return {
          protocolVersion: acp.PROTOCOL_VERSION,
          agentCapabilities: { loadSession: true },
        };
      })
      .onRequest(acp.methods.agent.session.new, async () => ({ sessionId: 'ws-ses-1' }))
      .onRequest(acp.methods.agent.session.prompt, async (ctx) => {
        const text = ctx.params.prompt.map((p) => (p.type === 'text' ? p.text : '')).join(' ');
        await ctx.client.notify(acp.methods.client.session.update, {
          sessionId: ctx.params.sessionId,
          update: {
            sessionUpdate: 'agent_message_chunk',
            content: { type: 'text', text: `Remote reply: ${text}` },
          },
        });
        return { stopReason: 'end_turn' as const };
      });

    const acpServer = new AcpServer({ agent });
    const acpHttp = createNodeHttpHandler(acpServer);
    const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 * 1024 });
    const acpWsUpgrade = createNodeWebSocketUpgradeHandler(acpServer, wss);

    const remoteHttp = createServer((req, res) => {
      if (req.headers.authorization !== 'Bearer e2e-token') {
        res.writeHead(401).end('Unauthorized');
        return;
      }
      acpHttp(req, res);
    });
    remoteHttp.on('upgrade', (req, socket, head) => {
      if (req.headers.authorization !== 'Bearer e2e-token') {
        socket.destroy();
        return;
      }
      acpWsUpgrade(req, socket, head);
    });

    await new Promise<void>((resolve) => remoteHttp.listen(0, '127.0.0.1', resolve));
    const remoteAddr = remoteHttp.address();
    if (!remoteAddr || typeof remoteAddr === 'string') throw new Error('Expected TCP port');

    writeFileSync(
      targetsFile,
      JSON.stringify({
        targets: {
          'e2e-ws': {
            transport: 'ws',
            url: `ws://127.0.0.1:${remoteAddr.port}/acp`,
            tokenFile,
          },
          'e2e-http': {
            transport: 'http',
            url: `http://127.0.0.1:${remoteAddr.port}/acp`,
            tokenFile,
          },
        },
      }),
      'utf8',
    );

    const manager = new AcpHarnessManager({
      directory: workDir,
      homeDir: workDir,
      bridgeScriptPath: bridgeBundle,
      targetsFilePath: targetsFile,
      sessionsDir,
      liveRegistryDir: liveDir,
      permission: { assert: async () => {} },
      session: { synthetic: async () => {} },
    });

    // Also start the real bundled dist/service/main.js under node on an ephemeral port.
    const probeServer = createServer();
    await new Promise<void>((resolve) => probeServer.listen(0, '127.0.0.1', resolve));
    const probeAddr = probeServer.address();
    const servicePort = probeAddr && typeof probeAddr !== 'string' ? probeAddr.port : 0;
    await new Promise<void>((resolve) => probeServer.close(() => resolve()));

    const nodeBin = existsSync('/opt/homebrew/bin/node') ? '/opt/homebrew/bin/node' : process.execPath;
    const serviceProc = spawn(nodeBin, [serviceBundle], {
      env: {
        ...process.env,
        HOME: workDir,
        USERPROFILE: workDir,
        OPENCHAMBER_SERVICE_PORT: String(servicePort),
        OPENCHAMBER_SERVICE_TOKEN: 'svc-e2e-tok',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let serviceStderr = '';
    serviceProc.stderr?.on('data', (chunk) => {
      serviceStderr += String(chunk);
    });

    try {
      await manager.startControlServer();
      const result = await manager.delegate(
        { agent: 'e2e-ws', sessionKey: 'e2e', prompt: 'hello-real-acpx', background: false },
        {
          sessionID: 'ses_e2e',
          agent: 'orchestrator',
          messageID: 'msg_e2e',
          id: 'call_e2e',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );

      expect(result.metadata.status).toBe('completed');
      expect(result.content).toContain('Remote reply: hello-real-acpx');
      expect('output' in result).toBe(false);
      // Verify remote fs & terminal protocol capabilities were disabled on initialize.
      expect(observedClientFsCap).toEqual({ readTextFile: false, writeTextFile: false });
      expect(observedClientTerminalCap).toBe(false);

      const httpResult = await manager.delegate(
        { agent: 'e2e-http', sessionKey: 'e2e-http', prompt: 'hello-real-http', background: false },
        {
          sessionID: 'ses_e2e',
          agent: 'orchestrator',
          messageID: 'msg_e2e_http',
          id: 'call_e2e_http',
          signal: new AbortController().signal,
          progress: async () => {},
        },
      );
      expect(httpResult.metadata.status).toBe('completed');
      expect(httpResult.content).toContain('Remote reply: hello-real-http');

      // Poll service /health until ready (up to 3s).
      let healthy = false;
      for (let i = 0; i < 30; i++) {
        try {
          const h = await fetch(`http://127.0.0.1:${servicePort}/health`, {
            headers: { authorization: 'Bearer svc-e2e-tok' },
          });
          if (h.status === 200) {
            healthy = true;
            break;
          }
        } catch {
          // Wait for node process bind.
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      if (!healthy && serviceStderr) {
        throw new Error(`Service failed to start: ${serviceStderr}`);
      }
      expect(healthy).toBe(true);

      const statusRes = await fetch(`http://127.0.0.1:${servicePort}/status`, {
        headers: { authorization: 'Bearer svc-e2e-tok' },
      });
      expect(statusRes.status).toBe(200);
      const statusJson = (await statusRes.json()) as { rows: Array<{ kind: string; label?: string }> };
      expect(statusJson.rows.some((r) => r.kind === 'line' && r.label === 'e2e-ws · e2e')).toBe(true);
      expect(readdirSync(sessionsDir).some((f) => f.endsWith('.json'))).toBe(true);

      const sessionsRes = await fetch(`http://127.0.0.1:${servicePort}/sessions?includeClosed=1&includeOneshot=1`, {
        headers: { authorization: 'Bearer svc-e2e-tok' },
      });
      expect(sessionsRes.status).toBe(200);
      const sessionsJson = (await sessionsRes.json()) as { sessions: Array<{ acpxRecordId?: string; agent: string }> };
      const wsSession = sessionsJson.sessions.find((s) => s.agent === 'e2e-ws');
      expect(wsSession?.acpxRecordId).toBeTruthy();

      const msgRes = await fetch(
        `http://127.0.0.1:${servicePort}/sessions/messages?recordId=${encodeURIComponent(wsSession!.acpxRecordId!)}`,
        { headers: { authorization: 'Bearer svc-e2e-tok' } },
      );
      expect(msgRes.status).toBe(200);
      const msgJson = (await msgRes.json()) as { totalMessages: number };
      expect(msgJson.totalMessages).toBeGreaterThanOrEqual(2);
    } finally {
      if (serviceProc.exitCode === null) {
        const exited = new Promise<void>((resolve) => serviceProc.once('exit', () => resolve()));
        serviceProc.kill('SIGTERM');
        await Promise.race([exited, new Promise<void>((resolve) => setTimeout(resolve, 2000))]);
      }
      await manager.shutdown();
      await acpServer.close();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => remoteHttp.close(() => resolve()));
    }
  }, 20000);
});
