import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from '@opencode/plugin';
import type { ToolContext } from '@opencode/plugin/promise/tool';
import {
  AcpHarnessManager,
  type AcpDelegateInput,
  type AcpSessionActionInput,
  type OpenCodePluginBridgeContext,
  type OpenCodeToolCallContext,
} from '../../src/plugin/manager.ts';

export type RawOpenCodePluginContext = {
  readonly location: Pick<Plugin.Context['location'], 'directory'>;
  readonly permission: Pick<Plugin.Context['permission'], 'assert'>;
  readonly session: {
    readonly synthetic: Plugin.Context['session']['synthetic'];
    readonly form?: Plugin.Context['session']['form'];
    readonly hook: Plugin.Context['session']['hook'];
  };
  readonly tool: Pick<Plugin.Context['tool'], 'transform'>;
};

function resolveBridgeScriptPath(): string | undefined {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, 'bridge.js'),
    path.resolve(here, '..', 'dist', 'bridge', 'main.js'),
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

export function createAcpHarnessesPlugin(deps?: {
  readonly managerFactory?: (ctx: RawOpenCodePluginContext) => AcpHarnessManager;
}) {
  return {
    id: 'openchamber-acpx',
    setup: async (ctx: RawOpenCodePluginContext) => {
      const manager =
        deps?.managerFactory?.(ctx) ??
        new AcpHarnessManager({
          directory: ctx.location.directory,
          bridgeScriptPath: resolveBridgeScriptPath(),
          permission: ctx.permission,
          session: {
            synthetic: ctx.session.synthetic as OpenCodePluginBridgeContext['session']['synthetic'],
            form: ctx.session.form as OpenCodePluginBridgeContext['session']['form'],
          },
        });

      await manager.startControlServer();

      await ctx.tool.transform((tools) => {
        tools.add({
          name: 'acp_delegate',
          description:
            'Delegate a task to an external ACP agent harness (local stdio like claude, gemini, agy, opencode, or remote ws/http endpoints configured in ~/.config/openchamber-acpx/targets.json). Similar to OpenCode subagent / session.send. Starts a fresh isolated oneshot session in the background by default and wakes this session via synthetic notification when done; pass sessionKey to reuse a persistent session across turns.',
          options: { codemode: false },
          input: {
            type: 'object',
            additionalProperties: false,
            required: ['agent', 'prompt'],
            properties: {
              agent: {
                type: 'string',
                description: 'Configured ACP target id (e.g. "claude", "gemini", "agy", "opencode", or custom target id).',
              },
              prompt: {
                type: 'string',
                description: 'Prompt instructions to send to the ACP harness.',
              },
              description: {
                type: 'string',
                description: 'Optional short 3-5 word label for the task, displayed in status and wake notifications.',
              },
              sessionKey: {
                type: 'string',
                description: 'Logical persistent session name within the workspace. Omit to run a fresh isolated oneshot session.',
              },
              mode: {
                type: 'string',
                enum: ['persistent', 'oneshot'],
                description: 'Defaults to "persistent" when sessionKey is passed, or "oneshot" when sessionKey is omitted.',
              },
              cwd: {
                type: 'string',
                description: 'Working directory scope for the ACP session (defaults to current project directory).',
              },
              model: {
                type: 'string',
                description: 'Optional model ID advertised by the target ACP harness.',
              },
              effort: {
                type: 'string',
                description: 'Optional reasoning/thinking effort value (maps to the harness config option such as "thought_level" or "reasoning_effort").',
              },
              agentMode: {
                type: 'string',
                description: 'Optional ACP session mode (e.g. "auto", "plan", "accept-edits").',
              },
              background: {
                type: 'boolean',
                description: 'Defaults to true: return once the prompt starts and wake this session via synthetic notification when done. Pass false to block until completion.',
              },
              timeoutSec: {
                type: 'number',
                description: 'Turn timeout in seconds (defaults to 1800).',
              },
            },
          },
          execute: async (rawInput: unknown, toolContext: ToolContext) => {
            const input = rawInput as AcpDelegateInput;
            return manager.delegate(input, toolContext as unknown as OpenCodeToolCallContext);
          },
        });

        tools.add({
          name: 'acp_session',
          description:
            'Inspect, read durable transcripts (messages), tail live mid-turn deltas (events), control, cancel, or close ACP harness sessions managed by this plugin.',
          options: { codemode: false },
          input: {
            type: 'object',
            additionalProperties: false,
            required: ['action'],
            properties: {
              action: {
                type: 'string',
                enum: ['list', 'status', 'events', 'messages', 'cancel', 'set_mode', 'set_model', 'close'],
                description:
                  'Session control or inspection action (OpenCode equivalents: list=session.list, status=session.status, messages=session.messages, cancel=session.interrupt; close terminates like session/close rather than session.archive; events, set_mode, set_model are ACP-specific). Use "events" for live mid-turn deltas; use "messages" for durable persisted history.',
              },
              agent: {
                type: 'string',
                description: 'Target ACP harness id (required for all actions except "list").',
              },
              sessionKey: {
                type: 'string',
                description: 'Session key within cwd (defaults to "default").',
              },
              cwd: {
                type: 'string',
                description: 'Working directory scope (defaults to current project directory).',
              },
              cursor: {
                type: 'number',
                description: 'Exclusive event cursor for action="events".',
              },
              value: {
                type: 'string',
                description: 'Mode or model ID for set_mode / set_model.',
              },
              discardRemote: {
                type: 'boolean',
                description: 'For action="close": request remote ACP session discard if supported.',
              },
              role: {
                type: 'string',
                enum: ['all', 'user', 'assistant'],
                description: 'For action="messages": filter messages by role (defaults to "all").',
              },
              limit: {
                type: 'number',
                description: 'For action="messages": maximum number of trailing messages to return (defaults to 10).',
              },
              last: {
                type: 'boolean',
                description: 'For action="messages": return only the last matching message.',
              },
              includeTools: {
                type: 'boolean',
                description: 'For action="messages": include tool_use parts (defaults to true).',
              },
              includeThinking: {
                type: 'boolean',
                description: 'For action="messages": include thinking parts (defaults to false).',
              },
            },
          },
          execute: async (rawInput: unknown) => {
            const input = rawInput as AcpSessionActionInput;
            return manager.sessionAction(input);
          },
        });
      });

      const injectTargetsContext = async (event: {
        readonly tools?: Record<string, { description: string }>;
      }) => {
        const delegateTool = event.tools?.acp_delegate;
        if (!delegateTool) return;
        delegateTool.description = manager.applyDelegateToolDescription(delegateTool.description);
      };

      await ctx.session.hook('context', injectTargetsContext);
      await ctx.session.hook('compaction', injectTargetsContext);
      await ctx.session.hook('generate', injectTargetsContext);

      return async () => {
        await manager.shutdown();
      };
    },
  };
}

const plugin: Plugin.Plugin = createAcpHarnessesPlugin();
export default plugin;
