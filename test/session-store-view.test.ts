import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  listSavedAcpxSessions,
  markSavedAcpxSessionClosed,
  readSavedAcpxSessionMessages,
  readSavedAcpxSessionOptions,
} from '../src/shared/session-store-view.ts';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'acp-store-view-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('session-store-view (acpx.session.v1 snake_case)', () => {
  test('parses persistent & oneshot records, options, messages, token usage, and closes by acpx_record_id', () => {
    const sessionsDir = makeTempDir();
    mkdirSync(sessionsDir, { recursive: true });

    const persistentId = 'rec:persistent:1';
    const oneshotId = 'oneshot-abc:oneshot:xyz';

    writeFileSync(
      path.join(sessionsDir, `${encodeURIComponent(persistentId)}.json`),
      JSON.stringify({
        schema: 'acpx.session.v1',
        acpx_record_id: persistentId,
        acp_session_id: 'acp-ses-100',
        agent_command: 'agy acp',
        cwd: '/repo/app',
        name: 'arch-review',
        title: 'Architecture Review',
        created_at: '2026-12-27T10:00:00.000Z',
        last_used_at: '2026-12-27T10:05:00.000Z',
        updated_at: '2026-12-27T10:05:00.000Z',
        last_request_id: 'req-1',
        closed: false,
        cumulative_token_usage: {
          input_tokens: 1000,
          output_tokens: 250,
          thought_tokens: 50,
          total_tokens: 1300,
        },
        acpx: {
          current_model_id: 'gemini-pro-orchestrator-neon',
          config_options: [
            { id: 'model', category: 'model', currentValue: 'gemini-pro-orchestrator-neon' },
            { id: 'thought_level', category: 'thought_level', currentValue: 'high' },
            { id: 'mode', category: 'mode', currentValue: 'auto' },
          ],
        },
        messages: [
          { User: { id: 'u1', content: [{ Text: 'Inspect auth.ts' }] } },
          {
            Agent: {
              id: 'a1',
              content: [
                { Thinking: { text: 'Need to read auth.ts first.' } },
                { ToolUse: { id: 't1', name: 'Read', raw_input: '{"path":"src/auth.ts"}' } },
                { Text: 'Auth checks look solid.' },
              ],
            },
          },
          { User: { id: 'u2', content: [{ Text: 'Any edge cases?' }] } },
          { Agent: { id: 'a2', content: [{ Text: 'Check empty bearer tokens.' }] } },
        ],
      }),
      'utf8',
    );

    writeFileSync(
      path.join(sessionsDir, `${encodeURIComponent(oneshotId)}.json`),
      JSON.stringify({
        schema: 'acpx.session.v1',
        acpx_record_id: oneshotId,
        acp_session_id: 'acp-ses-200',
        agent_command: 'agy acp',
        cwd: '/repo/app',
        name: 'oneshot-abc',
        created_at: '2026-12-27T11:00:00.000Z',
        updated_at: '2026-12-27T11:01:00.000Z',
        closed: true,
        closed_at: '2026-12-27T11:01:00.000Z',
        messages: [{ Agent: { content: [{ Text: 'OK' }] } }],
      }),
      'utf8',
    );

    // Default excludes closed and oneshot sessions.
    const defaultList = listSavedAcpxSessions({ sessionsDir });
    expect(defaultList.length).toBe(1);
    expect(defaultList[0]?.acpxRecordId).toBe(persistentId);
    expect(defaultList[0]?.acpSessionId).toBe('acp-ses-100');
    expect(defaultList[0]?.title).toBe('Architecture Review');
    expect(defaultList[0]?.currentModelId).toBe('gemini-pro-orchestrator-neon');
    expect(defaultList[0]?.currentAgentMode).toBe('auto');
    expect(defaultList[0]?.currentThoughtLevel).toBe('high');
    expect(defaultList[0]?.tokenUsage?.totalTokens).toBe(1300);
    expect(defaultList[0]?.lastText).toBe('Check empty bearer tokens.');

    const withAll = listSavedAcpxSessions({ sessionsDir, includeClosed: true, includeOneshot: true });
    expect(withAll.length).toBe(2);
    expect(withAll.some((s) => s.isOneshot && s.state === 'closed')).toBe(true);

    const opts = readSavedAcpxSessionOptions(persistentId, { sessionsDir });
    expect(opts?.currentAgentMode).toBe('auto');
    expect(opts?.currentThoughtLevel).toBe('high');
    expect(opts?.tokenUsage?.inputTokens).toBe(1000);

    const msgsDefault = readSavedAcpxSessionMessages(persistentId, { sessionsDir });
    expect(msgsDefault?.totalMessages).toBe(4);
    expect(msgsDefault?.messages[1]?.parts.map((p) => p.kind)).toEqual(['tool_use', 'text']);
    expect(msgsDefault?.messages[1]?.parts[0]).toEqual({
      kind: 'tool_use',
      id: 't1',
      name: 'Read',
      input: { path: 'src/auth.ts' },
    });

    const msgsThinking = readSavedAcpxSessionMessages(persistentId, {
      sessionsDir,
      role: 'assistant',
      includeThinking: true,
      includeTools: false,
    });
    expect(msgsThinking?.messages.length).toBe(2);
    expect(msgsThinking?.messages[0]?.parts.map((p) => p.kind)).toEqual(['thinking', 'text']);

    const msgLast = readSavedAcpxSessionMessages(persistentId, { sessionsDir, last: true });
    expect(msgLast?.messages.length).toBe(1);
    expect(msgLast?.messages[0]?.id).toBe('a2');

    expect(markSavedAcpxSessionClosed(persistentId, { sessionsDir })).toBe(true);
    const updatedRaw = JSON.parse(
      readFileSync(path.join(sessionsDir, `${encodeURIComponent(persistentId)}.json`), 'utf8'),
    ) as { closed?: boolean; closed_at?: string };
    expect(updatedRaw.closed).toBe(true);
    expect(typeof updatedRaw.closed_at).toBe('string');
  });
});
