import { afterEach, describe, expect, test } from 'bun:test';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Writable, Readable } from 'node:stream';
import { spawn } from 'node:child_process';
import * as acp from '@agentclientprotocol/sdk';
import { createNodeHttpHandler, createNodeWebSocketUpgradeHandler } from '@agentclientprotocol/sdk/experimental/node';
import { AcpServer } from '@agentclientprotocol/sdk/experimental/server';
import { WebSocketServer } from 'ws';
import { FileAcpCookieStore } from '../src/bridge/cookie-store.ts';
import { openRemoteAcpStream, parseBridgeArgs, resolveBridgeHeaders } from '../src/bridge/main.ts';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'acp-bridge-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('bridge config & cookie persistence', () => {
  test('parseBridgeArgs validates transport and URL schemes', () => {
    const parsed = parseBridgeArgs([
      '--transport',
      'ws',
      '--url',
      'wss://example.com/acp',
      '--target',
      'remote-claude',
      '--cookie-jar',
      '/tmp/jar.json',
    ]);
    expect(parsed).toEqual({
      transport: 'ws',
      url: 'wss://example.com/acp',
      targetId: 'remote-claude',
      cookieJar: '/tmp/jar.json',
      targetsFile: undefined,
    });
    expect(() => parseBridgeArgs(['--transport', 'ws', '--url', 'https://example.com/acp'])).toThrow();
    expect(() => parseBridgeArgs(['--transport', 'http', '--url', 'ws://example.com/acp'])).toThrow();
  });

  test('resolveBridgeHeaders reads authEnv or tokenFile without leaking in argv', () => {
    const dir = makeTempDir();
    const tokenPath = path.join(dir, 'tok');
    writeFileSync(tokenPath, 'tok-from-file\n', 'utf8');

    expect(
      resolveBridgeHeaders({ authEnv: 'MY_TOK', headers: { 'X-Org': 'acme' } }, { MY_TOK: 'secret-1' }),
    ).toEqual({
      'X-Org': 'acme',
      Authorization: 'Bearer secret-1',
    });

    expect(resolveBridgeHeaders({ tokenFile: tokenPath, authScheme: 'raw' })).toEqual({
      Authorization: 'tok-from-file',
    });
  });

  test('FileAcpCookieStore persists Set-Cookie values to disk with 0600 mode across instances', () => {
    const dir = makeTempDir();
    const jarPath = path.join(dir, 'cookies.json');
    const store1 = new FileAcpCookieStore(jarPath);
    const respHeaders = new Headers();
    respHeaders.append('Set-Cookie', 'affinity=node-42; Path=/; HttpOnly');
    store1.store(respHeaders);

    expect(existsSync(jarPath)).toBe(true);
    if (process.platform !== 'win32') {
      expect(statSync(jarPath).mode & 0o777).toBe(0o600);
    }

    const store2 = new FileAcpCookieStore(jarPath);
    const outHeaders = new Headers();
    store2.apply(outHeaders);
    expect(outHeaders.get('Cookie')).toBe('affinity=node-42');

    store2.clear();
    const clearedHeaders = new Headers();
    new FileAcpCookieStore(jarPath).apply(clearedHeaders);
    expect(clearedHeaders.get('Cookie')).toBeNull();
  });
});

