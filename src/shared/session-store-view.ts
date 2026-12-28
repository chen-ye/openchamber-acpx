import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defaultAcpxSessionsDir } from './targets.ts';
import type {
  LiveSessionSnapshot,
  ResolvedTarget,
  SessionMessageItem,
  SessionMessagePart,
  SessionMessagesResult,
  SessionTokenUsage,
  TargetTransport,
} from './types.ts';

interface RawConfigOption {
  readonly id?: string;
  readonly category?: string;
  readonly currentValue?: string;
}

interface RawTokenUsage {
  readonly input_tokens?: number;
  readonly output_tokens?: number;
  readonly cache_creation_input_tokens?: number;
  readonly cache_read_input_tokens?: number;
  readonly thought_tokens?: number;
  readonly total_tokens?: number;
}

interface RawContentPart {
  readonly Text?: string;
  readonly Thinking?: { readonly text?: string } | string;
  readonly ToolUse?: {
    readonly id?: string;
    readonly name?: string;
    readonly raw_input?: string;
    readonly input?: unknown;
  };
}

interface RawSessionMessage {
  readonly User?: {
    readonly id?: string;
    readonly content?: ReadonlyArray<RawContentPart>;
  };
  readonly Agent?: {
    readonly id?: string;
    readonly content?: ReadonlyArray<RawContentPart>;
  };
}

interface RawSessionRecord {
  readonly schema?: string;
  readonly acpx_record_id?: string;
  readonly acp_session_id?: string;
  readonly agent_command?: string;
  readonly cwd?: string;
  readonly name?: string;
  readonly title?: string;
  readonly created_at?: string;
  readonly last_used_at?: string;
  readonly last_prompt_at?: string;
  readonly closed?: boolean;
  readonly closed_at?: string;
  readonly updated_at?: string;
  readonly last_request_id?: string;
  readonly cumulative_token_usage?: RawTokenUsage;
  readonly messages?: ReadonlyArray<RawSessionMessage>;
  readonly acpx?: {
    readonly current_model_id?: string;
    readonly config_options?: ReadonlyArray<RawConfigOption>;
  };
}

export interface SavedSessionOptions {
  readonly acpSessionId?: string;
  readonly title?: string;
  readonly currentModelId?: string;
  readonly currentAgentMode?: string;
  readonly currentThoughtLevel?: string;
  readonly tokenUsage?: SessionTokenUsage;
  readonly configOptions?: ReadonlyArray<RawConfigOption>;
}

export interface ReadMessagesOptions {
  readonly sessionsDir?: string;
  readonly homeDir?: string;
  readonly role?: 'all' | 'user' | 'assistant';
  readonly limit?: number;
  readonly last?: boolean;
  readonly includeTools?: boolean;
  readonly includeThinking?: boolean;
}

function findSessionRecordFile(
  acpxRecordId: string,
  options: { readonly sessionsDir?: string; readonly homeDir?: string } = {},
): string | undefined {
  const homeDir = options.homeDir ?? os.homedir();
  const dir = options.sessionsDir ?? defaultAcpxSessionsDir(homeDir);
  if (!existsSync(dir)) return undefined;

  const candidates = [
    path.join(dir, `${encodeURIComponent(acpxRecordId)}.json`),
    path.join(dir, `${acpxRecordId}.json`),
  ];
  const direct = candidates.find((candidate) => existsSync(candidate));
  if (direct) return direct;

  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return undefined;
  }
  for (const name of entries) {
    if (!name.endsWith('.json') || name.startsWith('.')) continue;
    const filePath = path.join(dir, name);
    const parsed = readRawRecordByFile(filePath);
    if (parsed?.acpx_record_id === acpxRecordId) return filePath;
  }
  return undefined;
}

interface CachedRecordEntry {
  readonly mtimeMs: number;
  readonly size: number;
  readonly record: RawSessionRecord;
}

const recordCache = new Map<string, CachedRecordEntry>();

function readRawRecordByFile(filePath: string): RawSessionRecord | undefined {
  try {
    const st = statSync(filePath);
    const cached = recordCache.get(filePath);
    if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
      return cached.record;
    }
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as RawSessionRecord;
    if (!parsed || typeof parsed !== 'object') return undefined;
    recordCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, record: parsed });
    return parsed;
  } catch {
    recordCache.delete(filePath);
    return undefined;
  }
}

