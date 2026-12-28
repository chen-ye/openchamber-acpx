import os from 'node:os';
import path from 'node:path';
import type { AcpPermissionRequest } from 'acpx/runtime';

export interface PermissionClaim {
  readonly action: string;
  readonly resources: readonly string[];
  readonly save: readonly string[];
  readonly metadata: Record<string, unknown>;
}

export interface BuildPermissionClaimsInput {
  readonly request: AcpPermissionRequest;
  readonly targetId: string;
  readonly isRemote: boolean;
  readonly cwd: string;
  readonly sessionKey: string;
  readonly homeDir?: string;
}

const KNOWN_ACP_KINDS = new Set([
  'read',
  'edit',
  'delete',
  'move',
  'search',
  'execute',
  'think',
  'fetch',
  'switch_mode',
  'other',
]);

const SINGLE_PATH_KEYS = ['path', 'file_path', 'filePath', 'Path', 'TargetFile', 'file', 'filename', 'directory', 'dir', 'SearchPath'];
const EXTRA_PATH_KEYS = ['old_path', 'new_path', 'source', 'destination', 'src', 'dest', 'target', 'from', 'to'];
const COMMAND_KEYS = ['command', 'CommandLine', 'cmd', 'script'];
const URL_KEYS = ['url', 'Url', 'uri', 'href'];

function normalizeKind(rawKind: string | undefined): string {
  if (!rawKind) return 'other';
  const cleaned = rawKind.trim().toLowerCase();
  return KNOWN_ACP_KINDS.has(cleaned) ? cleaned : 'other';
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function expandHome(inputPath: string, homeDir: string): string {
  if (inputPath === '~') return homeDir;
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return path.join(homeDir, inputPath.slice(2));
  }
  return inputPath;
}