async function startTestAcpServer(expectedAuth: string) {
  const seenAuth: Array<string | undefined> = [];
  const seenCookies: Array<string | undefined> = [];

  const agent = acp
    .agent({ name: 'test-remote-agent' })
    .onRequest(acp.methods.agent.initialize, async () => ({
      protocolVersion: acp.PROTOCOL_VERSION,
      agentCapabilities: { loadSession: true },
    }))
    .onRequest(acp.methods.agent.session.new, async () => ({ sessionId: 'ses-remote-1' }))
    .onRequest(acp.methods.agent.session.prompt, async (ctx) => {
      const text = ctx.params.prompt
        .map((part) => (part.type === 'text' ? part.text : ''))
        .join(' ');
      await ctx.client.notify(acp.methods.client.session.update, {
        sessionId: ctx.params.sessionId,
        update: {
          sessionUpdate: 'agent_message_chunk',
          content: { type: 'text', text: `Echo:${text}` },
        },
      });
      return { stopReason: 'end_turn' as const };
    });

  const acpServer = new AcpServer({ agent });
  const acpHttp = createNodeHttpHandler(acpServer);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 * 1024 });
  const acpWsUpgrade = createNodeWebSocketUpgradeHandler(acpServer, wss);

  const server = createServer((req, res) => {
    seenAuth.push(req.headers.authorization);
    seenCookies.push(req.headers.cookie);
    if (req.headers.authorization !== expectedAuth) {
      res.writeHead(401).end('Unauthorized');
      return;
    }
    if (req.method === 'POST' && req.url?.startsWith('/acp')) {
      res.setHeader('Set-Cookie', 'acp_route=worker-7; Path=/');
    }
    acpHttp(req, res);
  });

  server.on('upgrade', (req, socket, head) => {
    seenAuth.push(req.headers.authorization);
    seenCookies.push(req.headers.cookie);
    if (req.headers.authorization !== expectedAuth) {
      socket.destroy();
      return;
    }
    acpWsUpgrade(req, socket, head);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Expected TCP port');

  return {
    port: addr.port,
    seenAuth,
    seenCookies,
    close: async () => {
      await acpServer.close();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

describe('WebSocket and Streamable HTTP ACP transport round-trips', () => {
  test('connects over WebSocket with auth header and receives streamed response', async () => {
    const dir = makeTempDir();
    const jarPath = path.join(dir, 'ws-jar.json');
    const srv = await startTestAcpServer('Bearer ws-secret');
    try {
      const stream = openRemoteAcpStream(
        { transport: 'ws', url: `ws://127.0.0.1:${srv.port}/acp`, cookieJar: jarPath },
        { Authorization: 'Bearer ws-secret' },
        new FileAcpCookieStore(jarPath),
      );

      const updates: string[] = [];
      const result = await acp
        .client({ name: 'test-ws-client' })
        .onNotification(acp.methods.client.session.update, async (ctx) => {
          const u = ctx.params.update;
          if (u.sessionUpdate === 'agent_message_chunk' && u.content.type === 'text') {
            updates.push(u.content.text);
          }
        })
        .connectWith(stream, async (ctx) => {
          await ctx.request(acp.methods.agent.initialize, {
            protocolVersion: acp.PROTOCOL_VERSION,
            clientCapabilities: {},
          });
          const ses = await ctx.request(acp.methods.agent.session.new, { cwd: '/tmp', mcpServers: [] });
          return await ctx.request(acp.methods.agent.session.prompt, {
            sessionId: ses.sessionId,
            prompt: [{ type: 'text', text: 'via-ws' }],
          });
        });

      expect(result.stopReason).toBe('end_turn');
      expect(updates.join('')).toBe('Echo:via-ws');
      expect(srv.seenAuth[0]).toBe('Bearer ws-secret');
    } finally {
      await srv.close();
    }
  });

  test('connects over Streamable HTTP and persists affinity cookies', async () => {
    const dir = makeTempDir();
    const jarPath = path.join(dir, 'http-jar.json');
    const srv = await startTestAcpServer('Bearer http-secret');
    try {
      const stream = openRemoteAcpStream(
        { transport: 'http', url: `http://127.0.0.1:${srv.port}/acp`, cookieJar: jarPath },
        { Authorization: 'Bearer http-secret' },
        new FileAcpCookieStore(jarPath),
      );

      const updates: string[] = [];
      const result = await acp
        .client({ name: 'test-http-client' })
        .onNotification(acp.methods.client.session.update, async (ctx) => {
          const u = ctx.params.update;
          if (u.sessionUpdate === 'agent_message_chunk' && u.content.type === 'text') {
            updates.push(u.content.text);
          }
        })
        .connectWith(stream, async (ctx) => {
          await ctx.request(acp.methods.agent.initialize, {
            protocolVersion: acp.PROTOCOL_VERSION,
            clientCapabilities: {},
          });
          const ses = await ctx.request(acp.methods.agent.session.new, { cwd: '/tmp', mcpServers: [] });
          return await ctx.request(acp.methods.agent.session.prompt, {
            sessionId: ses.sessionId,
            prompt: [{ type: 'text', text: 'via-http' }],
          });
        });

      expect(result.stopReason).toBe('end_turn');
      expect(updates.join('')).toBe('Echo:via-http');
      const savedCookies = JSON.parse(readFileSync(jarPath, 'utf8')) as Record<string, string>;
      expect(savedCookies.acp_route).toBe('worker-7');
      expect(srv.seenCookies.some((c) => c?.includes('acp_route=worker-7'))).toBe(true);
    } finally {
      await srv.close();
    }
  });

  test('stdio bridge process forwards NDJSON messages to WebSocket ACP server', async () => {
    const dir = makeTempDir();
    const targetsFile = path.join(dir, 'targets.json');
    const jarPath = path.join(dir, 'proc-jar.json');
    const srv = await startTestAcpServer('Bearer cli-secret');

    writeFileSync(
      targetsFile,
      JSON.stringify({
        targets: {
          'test-ws': {
            transport: 'ws',
            url: `ws://127.0.0.1:${srv.port}/acp`,
            authEnv: 'TEST_BRIDGE_TOK',
          },
        },
      }),
      'utf8',
    );

    const bridgeEntry = path.resolve(import.meta.dir, '../src/bridge/main.ts');
    const child = spawn(
      process.execPath,
      [
        bridgeEntry,
        '--transport',
        'ws',
        '--url',
        `ws://127.0.0.1:${srv.port}/acp`,
        '--target',
        'test-ws',
        '--targets-file',
        targetsFile,
        '--cookie-jar',
        jarPath,
      ],
      {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, TEST_BRIDGE_TOK: 'cli-secret' },
      },
    );

    try {
      const stream = acp.ndJsonStream(
        Writable.toWeb(child.stdin!) as WritableStream<Uint8Array>,
        Readable.toWeb(child.stdout!) as ReadableStream<Uint8Array>,
      );

      const updates: string[] = [];
      const result = await acp
        .client({ name: 'test-stdio-to-ws' })
        .onNotification(acp.methods.client.session.update, async (ctx) => {
          const u = ctx.params.update;
          if (u.sessionUpdate === 'agent_message_chunk' && u.content.type === 'text') {
            updates.push(u.content.text);
          }
        })
        .connectWith(stream, async (ctx) => {
          await ctx.request(acp.methods.agent.initialize, {
            protocolVersion: acp.PROTOCOL_VERSION,
            clientCapabilities: {},
          });
          const ses = await ctx.request(acp.methods.agent.session.new, { cwd: '/tmp', mcpServers: [] });
          return await ctx.request(acp.methods.agent.session.prompt, {
            sessionId: ses.sessionId,
            prompt: [{ type: 'text', text: 'over-bridge-cli' }],
          });
        });

      expect(result.stopReason).toBe('end_turn');
      expect(updates.join('')).toBe('Echo:over-bridge-cli');
    } finally {
      child.kill('SIGTERM');
      await srv.close();
    }
  });
});
