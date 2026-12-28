import { constants as fsConstants } from 'node:fs';
import { accessSync, existsSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createAgentRegistry, type AcpAgentRegistry } from 'acpx/agent-registry';
import type { ResolvedTarget, TargetConfigEntry, TargetTransport, TargetsFile } from './types.ts';

const CLAUDE_ADAPTER_PACKAGE = '@agentclientprotocol/claude-agent-acp@^0.95.0';
const OPENCODE_FALLBACK_PACKAGE = 'opencode-ai';
const SAFE_ARG_RE = /^[A-Za-z0-9_@%+=:,./^~-]+$/u;

export interface TargetResolutionOptions {
  readonly cwd?: string;
  readonly homeDir?: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly targetsFilePath?: string;
  readonly bridgeScriptPath?: string;
}

export function expandHome(inputPath: string, homeDir: string = os.homedir()): string {
  if (inputPath === '~') return homeDir;
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return path.join(homeDir, inputPath.slice(2));
  }
  return inputPath;
}

export function defaultTargetsFilePath(homeDir: string = os.homedir()): string {
  return path.join(homeDir, '.config', 'openchamber-acpx', 'targets.json');
}

export function defaultAcpxStateDir(homeDir: string = os.homedir()): string {
  return path.join(homeDir, '.acpx');
}

export function defaultAcpxSessionsDir(homeDir: string = os.homedir()): string {
  return path.join(defaultAcpxStateDir(homeDir), 'sessions');
}

export function defaultCookieJarDir(homeDir: string = os.homedir()): string {
  return path.join(defaultAcpxStateDir(homeDir), 'cookies');
}

export function cookieJarPathForTarget(targetId: string, url: string, homeDir: string = os.homedir()): string {
  const hash = createHash('sha256').update(`${targetId}:${url}`).digest('hex').slice(0, 16);
  const safeId = targetId.replace(/[^A-Za-z0-9_.-]/g, '_');
  return path.join(defaultCookieJarDir(homeDir), `${safeId}-${hash}.json`);
}

function defaultSearchDirs(homeDir: string): string[] {
  return [
    path.join(homeDir, '.local', 'bin'),
    path.join(homeDir, '.local', 'share', 'mise', 'shims'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
  ];
}

function getEnvCaseInsensitive(env: NodeJS.ProcessEnv, name: string): string | undefined {
  if (name in env) return env[name];
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(env)) {
    if (key.toLowerCase() === target) return value;
  }
  return undefined;
}

function executableExtensions(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string[] {
  if (platform !== 'win32') return [];
  const raw = getEnvCaseInsensitive(env, 'PATHEXT') ?? '.COM;.EXE;.BAT;.CMD';
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const ext = trimmed.startsWith('.') ? trimmed : `.${trimmed}`;
    const key = ext.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ext);
  }
  return out;
}

function resolveExecutableCandidate(basePath: string, exts: readonly string[]): string | undefined {
  if (isExecutableFile(basePath)) return basePath;
  const lower = basePath.toLowerCase();
  for (const ext of exts) {
    if (lower.endsWith(ext.toLowerCase())) continue;
    const candidate = `${basePath}${ext}`;
    if (isExecutableFile(candidate)) return candidate;
  }
  return undefined;
}

