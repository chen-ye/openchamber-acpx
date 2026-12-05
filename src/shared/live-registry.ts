import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { LivePluginRegistration, PluginStatusPayload } from './types.ts';

export function defaultLiveRegistryDir(homeDir: string = os.homedir()): string {
  return path.join(homeDir, '.acpx', 'openchamber-live');
}

export function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    return code === 'EPERM';
  }
}

export function registrationFilePath(instanceId: string, dir: string = defaultLiveRegistryDir()): string {
  const safe = instanceId.replace(/[^A-Za-z0-9_.-]/g, '_');
  return path.join(dir, `${safe}.json`);
}

export function writeLiveRegistration(
  registration: LivePluginRegistration,
  dir: string = defaultLiveRegistryDir(),
): string {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const filePath = registrationFilePath(registration.instanceId, dir);
  writeFileSync(filePath, `${JSON.stringify(registration)}\n`, { mode: 0o600 });
  try {
    chmodSync(filePath, 0o600);
  } catch {
    // Best-effort permission hardening on platforms that restrict chmod.
  }
  return filePath;
}

export function removeLiveRegistration(instanceId: string, dir: string = defaultLiveRegistryDir()): void {
  const filePath = registrationFilePath(instanceId, dir);
  try {
    if (existsSync(filePath)) unlinkSync(filePath);
  } catch {
    // Ignore cleanup races during shutdown.
  }
}

function isValidRegistration(raw: unknown): raw is LivePluginRegistration {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const candidate = raw as Partial<LivePluginRegistration>;
  return (
    typeof candidate.instanceId === 'string' &&
    candidate.instanceId.length > 0 &&
    typeof candidate.pid === 'number' &&
    Number.isInteger(candidate.pid) &&
    candidate.pid > 0 &&
    typeof candidate.cwd === 'string' &&
    candidate.cwd.length > 0 &&
    typeof candidate.port === 'number' &&
    candidate.port > 0 &&
    candidate.port <= 65535 &&
    typeof candidate.token === 'string' &&
    candidate.token.length > 0 &&
    typeof candidate.startedAt === 'number'
  );
}

export function listLiveRegistrations(dir: string = defaultLiveRegistryDir()): LivePluginRegistration[] {
  if (!existsSync(dir)) return [];
  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }

  const active: LivePluginRegistration[] = [];
  for (const name of entries) {
    if (!name.endsWith('.json')) continue;
    const filePath = path.join(dir, name);
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
      if (!isValidRegistration(parsed) || !isProcessAlive(parsed.pid)) {
        try {
          unlinkSync(filePath);
        } catch {
          // Ignore stale cleanup error.
        }
        continue;
      }
      active.push(parsed);
    } catch {
      try {
        unlinkSync(filePath);
      } catch {
        // Ignore corrupt file removal failure.
      }
    }
  }
  return active;
}

export async function fetchPluginStatus(
  registration: LivePluginRegistration,
  timeoutMs: number = 1200,
): Promise<PluginStatusPayload | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`http://127.0.0.1:${registration.port}/status`, {
      headers: { authorization: `Bearer ${registration.token}` },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as PluginStatusPayload;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAllLivePluginStatuses(
  dir: string = defaultLiveRegistryDir(),
  timeoutMs: number = 1200,
): Promise<Array<{ readonly registration: LivePluginRegistration; readonly status: PluginStatusPayload }>> {
  const regs = listLiveRegistrations(dir);
  const settled = await Promise.all(
    regs.map(async (registration) => {
      const status = await fetchPluginStatus(registration, timeoutMs);
      return status ? { registration, status } : null;
    }),
  );
  return settled.filter(
    (entry): entry is { readonly registration: LivePluginRegistration; readonly status: PluginStatusPayload } =>
      entry !== null,
  );
}

export async function sendPluginSessionAction(
  registration: LivePluginRegistration,
  action: 'cancel' | 'close',
  body: { readonly agent: string; readonly sessionKey: string; readonly cwd: string },
  timeoutMs: number = 5000,
): Promise<{ readonly ok: boolean; readonly error?: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`http://127.0.0.1:${registration.port}/${action}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${registration.token}`,
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || payload.ok === false) {
      return { ok: false, error: payload.error ?? `Plugin returned HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}