function parseTokenUsage(raw: RawTokenUsage | undefined): SessionTokenUsage | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const usage: SessionTokenUsage = {
    ...(typeof raw.input_tokens === 'number' ? { inputTokens: raw.input_tokens } : {}),
    ...(typeof raw.output_tokens === 'number' ? { outputTokens: raw.output_tokens } : {}),
    ...(typeof raw.cache_creation_input_tokens === 'number'
      ? { cacheCreationInputTokens: raw.cache_creation_input_tokens }
      : {}),
    ...(typeof raw.cache_read_input_tokens === 'number'
      ? { cacheReadInputTokens: raw.cache_read_input_tokens }
      : {}),
    ...(typeof raw.thought_tokens === 'number' ? { thoughtTokens: raw.thought_tokens } : {}),
    ...(typeof raw.total_tokens === 'number' ? { totalTokens: raw.total_tokens } : {}),
  };
  return Object.keys(usage).length > 0 ? usage : undefined;
}

function extractConfigValue(
  options: ReadonlyArray<RawConfigOption> | undefined,
  categoryOrId: string,
): string | undefined {
  if (!Array.isArray(options)) return undefined;
  const match = options.find((opt) => opt.category === categoryOrId || opt.id === categoryOrId);
  return typeof match?.currentValue === 'string' && match.currentValue.length > 0
    ? match.currentValue
    : undefined;
}

function extractMetadataFromRecord(parsed: RawSessionRecord): SavedSessionOptions {
  const configOptions = Array.isArray(parsed.acpx?.config_options) ? parsed.acpx.config_options : undefined;
  const currentModelId =
    typeof parsed.acpx?.current_model_id === 'string' && parsed.acpx.current_model_id.length > 0
      ? parsed.acpx.current_model_id
      : extractConfigValue(configOptions, 'model');
  return {
    acpSessionId: typeof parsed.acp_session_id === 'string' ? parsed.acp_session_id : undefined,
    title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : undefined,
    currentModelId,
    currentAgentMode: extractConfigValue(configOptions, 'mode'),
    currentThoughtLevel:
      extractConfigValue(configOptions, 'thought_level') ?? extractConfigValue(configOptions, 'reasoning_effort'),
    tokenUsage: parseTokenUsage(parsed.cumulative_token_usage),
    configOptions,
  };
}

export function readSavedAcpxSessionOptions(
  acpxRecordId: string,
  options: { readonly sessionsDir?: string; readonly homeDir?: string } = {},
): SavedSessionOptions | undefined {
  const filePath = findSessionRecordFile(acpxRecordId, options);
  if (!filePath) return undefined;
  const parsed = readRawRecordByFile(filePath);
  if (!parsed) return undefined;
  return extractMetadataFromRecord(parsed);
}