export function findExecutable(
  command: string,
  env: NodeJS.ProcessEnv = process.env,
  homeDir: string = os.homedir(),
  platform: NodeJS.Platform = process.platform,
): string | undefined {
  if (!command) return undefined;
  const exts = executableExtensions(env, platform);
  if (command.includes('/') || command.includes('\\') || path.isAbsolute(command)) {
    return resolveExecutableCandidate(expandHome(command, homeDir), exts);
  }

  const rawPath = getEnvCaseInsensitive(env, 'PATH') ?? '';
  const delimiter = platform === 'win32' ? ';' : path.delimiter;
  const pathDirs = rawPath
    .split(delimiter)
    .map((dir) => dir.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  for (const dir of [...pathDirs, ...defaultSearchDirs(homeDir)]) {
    if (seen.has(dir)) continue;
    seen.add(dir);
    const found = resolveExecutableCandidate(path.join(dir, command), exts);
    if (found) return found;
  }
  return undefined;
}

function isExecutableFile(filePath: string): boolean {
  try {
    const st = statSync(filePath);
    if (!st.isFile()) return false;
    accessSync(filePath, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function resolveJsRuntimeBinary(
  env: NodeJS.ProcessEnv = process.env,
  homeDir: string = os.homedir(),
): string | undefined {
  return findExecutable('node', env, homeDir) ?? findExecutable('bun', env, homeDir);
}

export function renderArgvCommand(argv: readonly string[]): string {
  return argv.map((arg) => (SAFE_ARG_RE.test(arg) ? arg : JSON.stringify(arg))).join(' ');
}

export function splitCommandLine(command: string): string[] {
  const parts: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let escapeNext = false;

  for (const ch of command.trim()) {
    if (escapeNext) {
      current += ch;
      escapeNext = false;
      continue;
    }
    if (ch === '\\' && quote !== "'") {
      escapeNext = true;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/u.test(ch)) {
      if (current.length > 0) {
        parts.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }
  if (escapeNext) current += '\\';
  if (current.length > 0) parts.push(current);
  return parts;
}

function readJsonObject(filePath: string): Record<string, unknown> | null {
  if (!existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function normalizeTargetsFile(raw: Record<string, unknown> | null): Map<string, TargetConfigEntry> {
  const out = new Map<string, TargetConfigEntry>();
  if (!raw) return out;
  const parsed = raw as TargetsFile;
  if (!parsed.targets) return out;

  if (Array.isArray(parsed.targets)) {
    for (const entry of parsed.targets) {
      if (entry && typeof entry === 'object' && typeof entry.id === 'string' && entry.id.trim()) {
        out.set(entry.id.trim(), entry);
      }
    }
    return out;
  }

  for (const [id, entry] of Object.entries(parsed.targets)) {
    if (entry && typeof entry === 'object' && id.trim()) {
      out.set(id.trim(), { ...entry, id: id.trim() });
    }
  }
  return out;
}

function readAcpxAgents(filePath: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const raw = readJsonObject(filePath);
  if (!raw) return out;
  const agents = raw.agents;
  if (!agents || typeof agents !== 'object' || Array.isArray(agents)) return out;

  for (const [id, spec] of Object.entries(agents as Record<string, unknown>)) {
    const trimmedId = id.trim();
    if (!trimmedId || !spec || typeof spec !== 'object' || Array.isArray(spec)) continue;
    const record = spec as Record<string, unknown>;
    if (Array.isArray(record.argv) && record.argv.every((item) => typeof item === 'string' && item.length > 0)) {
      out.set(trimmedId, [...(record.argv as string[])]);
      continue;
    }
    if (typeof record.command === 'string' && record.command.trim()) {
      const args = Array.isArray(record.args)
        ? record.args.filter((item): item is string => typeof item === 'string')
        : [];
      const parsed = splitCommandLine(record.command);
      if (parsed.length > 0) out.set(trimmedId, [...parsed, ...args]);
    }
  }
  return out;
}

function inferTransport(entry: TargetConfigEntry): TargetTransport {
  if (entry.transport === 'stdio' || entry.transport === 'ws' || entry.transport === 'http') {
    return entry.transport;
  }
  if (typeof entry.url === 'string') {
    const lower = entry.url.trim().toLowerCase();
    if (lower.startsWith('ws://') || lower.startsWith('wss://')) return 'ws';
    if (lower.startsWith('http://') || lower.startsWith('https://')) return 'http';
  }
  return 'stdio';
}

function checkTargetAuth(
  entry: TargetConfigEntry,
  env: NodeJS.ProcessEnv,
  homeDir: string,
): string | undefined {
  if (entry.authEnv) {
    const val = env[entry.authEnv];
    if (!val || val.trim().length === 0) {
      return `Missing env var ${entry.authEnv}`;
    }
  }
  if (entry.tokenFile) {
    const resolved = expandHome(entry.tokenFile, homeDir);
    if (!existsSync(resolved)) {
      return `Missing token file ${entry.tokenFile}`;
    }
    try {
      const content = readFileSync(resolved, 'utf8').trim();
      if (!content) return `Empty token file ${entry.tokenFile}`;
    } catch {
      return `Unreadable token file ${entry.tokenFile}`;
    }
  }
  return undefined;
}

function buildBuiltinTargets(env: NodeJS.ProcessEnv, homeDir: string): ResolvedTarget[] {
  const claudeBin = findExecutable('claude-agent-acp', env, homeDir);
  const npxBin = findExecutable('npx', env, homeDir);
  const claudeCli = findExecutable('claude', env, homeDir);
  const claudeArgv = claudeBin
    ? [claudeBin]
    : [npxBin ?? 'npx', '-y', `--package=${CLAUDE_ADAPTER_PACKAGE}`, '--', 'claude-agent-acp'];
  const claudeAvailable = Boolean(claudeBin || (npxBin && claudeCli));
  const claudeUnavailableReason = claudeAvailable
    ? undefined
    : !claudeCli
      ? 'claude CLI not found on PATH'
      : 'npx or claude-agent-acp not found on PATH';

  const geminiBin = findExecutable('gemini', env, homeDir);
  const agyBin = findExecutable('agy', env, homeDir);
  const agyParBin = findExecutable('agy_acp_server.par', env, homeDir);
  const agyArgv = agyBin
    ? [agyBin, 'acp']
    : agyParBin
      ? [agyParBin, ...(process.platform === 'linux' ? ['--uid='] : [])]
      : ['agy', 'acp'];
  const agyAvailable = Boolean(agyBin || agyParBin);

  const opencodeBin = findExecutable('opencode', env, homeDir);
  const opencodeArgv = opencodeBin
    ? [opencodeBin, 'acp']
    : [npxBin ?? 'npx', '-y', `--package=${OPENCODE_FALLBACK_PACKAGE}`, '--', 'opencode', 'acp'];
  const opencodeAvailable = Boolean(opencodeBin || npxBin);

  return [
    {
      id: 'claude',
      name: 'Claude Code (ACP)',
      description: 'Local Claude Code ACP harness via claude-agent-acp',
      transport: 'stdio',
      isRemote: false,
      argv: claudeArgv,
      commandString: renderArgvCommand(claudeArgv),
      source: 'builtin',
      available: claudeAvailable,
      unavailableReason: claudeUnavailableReason,
      fs: true,
      terminal: true,
    },
    {
      id: 'gemini',
      name: 'Gemini CLI (ACP)',
      description: 'Local Gemini CLI in native --acp mode',
      transport: 'stdio',
      isRemote: false,
      argv: [geminiBin ?? 'gemini', '--acp'],
      commandString: renderArgvCommand([geminiBin ?? 'gemini', '--acp']),
      source: 'builtin',
      available: Boolean(geminiBin),
      unavailableReason: geminiBin ? undefined : 'gemini CLI not found on PATH',
      fs: true,
      terminal: true,
    },
    {
      id: 'agy',
      name: 'Antigravity (ACP)',
      description: 'Local Antigravity CLI in native ACP mode',
      transport: 'stdio',
      isRemote: false,
      argv: agyArgv,
      commandString: renderArgvCommand(agyArgv),
      source: 'builtin',
      available: agyAvailable,
      unavailableReason: agyAvailable ? undefined : 'agy CLI not found on PATH',
      fs: true,
      terminal: true,
    },
    {
      id: 'opencode',
      name: 'OpenCode (ACP)',
      description: 'Local OpenCode instance running as an ACP server',
      transport: 'stdio',
      isRemote: false,
      argv: opencodeArgv,
      commandString: renderArgvCommand(opencodeArgv),
      source: 'builtin',
      available: opencodeAvailable,
      unavailableReason: opencodeAvailable ? undefined : 'opencode / npx not found on PATH',
      fs: true,
      terminal: true,
    },
  ];
}

export function resolveTargets(options: TargetResolutionOptions = {}): ResolvedTarget[] {
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? os.homedir();
  const cwd = options.cwd ? path.resolve(options.cwd) : process.cwd();
  const targetsFile = options.targetsFilePath ?? defaultTargetsFilePath(homeDir);
  const bridgeScriptPath = options.bridgeScriptPath;
  const runtimeBin = resolveJsRuntimeBinary(env, homeDir);

  const byId = new Map<string, ResolvedTarget>();
  for (const target of buildBuiltinTargets(env, homeDir)) {
    byId.set(target.id, target);
  }

  // Merge ~/.acpx/config.json and <cwd>/.acpxrc.json custom stdio agents first.
  const acpxConfigFiles = [
    path.join(defaultAcpxStateDir(homeDir), 'config.json'),
    path.join(cwd, '.acpxrc.json'),
  ];
  for (const file of acpxConfigFiles) {
    for (const [id, argv] of readAcpxAgents(file)) {
      const exe = argv[0];
      const resolvedExe = exe ? findExecutable(exe, env, homeDir) : undefined;
      const finalArgv = resolvedExe ? [resolvedExe, ...argv.slice(1)] : argv;
      const commandString = renderArgvCommand(finalArgv);
      const isSsh = path.basename(finalArgv[0] ?? '') === 'ssh';
      byId.set(id, {
        id,
        name: `${id} (acpx config)`,
        description: `Custom ACP target from ${path.basename(file)}`,
        transport: 'stdio',
        isRemote: isSsh,
        argv: finalArgv,
        commandString,
        source: 'acpx-config',
        available: Boolean(resolvedExe),
        unavailableReason: resolvedExe ? undefined : `Command not found: ${exe ?? id}`,
        fs: !isSsh,
        terminal: !isSsh,
      });
    }
  }

  // Merge ~/.config/openchamber-acpx/targets.json (supports stdio, ws, http).
  const configuredTargets = normalizeTargetsFile(readJsonObject(targetsFile));
  for (const [id, entry] of configuredTargets) {
    if (entry.disabled) {
      byId.delete(id);
      continue;
    }
    const transport = inferTransport(entry);
    if (transport === 'ws' || transport === 'http') {
      const url = typeof entry.url === 'string' ? entry.url.trim() : '';
      const validUrl =
        (transport === 'ws' && (url.startsWith('ws://') || url.startsWith('wss://'))) ||
        (transport === 'http' && (url.startsWith('http://') || url.startsWith('https://')));
      const jarPath = cookieJarPathForTarget(id, url, homeDir);
      const args: string[] = [];
      if (bridgeScriptPath) args.push(bridgeScriptPath);
      args.push('--transport', transport, '--url', url, '--target', id, '--cookie-jar', jarPath);
      if (targetsFile !== defaultTargetsFilePath(homeDir)) {
        args.push('--targets-file', targetsFile);
      }
      const argv = runtimeBin ? [runtimeBin, ...args] : ['node', ...args];
      const authIssue = checkTargetAuth(entry, env, homeDir);
      const unavailableReason = !validUrl
        ? `Invalid ${transport} URL in targets.json`
        : !bridgeScriptPath
          ? 'ACP bridge bundle path is unavailable'
          : !runtimeBin
            ? 'Neither node nor bun found on PATH for ACP bridge'
            : undefined;
      byId.set(id, {
        id,
        name: entry.name ?? `${id} (${transport.toUpperCase()})`,
        description: entry.description ?? `Remote ${transport.toUpperCase()} ACP target (${url})`,
        transport,
        isRemote: true,
        argv,
        commandString: renderArgvCommand(argv),
        url,
        source: 'targets-json',
        available: Boolean(validUrl && bridgeScriptPath && runtimeBin),
        unavailableReason,
        authIssue,
        // Never allow remote targets to invoke local fs/* or terminal/* callbacks.
        fs: false,
        terminal: false,
        defaultCwd: entry.cwd,
        defaultModel: entry.model,
        defaultAgentMode: entry.agentMode,
      });
      continue;
    }

    const rawCmd = entry.command;
    const rawArgv = Array.isArray(rawCmd)
      ? rawCmd.filter((part): part is string => typeof part === 'string' && part.length > 0)
      : typeof rawCmd === 'string'
        ? splitCommandLine(rawCmd)
        : [];
    const exe = rawArgv[0];
    const resolvedExe = exe ? findExecutable(exe, env, homeDir) : undefined;
    const finalArgv = resolvedExe ? [resolvedExe, ...rawArgv.slice(1)] : rawArgv;
    const isSsh = finalArgv.length > 0 && path.basename(finalArgv[0] ?? '') === 'ssh';
    byId.set(id, {
      id,
      name: entry.name ?? id,
      description: entry.description ?? `Custom stdio ACP target (${finalArgv[0] ?? id})`,
      transport: 'stdio',
      isRemote: isSsh,
      argv: finalArgv,
      commandString: renderArgvCommand(finalArgv),
      source: 'targets-json',
      available: Boolean(finalArgv.length > 0 && resolvedExe),
      unavailableReason:
        finalArgv.length === 0
          ? 'Missing command in targets.json'
          : resolvedExe
            ? undefined
            : `Command not found: ${exe ?? id}`,
      fs: isSsh ? false : (entry.fs ?? true),
      terminal: isSsh ? false : (entry.terminal ?? true),
      defaultCwd: entry.cwd,
      defaultModel: entry.model,
      defaultAgentMode: entry.agentMode,
    });
  }

  return [...byId.values()];
}

export function buildAgentRegistry(targets: readonly ResolvedTarget[]): AcpAgentRegistry {
  const overrides: Record<string, string[]> = {};
  for (const target of targets) {
    if (target.argv.length > 0) {
      overrides[target.id] = [...target.argv];
    }
  }
  return createAgentRegistry({ overrides });
}

export function readTargetEntry(
  targetId: string,
  targetsFilePath: string = defaultTargetsFilePath(),
): TargetConfigEntry | undefined {
  const map = normalizeTargetsFile(readJsonObject(targetsFilePath));
  return map.get(targetId);
}
