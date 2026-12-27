import { afterEach, describe, expect, test } from 'bun:test';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findExecutable, resolveTargets } from '../src/shared/targets.ts';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'acp-targets-test-'));
  tempDirs.push(dir);
  return dir;
}

function makeFakeExe(dir: string, name: string): string {
  const binPath = path.join(dir, name);
  writeFileSync(binPath, '#!/bin/sh\nexit 0\n', 'utf8');
  chmodSync(binPath, 0o755);
  return binPath;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('resolveTargets', () => {
  test('discovers local stdio harnesses and merges WS/HTTP targets with remote safety defaults', () => {
    const root = makeTempDir();
    const home = path.join(root, 'home');
    const bin = path.join(root, 'bin');
    const cwd = path.join(root, 'repo');
    mkdirSync(home, { recursive: true });
    mkdirSync(bin, { recursive: true });
    mkdirSync(cwd, { recursive: true });

    makeFakeExe(bin, 'node');
    makeFakeExe(bin, 'claude');
    makeFakeExe(bin, 'npx');
    makeFakeExe(bin, 'gemini');
    makeFakeExe(bin, 'agy');
    makeFakeExe(bin, 'opencode');

    const tokenFile = path.join(home, 'staging.token');
    writeFileSync(tokenFile, 'secret-staging-token\n', 'utf8');

    const targetsFile = path.join(home, '.config', 'openchamber-acpx', 'targets.json');
    mkdirSync(path.dirname(targetsFile), { recursive: true });
    writeFileSync(
      targetsFile,
      JSON.stringify({
        targets: {
          'remote-ws': {
            name: 'Remote WS',
            url: 'wss://agents.example.com/acp',
            authEnv: 'REMOTE_WS_TOKEN',
            fs: true,
            terminal: true,
          },
          'remote-http': {
            transport: 'http',
            url: 'https://agents.example.com/http/acp',
            tokenFile: '~/staging.token',
          },
          'missing-auth-ws': {
            url: 'wss://agents.example.com/missing',
            authEnv: 'NOT_SET_ENV',
          },
          opencode: {
            disabled: true,
          },
        },
      }),
      'utf8',
    );

    writeFileSync(
      path.join(cwd, '.acpxrc.json'),
      JSON.stringify({
        agents: {
          'ssh-box': { command: 'ssh -T devbox codex-acp' },
        },
      }),
      'utf8',
    );

    const targets = resolveTargets({
      cwd,
      homeDir: home,
      env: { PATH: bin, REMOTE_WS_TOKEN: 'tok-123' },
      targetsFilePath: targetsFile,
      bridgeScriptPath: '/opt/acp/bridge.js',
    });

    const byId = new Map(targets.map((t) => [t.id, t]));
    expect(byId.has('opencode')).toBe(false);
    expect(byId.get('claude')?.available).toBe(true);
    expect(byId.get('gemini')?.argv).toEqual([path.join(bin, 'gemini'), '--acp']);
    expect(byId.get('agy')?.argv).toEqual([
      path.join(bin, 'agy'),
      'acp',
    ]);

    const remoteWs = byId.get('remote-ws');
    expect(remoteWs?.transport).toBe('ws');
    expect(remoteWs?.isRemote).toBe(true);
    // Remote targets must never enable local fs or terminal callbacks, even if configured true.
    expect(remoteWs?.fs).toBe(false);
    expect(remoteWs?.terminal).toBe(false);
    expect(remoteWs?.authIssue).toBeUndefined();
    expect(remoteWs?.argv).toContain('/opt/acp/bridge.js');
    expect(remoteWs?.commandString).not.toContain('tok-123');

    const remoteHttp = byId.get('remote-http');
    expect(remoteHttp?.transport).toBe('http');
    expect(remoteHttp?.authIssue).toBeUndefined();

    const missingAuth = byId.get('missing-auth-ws');
    expect(missingAuth?.authIssue).toContain('NOT_SET_ENV');

    const sshBox = byId.get('ssh-box');
    expect(sshBox?.isRemote).toBe(true);
    expect(sshBox?.fs).toBe(false);
    expect(sshBox?.terminal).toBe(false);
  });

  test('resolves Windows PATHEXT extensions and case-insensitive Path env var', () => {
    const root = makeTempDir();
    const home = path.join(root, 'home');
    const bin = path.join(root, 'bin');
    mkdirSync(home, { recursive: true });
    mkdirSync(bin, { recursive: true });

    const agyExe = makeFakeExe(bin, 'agy.exe');
    const claudeCmd = makeFakeExe(bin, 'claude.CMD');

    const env: NodeJS.ProcessEnv = {
      Path: bin,
      Pathext: '.COM;.exe;.BAT;.CMD',
    };

    expect(findExecutable('agy', env, home, 'win32')).toBe(agyExe);
    expect(findExecutable('claude', env, home, 'win32')).toBe(claudeCmd);
    expect(findExecutable(path.join(bin, 'agy'), env, home, 'win32')).toBe(agyExe);
    expect(findExecutable('agy', env, home, 'darwin')).toBeUndefined();
  });
});
