import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MemoryAcpCookieStore, type AcpCookieStore } from '@agentclientprotocol/sdk/experimental/http-client';

export class FileAcpCookieStore implements AcpCookieStore {
  private readonly memory = new MemoryAcpCookieStore();
  private readonly filePath: string | undefined;

  constructor(filePath?: string) {
    this.filePath = filePath;
    this.loadFromDisk();
  }

  store(headers: Headers): void {
    this.memory.store(headers);
    this.saveToDisk();
  }

  apply(headers: Headers): void {
    this.memory.apply(headers);
  }

  clear(): void {
    this.memory.clear();
    this.saveToDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath || !existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(readFileSync(this.filePath, 'utf8')) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      const synthetic = new Headers();
      for (const [name, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof value === 'string' && name.trim().length > 0 && !/[\r\n;=]/.test(name)) {
          synthetic.append('Set-Cookie', `${name}=${value}`);
        }
      }
      this.memory.store(synthetic);
    } catch {
      // Corrupt or unreadable cookie jar starts fresh rather than crashing bridge startup.
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    const probe = new Headers();
    this.memory.apply(probe);
    const cookieHeader = probe.get('Cookie');
    const serialized: Record<string, string> = {};
    if (cookieHeader) {
      for (const part of cookieHeader.split(';')) {
        const eq = part.indexOf('=');
        if (eq <= 0) continue;
        const name = part.slice(0, eq).trim();
        const value = part.slice(eq + 1).trim();
        if (name) serialized[name] = value;
      }
    }
    const dir = path.dirname(this.filePath);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    writeFileSync(tmpPath, `${JSON.stringify(serialized, null, 2)}\n`, { mode: 0o600 });
    try {
      chmodSync(tmpPath, 0o600);
    } catch {
      // Ignore chmod restriction on filesystems that disallow it.
    }
    renameSync(tmpPath, this.filePath);
  }
}