function parseTimestamp(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function isOneshotRecordId(acpxRecordId: string): boolean {
  return acpxRecordId.includes(':oneshot:');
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

function parseToolInput(rawInput: string | undefined, fallback: unknown): unknown {
  if (typeof rawInput === 'string' && rawInput.trim()) {
    try {
      return JSON.parse(rawInput);
    } catch {
      return rawInput;
    }
  }
  return fallback;
}

function normalizeMessageParts(
  content: ReadonlyArray<RawContentPart> | undefined,
  includeTools: boolean,
  includeThinking: boolean,
): SessionMessagePart[] {
  if (!Array.isArray(content)) return [];
  const parts: SessionMessagePart[] = [];
  for (const part of content) {
    if (!part || typeof part !== 'object') continue;
    if (typeof part.Text === 'string' && part.Text.length > 0) {
      parts.push({ kind: 'text', text: part.Text });
      continue;
    }
    if (part.Thinking && includeThinking) {
      const thinkingText =
        typeof part.Thinking === 'string'
          ? part.Thinking
          : typeof part.Thinking.text === 'string'
            ? part.Thinking.text
            : '';
      if (thinkingText.length > 0) {
        parts.push({ kind: 'thinking', text: thinkingText });
      }
      continue;
    }
    if (part.ToolUse && includeTools) {
      const name = typeof part.ToolUse.name === 'string' ? part.ToolUse.name : 'tool_use';
      const input = parseToolInput(part.ToolUse.raw_input, part.ToolUse.input);
      parts.push({
        kind: 'tool_use',
        ...(typeof part.ToolUse.id === 'string' ? { id: part.ToolUse.id } : {}),
        name,
        ...(input !== undefined ? { input } : {}),
      });
    }
  }
  return parts;
}

export function readSavedAcpxSessionMessages(
  acpxRecordId: string,
  options: ReadMessagesOptions = {},
): SessionMessagesResult | undefined {
  const filePath = findSessionRecordFile(acpxRecordId, options);
  if (!filePath) return undefined;
  const parsed = readRawRecordByFile(filePath);
  if (!parsed || !parsed.acpx_record_id) return undefined;

  const meta = extractMetadataFromRecord(parsed);
  const roleFilter = options.role ?? 'all';
  const includeTools = options.includeTools ?? true;
  const includeThinking = options.includeThinking ?? false;

  const normalized: SessionMessageItem[] = [];
  for (const msg of parsed.messages ?? []) {
    if (msg?.User && (roleFilter === 'all' || roleFilter === 'user')) {
      const parts = normalizeMessageParts(msg.User.content, includeTools, includeThinking);
      if (parts.length > 0) {
        normalized.push({
          role: 'user',
          ...(typeof msg.User.id === 'string' ? { id: msg.User.id } : {}),
          parts,
        });
      }
    } else if (msg?.Agent && (roleFilter === 'all' || roleFilter === 'assistant')) {
      const parts = normalizeMessageParts(msg.Agent.content, includeTools, includeThinking);
      if (parts.length > 0) {
        normalized.push({
          role: 'assistant',
          ...(typeof msg.Agent.id === 'string' ? { id: msg.Agent.id } : {}),
          parts,
        });
      }
    }
  }

  const totalMessages = normalized.length;
  let sliced = normalized;
  if (options.last) {
    sliced = normalized.slice(-1);
  } else if (typeof options.limit === 'number' && options.limit > 0) {
    sliced = normalized.slice(-Math.floor(options.limit));
  }

  return {
    acpxRecordId: parsed.acpx_record_id,
    acpSessionId: meta.acpSessionId,
    title: meta.title,
    cwd: parsed.cwd,
    closed: Boolean(parsed.closed),
    currentModelId: meta.currentModelId,
    currentAgentMode: meta.currentAgentMode,
    currentThoughtLevel: meta.currentThoughtLevel,
    tokenUsage: meta.tokenUsage,
    totalMessages,
    messages: sliced,
  };
}

export function listSavedAcpxSessions(
  options: {
    readonly sessionsDir?: string;
    readonly homeDir?: string;
    readonly targets?: readonly ResolvedTarget[];
    readonly includeClosed?: boolean;
    readonly includeOneshot?: boolean;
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
  const includeClosed = options.includeClosed ?? false;
  const includeOneshot = options.includeOneshot ?? false;
  const out: LiveSessionSnapshot[] = [];

  for (const file of entries) {
    if (!file.endsWith('.json') || file.startsWith('.')) continue;
    const fullPath = path.join(dir, file);
    const parsed = readRawRecordByFile(fullPath);
    if (!parsed || !parsed.acpx_record_id || !parsed.agent_command || !parsed.cwd) {
      continue;
    }
    const isOneshot = isOneshotRecordId(parsed.acpx_record_id);
    if (isOneshot && !includeOneshot) continue;
    if (parsed.closed && !includeClosed) continue;

    const { agent, transport } = inferAgentAndTransport(parsed.agent_command, targets);
    const sessionKey = parsed.name?.trim() || 'default';
    const meta = extractMetadataFromRecord(parsed);
    const updatedAt = Math.max(
      parseTimestamp(parsed.updated_at),
      parseTimestamp(parsed.last_used_at),
      parseTimestamp(parsed.last_prompt_at),
      parseTimestamp(parsed.created_at),
    );
    out.push({
      id: isOneshot ? `${agent}:${parsed.cwd}:${parsed.acpx_record_id}` : `${agent}:${parsed.cwd}:${sessionKey}`,
      acpxRecordId: parsed.acpx_record_id,
      acpSessionId: meta.acpSessionId,
      title: meta.title,
      agent,
      sessionKey,
      cwd: parsed.cwd,
      transport,
      state: parsed.closed ? 'closed' : 'idle',
      isOneshot,
      requestId: parsed.last_request_id,
      lastText: extractLastAgentText(parsed.messages),
      currentModelId: meta.currentModelId,
      currentAgentMode: meta.currentAgentMode,
      currentThoughtLevel: meta.currentThoughtLevel,
      tokenUsage: meta.tokenUsage,
      startedAt: parseTimestamp(parsed.created_at) || undefined,
      updatedAt,
      eventCount: parsed.messages?.length ?? 0,
    });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function markSavedAcpxSessionClosed(
  acpxRecordId: string,
  options: { readonly sessionsDir?: string; readonly homeDir?: string } = {},
): boolean {
  const filePath = findSessionRecordFile(acpxRecordId, options);
  if (!filePath) return false;
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as Record<string, unknown>;
    if (parsed.acpx_record_id !== acpxRecordId) return false;
    const nowIso = new Date().toISOString();
    parsed.closed = true;
    parsed.closed_at = nowIso;
    parsed.updated_at = nowIso;
    const tmp = `${filePath}.${process.pid}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');
    renameSync(tmp, filePath);
    recordCache.delete(filePath);
    return true;
  } catch {
    return false;
  }
}