function normalizeForComparison(p: string): string {
  const resolved = path.resolve(p);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isInsideDir(filePath: string, dirPath: string): boolean {
  const target = normalizeForComparison(filePath);
  const root = normalizeForComparison(dirPath);
  if (target === root) return true;
  const rel = path.relative(root, target);
  return rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function extractPaths(rawInput: unknown, locations: ReadonlyArray<{ readonly path?: string }> | null | undefined): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (value: unknown) => {
    if (typeof value !== 'string') return;
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(trimmed);
  };

  if (Array.isArray(locations)) {
    for (const loc of locations) {
      push(loc?.path);
    }
  }
  const rec = asRecord(rawInput);
  if (rec) {
    for (const key of SINGLE_PATH_KEYS) push(rec[key]);
    for (const key of EXTRA_PATH_KEYS) push(rec[key]);
    if (Array.isArray(rec.paths)) {
      for (const item of rec.paths) push(item);
    }
  }
  return out;
}

function extractCommand(rawInput: unknown): string | undefined {
  const rec = asRecord(rawInput);
  if (!rec) return undefined;
  for (const key of COMMAND_KEYS) {
    const val = rec[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function extractUrl(rawInput: unknown): string | undefined {
  const rec = asRecord(rawInput);
  if (!rec) return undefined;
  for (const key of URL_KEYS) {
    const val = rec[key];
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
    }
  }
  return undefined;
}

function commandSavePatterns(command: string): string[] {
  const trimmed = command.trim();
  if (!trimmed || trimmed.includes('\n')) return ['*'];
  const tokens = trimmed.split(/\s+/u).filter(Boolean);
  if (tokens.length === 0) return ['*'];
  const head = tokens[0]!;
  if (tokens.length >= 2 && /^[A-Za-z0-9._-]+$/u.test(tokens[1]!)) {
    return [`${head} ${tokens[1]} *`, `${head} *`, '*'];
  }
  return [`${head} *`, '*'];
}

function pathSavePatterns(paths: readonly string[]): string[] {
  const globs = new Set<string>();
  for (const p of paths) {
    const dir = path.dirname(p).replace(/\\/g, '/');
    globs.add(`${dir}/*`);
  }
  globs.add('*');
  return [...globs];
}

function urlSavePatterns(url: string): string[] {
  try {
    const parsed = new URL(url);
    return [`${parsed.origin}/*`, '*'];
  } catch {
    return ['*'];
  }
}

function acpFallbackClaim(
  kind: string,
  targetId: string,
  title: string,
  baseMetadata: Record<string, unknown>,
  reason: string,
): PermissionClaim {
  const action = `acp_${kind}`;
  return {
    action,
    resources: [`${targetId}:${title}`],
    save: [`${targetId}:*`],
    metadata: {
      ...baseMetadata,
      mappedAction: action,
      fallbackReason: reason,
    },
  };
}

/**
 * Translates an ACP permission request into one or more ordered OpenCode V2 `permission.assert` claims.
 *
 * - Remote targets (`isRemote: true`) stay isolated on granular `acp_<kind>` actions so local
 *   `opencode.jsonc` allow rules never auto-approve off-box harnesses.
 * - Local `read`/`search` map to `read`; `edit`/`delete`/`move` map to `edit`; `execute` maps to `shell`;
 *   `fetch` maps to `webfetch`. File ops touching paths outside `cwd` emit an `external_directory`
 *   boundary claim first (OpenCode V2 two-tier authorization invariant).
 * - Non-IO kinds (`think`, `switch_mode`, `other`) stay on distinct `acp_<kind>` actions — never lumped.
 * - Missing or unparseable inputs fail closed to `acp_<kind>` rather than matching wildcard native rules.
 */
export function buildPermissionClaims(input: BuildPermissionClaimsInput): PermissionClaim[] {
  const { request, targetId, isRemote, cwd, sessionKey } = input;
  const homeDir = input.homeDir ?? os.homedir();
  const toolCall = request.raw.toolCall;
  const kind = normalizeKind(request.inferredKind ?? toolCall.kind ?? undefined);
  const title = toolCall.title?.trim() || toolCall.toolCallId || 'ACP tool call';
  const toolName =
    typeof (toolCall as { readonly name?: unknown }).name === 'string' &&
    (toolCall as { readonly name?: string }).name?.trim()
      ? (toolCall as { readonly name: string }).name.trim()
      : undefined;

  const baseMetadata: Record<string, unknown> = {
    source: 'openchamber-acpx',
    agent: targetId,
    targetId,
    sessionKey,
    acpKind: kind,
    kind,
    title,
    ...(toolName ? { toolName } : {}),
    toolCallId: toolCall.toolCallId,
    isRemote,
  };

  if (isRemote) {
    return [acpFallbackClaim(kind, targetId, title, baseMetadata, 'remote-target-isolated')];
  }

  if (kind === 'read' || kind === 'search' || kind === 'edit' || kind === 'delete' || kind === 'move') {
    const rawPaths = extractPaths(toolCall.rawInput, toolCall.locations);
    if (rawPaths.length === 0) {
      return [acpFallbackClaim(kind, targetId, title, baseMetadata, 'missing-path')];
    }

    const resolvedPaths = rawPaths.map((p) => {
      const expanded = expandHome(p, homeDir);
      return path.isAbsolute(expanded) ? path.resolve(expanded) : path.resolve(cwd, expanded);
    });

    const claims: PermissionClaim[] = [];
    const externalDirs = new Set<string>();
    for (const fullPath of resolvedPaths) {
      if (!isInsideDir(fullPath, cwd)) {
        const parent = path.dirname(fullPath).replace(/\\/g, '/');
        externalDirs.add(`${parent}/*`);
      }
    }
    if (externalDirs.size > 0) {
      const extList = [...externalDirs];
      claims.push({
        action: 'external_directory',
        resources: extList,
        save: extList,
        metadata: {
          ...baseMetadata,
          mappedAction: 'external_directory',
        },
      });
    }

    const nativeAction = kind === 'read' || kind === 'search' ? 'read' : 'edit';
    claims.push({
      action: nativeAction,
      resources: resolvedPaths,
      save: pathSavePatterns(resolvedPaths),
      metadata: {
        ...baseMetadata,
        mappedAction: nativeAction,
        paths: resolvedPaths,
      },
    });
    return claims;
  }

  if (kind === 'execute') {
    const command = extractCommand(toolCall.rawInput);
    if (!command) {
      return [acpFallbackClaim(kind, targetId, title, baseMetadata, 'missing-command')];
    }
    return [
      {
        action: 'shell',
        resources: [command],
        save: commandSavePatterns(command),
        metadata: {
          ...baseMetadata,
          mappedAction: 'shell',
          command,
        },
      },
    ];
  }

  if (kind === 'fetch') {
    const url = extractUrl(toolCall.rawInput);
    if (!url) {
      return [acpFallbackClaim(kind, targetId, title, baseMetadata, 'missing-url')];
    }
    return [
      {
        action: 'webfetch',
        resources: [url],
        save: urlSavePatterns(url),
        metadata: {
          ...baseMetadata,
          mappedAction: 'webfetch',
          url,
        },
      },
    ];
  }

  // Keep distinct ACP non-IO kinds (`think`, `switch_mode`, `other`) on separate granular actions.
  return [acpFallbackClaim(kind, targetId, title, baseMetadata, 'non-io-acp-kind')];
}
