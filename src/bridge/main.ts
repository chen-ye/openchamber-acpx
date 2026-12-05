import { readFileSync } from 'node:fs';
import { Readable, Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { ndJsonStream, type Stream } from '@agentclientprotocol/sdk';
import { createHttpStream } from '@agentclientprotocol/sdk/experimental/http-client';
import { createWebSocketStream, type WebSocketConstructor } from '@agentclientprotocol/sdk/experimental/ws-client';
import { WebSocket } from 'ws';
import { defaultTargetsFilePath, expandHome, readTargetEntry } from '../shared/targets.ts';
import type { TargetConfigEntry } from '../shared/types.ts';
import { FileAcpCookieStore } from './cookie-store.ts';

export interface BridgeCliArgs {
  readonly transport: 'ws' | 'http';
  readonly url: string;
  readonly targetId?: string;
  readonly cookieJar?: string;
  readonly targetsFile?: string;
}

export function parseBridgeArgs(argv: readonly string[]): BridgeCliArgs {
  let transport: string | undefined;
  let url: string | undefined;
  let targetId: string | undefined;
  let cookieJar: string | undefined;
  let targetsFile: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const next = argv[i + 1];
    switch (flag) {
      case '--transport':
        transport = next;
        i++;
        break;
      case '--url':
        url = next;
        i++;
        break;
      case '--target':
        targetId = next;
        i++;
        break;
      case '--cookie-jar':
        cookieJar = next;
        i++;
        break;
      case '--targets-file':
        targetsFile = next;
        i++;
        break;
      default:
        break;
    }
  }

  if (transport !== 'ws' && transport !== 'http') {
    throw new Error(`Invalid or missing --transport (expected "ws" or "http", got ${String(transport)})`);
  }
  if (!url) {
    throw new Error('Missing required --url argument');
  }
  const parsedUrl = new URL(url);
  if (transport === 'ws' && parsedUrl.protocol !== 'ws:' && parsedUrl.protocol !== 'wss:') {
    throw new Error(`WebSocket bridge requires ws:// or wss:// URL, got ${url}`);
  }
  if (transport === 'http' && parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error(`HTTP bridge requires http:// or https:// URL, got ${url}`);
  }

  return { transport, url, targetId, cookieJar, targetsFile };
}

export function resolveBridgeHeaders(
  entry: TargetConfigEntry | undefined,
  env: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (entry?.headers) {
    for (const [k, v] of Object.entries(entry.headers)) {
      if (typeof v === 'string' && v.length > 0) headers[k] = v;
    }
  }

  let secretValue: string | undefined;
  if (entry?.authEnv) {
    const raw = env[entry.authEnv]?.trim();
    if (!raw) {
      throw new Error(`Required auth environment variable "${entry.authEnv}" is not set`);
    }
    secretValue = raw;
  } else if (entry?.tokenFile) {
    const resolved = expandHome(entry.tokenFile);
    const raw = readFileSync(resolved, 'utf8').trim();
    if (!raw) {
      throw new Error(`Token file "${entry.tokenFile}" is empty`);
    }
    secretValue = raw;
  }

  if (secretValue) {
    const scheme = entry?.authScheme ?? 'bearer';
    if (scheme === 'raw' || /^(Bearer|Basic)\s+/i.test(secretValue)) {
      headers.Authorization = secretValue;
    } else {
      headers.Authorization = `Bearer ${secretValue}`;
    }
  }
  return headers;
}

export function openRemoteAcpStream(
  args: BridgeCliArgs,
  headers: Record<string, string>,
  cookieStore: FileAcpCookieStore,
): Stream {
  if (args.transport === 'ws') {
    return createWebSocketStream(args.url, {
      WebSocket: WebSocket satisfies WebSocketConstructor,
      headers,
      cookieStore,
    });
  }
  return createHttpStream(args.url, {
    headers,
    cookieStore,
  });
}

export async function runBridge(argv: readonly string[] = process.argv.slice(2)): Promise<void> {
  const args = parseBridgeArgs(argv);
  const targetsPath = args.targetsFile ?? defaultTargetsFilePath();
  const entry = args.targetId ? readTargetEntry(args.targetId, targetsPath) : undefined;
  const headers = resolveBridgeHeaders(entry, process.env);
  const cookieStore = new FileAcpCookieStore(args.cookieJar);

  const stdioStream = ndJsonStream(
    Writable.toWeb(process.stdout) as WritableStream<Uint8Array>,
    Readable.toWeb(process.stdin) as ReadableStream<Uint8Array>,
  );
  const remoteStream = openRemoteAcpStream(args, headers, cookieStore);

  const controller = new AbortController();
  const forward = stdioStream.readable.pipeTo(remoteStream.writable, { signal: controller.signal });
  const backward = remoteStream.readable.pipeTo(stdioStream.writable, { signal: controller.signal });

  try {
    await Promise.race([forward, backward]);
  } finally {
    controller.abort();
    await Promise.allSettled([forward, backward]);
  }
}

const isEntrypoint =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  runBridge().catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`[acp-stdio-bridge] ${message}\n`);
    process.exit(1);
  });
}
