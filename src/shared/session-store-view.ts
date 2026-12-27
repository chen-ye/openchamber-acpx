import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defaultAcpxSessionsDir } from './targets.ts';
import type { LiveSessionSnapshot, ResolvedTarget, TargetTransport } from './types.ts';

interface RawSessionMessage {
  readonly User?: { readonly content?: ReadonlyArray<{ readonly Text?: string }> };
  readonly Agent?: { readonly content?: ReadonlyArray<{ readonly Text?: string }> };
}

interface RawSessionRecord {
  readonly schema?: string;
  readonly acpxRecordId?: string;
  readonly acpSessionId?: string;
  readonly agentCommand?: string;
  readonly cwd?: string;
  readonly name?: string;
  readonly createdAt?: string;
  readonly lastUsedAt?: string;
  readonly lastPromptAt?: string;
  readonly closed?: boolean;
  readonly closedAt?: string;
  readonly updated_at?: string;
  readonly lastRequestId?: string;
  readonly messages?: ReadonlyArray<RawSessionMessage>;
  readonly acpx?: {
    readonly current_model_id?: string;
    readonly config_options?: ReadonlyArray<{
      readonly id?: string;
      readonly category?: string;
    }>;
  };
}

export interface SavedSessionOptions {
  readonly currentModelId?: string;
  readonly configOptions?: ReadonlyArray<{
    readonly id?: string;
    readonly category?: string;
  }>;
}

export function readSavedAcpxSessionOptions(
  acpxRecordId: string,
  options: { readonly sessionsDir?: string; readonly homeDir?: string } = {},
): SavedSessionOptions | undefined {
  const homeDir = options.homeDir ?? os.homedir();
  const dir = options.sessionsDir ?? defaultAcpxSessionsDir(homeDir);
  if (!existsSync(dir)) return undefined;

  const candidates = [
    path.join(dir, `${encodeURIComponent(acpxRecordId)}.json`),
    path.join(dir, `${acpxRecordId}.json`),
  ];
  const filePath = candidates.find((candidate) => existsSync(candidate));
  if (!filePath) return undefined;

  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as RawSessionRecord;
    if (!parsed || typeof parsed !== 'object' || !parsed.acpx) return undefined;
    return {
      currentModelId: typeof parsed.acpx.current_model_id === 'string' ? parsed.acpx.current_model_id : undefined,
      configOptions: Array.isArray(parsed.acpx.config_options) ? parsed.acpx.config_options : undefined,
    };
  } catch {
    return undefined;
  }
}

function parseTimestamp(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function inferAgentAndTransport(
  agentCommand: string,
  targets: readonly ResolvedTarget[],
): { readonly agent: string; readonly transport: TargetTransport } {
  const normalized = agentCommand.trim();
  for (const target of targets) {
    if (target.commandString === normalized) {
      return { agent: target.id, transport: target.transport };
    }
  }
  if (normalized.includes('claude-agent-acp')) return { agent: 'claude', transport: 'stdio' };
  if (normalized.includes('gemini') && normalized.includes('--acp')) return { agent: 'gemini', transport: 'stdio' };
  if (normalized.includes('agy')) return { agent: 'agy', transport: 'stdio' };
  if (normalized.includes('opencode') && normalized.includes('acp')) return { agent: 'opencode', transport: 'stdio' };
  if (normalized.includes('--transport ws')) return { agent: 'remote-ws', transport: 'ws' };
  if (normalized.includes('--transport http')) return { agent: 'remote-http', transport: 'http' };
  const firstToken = path.basename(normalized.split(/\s+/u)[0] ?? normalized);
  return { agent: firstToken || 'custom', transport: 'stdio' };
}

function extractLastAgentText(messages: ReadonlyArray<RawSessionMessage> | undefined): string | undefined {
  if (!messages || messages.length === 0) return undefined;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (!msg?.Agent?.content) continue;
    const text = msg.Agent.content
      .map((part) => (typeof part.Text === 'string' ? part.Text : ''))
      .filter(Boolean)
      .join('')
      .trim();
    if (text) return text.slice(0, 240);
  }
  return undefined;
}

export function listSavedAcpxSessions(
  options: {
    readonly sessionsDir?: string;
    readonly homeDir?: string;
    readonly targets?: readonly ResolvedTarget[];
    readonly includeClosed?: boolean;
  } = {},
): LiveSessionSnapshot[] {
  const homeDir = options.homeDir ?? os.homedir();
  const dir = options.sessionsDir ?? defaultAcpxSessionsDir(homeDir);
  if (!existsSync(dir)) return [];

  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }

  const targets = options.targets ?? [];
  const out: LiveSessionSnapshot[] = [];
  for (const file of entries) {
    if (!file.endsWith('.json') || file.startsWith('.')) continue;
    const fullPath = path.join(dir, file);
    try {
      const parsed = JSON.parse(readFileSync(fullPath, 'utf8')) as RawSessionRecord;
      if (!parsed || typeof parsed !== 'object' || !parsed.acpxRecordId || !parsed.agentCommand || !parsed.cwd) {
        continue;
      }
      if (parsed.acpxRecordId.includes(':oneshot:')) continue;
      if (parsed.closed && !options.includeClosed) continue;
      const { agent, transport } = inferAgentAndTransport(parsed.agentCommand, targets);
      const sessionKey = parsed.name?.trim() || 'default';
      const updatedAt = Math.max(
        parseTimestamp(parsed.updated_at),
        parseTimestamp(parsed.lastUsedAt),
        parseTimestamp(parsed.lastPromptAt),
        parseTimestamp(parsed.createdAt),
      );
      out.push({
        id: `${agent}:${parsed.cwd}:${sessionKey}`,
        acpxRecordId: parsed.acpxRecordId,
        agent,
        sessionKey,
        cwd: parsed.cwd,
        transport,
        state: parsed.closed ? 'closed' : 'idle',
        requestId: parsed.lastRequestId,
        lastText: extractLastAgentText(parsed.messages),
        updatedAt,
        eventCount: parsed.messages?.length ?? 0,
      });
    } catch {
      // Skip malformed or partially-written session records.
    }
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function markSavedAcpxSessionClosed(
  acpxRecordId: string,
  options: { readonly sessionsDir?: string; readonly homeDir?: string } = {},
): boolean {
  const homeDir = options.homeDir ?? os.homedir();
  const dir = options.sessionsDir ?? defaultAcpxSessionsDir(homeDir);
  if (!existsSync(dir)) return false;

  const candidate = path.join(dir, `${acpxRecordId}.json`);
  const targetFiles = existsSync(candidate)
    ? [candidate]
    : readdirSync(dir)
        .filter((name) => name.endsWith('.json'))
        .map((name) => path.join(dir, name));

  for (const filePath of targetFiles) {
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as Record<string, unknown>;
      if (parsed.acpxRecordId !== acpxRecordId) continue;
      const nowIso = new Date().toISOString();
      parsed.closed = true;
      parsed.closedAt = nowIso;
      parsed.updated_at = nowIso;
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');
      renameSync(tmp, filePath);
      return true;
    } catch {
      // Keep scanning if one file cannot be read or written.
    }
  }
  return false;
}
