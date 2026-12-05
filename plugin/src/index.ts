import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SessionFormDomain } from '../../src/plugin/elicitation.ts';
import {
  AcpHarnessManager,
  type AcpDelegateInput,
  type AcpSessionActionInput,
  type OpenCodePluginBridgeContext,
  type OpenCodeToolCallContext,
} from '../../src/plugin/manager.ts';

interface PluginToolEditor {
  add(tool: {
    readonly name: string;
    readonly description: string;
    readonly options?: { readonly codemode: boolean };
    readonly input: Record<string, unknown>;
    readonly execute: (input: Record<string, unknown>, context: OpenCodeToolCallContext) => Promise<unknown>;
  }): void;
}

export interface RawOpenCodePluginContext {
  readonly location: { readonly directory: string };
  readonly permission: OpenCodePluginBridgeContext['permission'];
  readonly session: {
    readonly synthetic: OpenCodePluginBridgeContext['session']['synthetic'];
    readonly form?: SessionFormDomain;
    readonly hook: (
      name: string,
      callback: (event: {
        readonly tools?: Record<string, { description: string }>;
        readonly background?: Array<{ readonly title: string; readonly description: string }>;
      }) => Promise<void> | void,
    ) => Promise<void> | void;
  };
  readonly tool: {
    readonly transform: (fn: (editor: PluginToolEditor) => void) => Promise<void>;
  };
}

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
            synthetic: ctx.session.synthetic,
            form: ctx.session.form,
          },
        });

      await manager.startControlServer();

      await ctx.tool.transform((tools) => {
        tools.add({
          name: 'acp_delegate',
          description:
            'Delegate a task to an external ACP agent harness (local stdio like claude, gemini, agy, opencode, or remote ws/http endpoints configured in ~/.config/openchamber-acpx/targets.json). Persistent sessions preserve context across turns; use background=true for long independent tasks.',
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
              sessionKey: {
                type: 'string',
                description: 'Logical session name within the workspace (defaults to "default").',
              },
              mode: {
                type: 'string',
                enum: ['persistent', 'oneshot'],
                description: 'Use "persistent" (default) to retain context across calls, or "oneshot" for stateless runs.',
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
                description: 'Optional reasoning effort config value (e.g. "low", "medium", "high").',
              },
              agentMode: {
                type: 'string',
                description: 'Optional ACP session mode (e.g. "auto", "plan", "accept-edits").',
              },
              background: {
                type: 'boolean',
                description: 'Return once the prompt starts and wake this session via synthetic notification when done.',
              },
              timeoutSec: {
                type: 'number',
                description: 'Turn timeout in seconds (defaults to 1800).',
              },
            },
          },
          execute: async (rawInput, toolContext) => {
            const input = rawInput as unknown as AcpDelegateInput;
            return manager.delegate(input, toolContext);
          },
        });

        tools.add({
          name: 'acp_session',
          description:
            'Inspect, tail events from, control, cancel, or close ACP harness sessions managed by this plugin.',
          options: { codemode: false },
          input: {
            type: 'object',
            additionalProperties: false,
            required: ['action'],
            properties: {
              action: {
                type: 'string',
                enum: ['list', 'status', 'events', 'cancel', 'set_mode', 'set_model', 'close'],
                description: 'Session control or inspection action.',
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
            },
          },
          execute: async (rawInput) => {
            const input = rawInput as unknown as AcpSessionActionInput;
            return manager.sessionAction(input);
          },
        });
      });

      const injectTargetsContext = async (event: {
        readonly tools?: Record<string, { description: string }>;
      }) => {
        const delegateTool = event.tools?.acp_delegate;
        if (!delegateTool) return;
        delegateTool.description = `${delegateTool.description}${manager.buildDelegateToolContextSuffix()}`;
      };

      await ctx.session.hook('context', injectTargetsContext);
      await ctx.session.hook('compaction', injectTargetsContext);
      await ctx.session.hook('generate', injectTargetsContext);
      try {
        await ctx.session.hook('experimental.idle', async (event) => {
          if (!Array.isArray(event.background)) return;
          for (const item of manager.activeBackgroundDescriptions()) {
            event.background.push(item);
          }
        });
      } catch {
        // Older OpenCode builds may not expose experimental.idle hook.
      }

      return async () => {
        await manager.shutdown();
      };
    },
  };
}

export default createAcpHarnessesPlugin();
