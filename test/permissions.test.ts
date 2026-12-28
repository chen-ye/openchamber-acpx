import { describe, expect, test } from 'bun:test';
import path from 'node:path';
import type { AcpPermissionRequest } from 'acpx/runtime';
import { buildPermissionClaims } from '../src/plugin/permissions.ts';

function makeReq(overrides: {
  readonly kind?: AcpPermissionRequest['inferredKind'];
  readonly title?: string;
  readonly name?: string;
  readonly rawInput?: unknown;
  readonly locations?: Array<{ path: string; line?: number | null }>;
}): AcpPermissionRequest {
  return {
    sessionId: 'acp-ses-1',
    inferredKind: overrides.kind,
    raw: {
      sessionId: 'acp-ses-1',
      toolCall: {
        toolCallId: 'tc-1',
        title: overrides.title ?? 'Tool call',
        ...(overrides.name ? { name: overrides.name } : {}),
        kind: overrides.kind,
        rawInput: overrides.rawInput,
        locations: overrides.locations,
      },
      options: [{ optionId: 'allow-1', kind: 'allow_once', name: 'Allow once' }],
    },
  };
}

describe('buildPermissionClaims', () => {
  const cwd = path.resolve('/repo/app');
  const homeDir = path.resolve('/home/dev');

  test('maps local read/search inside cwd to native read with exact resolved paths', () => {
    const claims = buildPermissionClaims({
      request: makeReq({ kind: 'read', title: 'Read .env', locations: [{ path: '.env' }] }),
      targetId: 'agy',
      isRemote: false,
      cwd,
      sessionKey: 's1',
      homeDir,
    });
    expect(claims.length).toBe(1);
    expect(claims[0]?.action).toBe('read');
    expect(claims[0]?.resources).toEqual([path.resolve(cwd, '.env')]);
    expect(claims[0]?.metadata.source).toBe('openchamber-acpx');
    expect(claims[0]?.metadata.targetId).toBe('agy');
  });

  test('emits external_directory gate before read/edit when any path is outside cwd', () => {
    const externalFile = path.resolve('/etc/hosts');
    const claims = buildPermissionClaims({
      request: makeReq({ kind: 'edit', title: 'Edit hosts', rawInput: { TargetFile: externalFile } }),
      targetId: 'agy',
      isRemote: false,
      cwd,
      sessionKey: 's1',
      homeDir,
    });
    expect(claims.map((c) => c.action)).toEqual(['external_directory', 'edit']);
    expect(claims[0]?.resources).toEqual([`${path.dirname(externalFile).replace(/\\/g, '/')}/*`]);
    expect(claims[1]?.resources).toEqual([externalFile]);
  });

  test('maps local move/delete with source and destination paths to external_directory + edit', () => {
    const src = path.resolve(cwd, 'a.ts');
    const dst = path.resolve('/other/b.ts');
    const claims = buildPermissionClaims({
      request: makeReq({ kind: 'move', title: 'Move file', rawInput: { old_path: src, new_path: dst } }),
      targetId: 'agy',
      isRemote: false,
      cwd,
      sessionKey: 's1',
      homeDir,
    });
    expect(claims.map((c) => c.action)).toEqual(['external_directory', 'edit']);
    expect(claims[1]?.resources).toEqual([src, dst]);
  });

  test('maps local execute to native shell for both CommandLine (agy) and command keys', () => {
    const agyClaims = buildPermissionClaims({
      request: makeReq({ kind: 'execute', title: 'Run git status', rawInput: { CommandLine: 'git status' } }),
      targetId: 'agy',
      isRemote: false,
      cwd,
      sessionKey: 's1',
      homeDir,
    });
    expect(agyClaims[0]?.action).toBe('shell');
    expect(agyClaims[0]?.resources).toEqual(['git status']);
    expect(agyClaims[0]?.save).toEqual(['git status *', 'git *', '*']);

    const stdClaims = buildPermissionClaims({
      request: makeReq({ kind: 'execute', rawInput: { command: 'rm -rf dist' } }),
      targetId: 'claude',
      isRemote: false,
      cwd,
      sessionKey: 's1',
      homeDir,
    });
    expect(stdClaims[0]?.action).toBe('shell');
    expect(stdClaims[0]?.resources).toEqual(['rm -rf dist']);
  });

  test('maps local fetch with URL to native webfetch', () => {
    const claims = buildPermissionClaims({
      request: makeReq({ kind: 'fetch', rawInput: { url: 'https://example.com/docs' } }),
      targetId: 'agy',
      isRemote: false,
      cwd,
      sessionKey: 's1',
      homeDir,
    });
    expect(claims[0]?.action).toBe('webfetch');
    expect(claims[0]?.resources).toEqual(['https://example.com/docs']);
    expect(claims[0]?.save).toEqual(['https://example.com/*', '*']);
  });

  test('fails closed to acp_<kind> when input path/command/url is missing or unparseable', () => {
    expect(
      buildPermissionClaims({
        request: makeReq({ kind: 'read', title: 'Read secret file (1-50)' }),
        targetId: 'agy',
        isRemote: false,
        cwd,
        sessionKey: 's1',
        homeDir,
      })[0]?.action,
    ).toBe('acp_read');

    expect(
      buildPermissionClaims({
        request: makeReq({ kind: 'execute', title: 'Run mystery script' }),
        targetId: 'agy',
        isRemote: false,
        cwd,
        sessionKey: 's1',
        homeDir,
      })[0]?.action,
    ).toBe('acp_execute');

    expect(
      buildPermissionClaims({
        request: makeReq({ kind: 'fetch', rawInput: { url: 'not-a-url' } }),
        targetId: 'agy',
        isRemote: false,
        cwd,
        sessionKey: 's1',
        homeDir,
      })[0]?.action,
    ).toBe('acp_fetch');
  });

  test('keeps remote targets isolated on granular acp_<kind> actions', () => {
    const claims = buildPermissionClaims({
      request: makeReq({ kind: 'execute', rawInput: { command: 'git status' } }),
      targetId: 'remote-ws',
      isRemote: true,
      cwd,
      sessionKey: 's1',
      homeDir,
    });
    expect(claims.length).toBe(1);
    expect(claims[0]?.action).toBe('acp_execute');
    expect(claims[0]?.resources).toEqual(['remote-ws:Tool call']);
  });

  test('keeps non-IO ACP kinds on distinct granular actions instead of lumping them together', () => {
    for (const kind of ['think', 'switch_mode', 'other'] as const) {
      const claims = buildPermissionClaims({
        request: makeReq({ kind, name: `custom_${kind}`, title: `Do ${kind}` }),
        targetId: 'agy',
        isRemote: false,
        cwd,
        sessionKey: 's1',
        homeDir,
      });
      expect(claims[0]?.action).toBe(`acp_${kind}`);
      expect(claims[0]?.metadata.toolName).toBe(`custom_${kind}`);
    }
  });
});
