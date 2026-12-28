export type TargetTransport = 'stdio' | 'ws' | 'http';

export interface TargetConfigEntry {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly transport?: TargetTransport;
  readonly command?: string | readonly string[];
  readonly url?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly authEnv?: string;
  readonly tokenFile?: string;
  readonly authScheme?: 'bearer' | 'raw';
  readonly cwd?: string;
  readonly model?: string;
  readonly agentMode?: string;
  readonly fs?: boolean;
  readonly terminal?: boolean;
  readonly disabled?: boolean;
}

export interface TargetsFile {
  readonly targets?: Readonly<Record<string, TargetConfigEntry>> | ReadonlyArray<TargetConfigEntry>;
}

export interface ResolvedTarget {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly transport: TargetTransport;
  readonly isRemote: boolean;
  readonly argv: readonly string[];
  readonly commandString: string;
  readonly url?: string;
  readonly source: 'builtin' | 'targets-json' | 'acpx-config';
  readonly available: boolean;
  readonly unavailableReason?: string;
  readonly authIssue?: string;
  readonly fs: boolean;
  readonly terminal: boolean;
  readonly defaultCwd?: string;
  readonly defaultModel?: string;
  readonly defaultAgentMode?: string;
}

export type SessionLifecycleState = 'running' | 'waiting' | 'idle' | 'error' | 'closed';

export interface WaitingItem {
  readonly kind: 'permission' | 'form';
  readonly id: string;
  readonly title: string;
  readonly since: number;
}

export interface SessionTokenUsage {
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly cacheCreationInputTokens?: number;
  readonly cacheReadInputTokens?: number;
  readonly thoughtTokens?: number;
  readonly totalTokens?: number;
}

export type SessionMessagePart =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'thinking'; readonly text: string }
  | {
      readonly kind: 'tool_use';
      readonly id?: string;
      readonly name: string;
      readonly input?: unknown;
    };

export interface SessionMessageItem {
  readonly role: 'user' | 'assistant';
  readonly id?: string;
  readonly parts: ReadonlyArray<SessionMessagePart>;
}

export interface SessionMessagesResult {
  readonly acpxRecordId: string;
  readonly acpSessionId?: string;
  readonly title?: string;
  readonly cwd?: string;
  readonly closed?: boolean;
  readonly currentModelId?: string;
  readonly currentAgentMode?: string;
  readonly currentThoughtLevel?: string;
  readonly tokenUsage?: SessionTokenUsage;
  readonly totalMessages: number;
  readonly messages: ReadonlyArray<SessionMessageItem>;
}

export interface LiveSessionSnapshot {
  readonly id: string;
  readonly acpxRecordId?: string;
  readonly acpSessionId?: string;
  readonly title?: string;
  readonly agent: string;
  readonly sessionKey: string;
  readonly cwd: string;
  readonly transport: TargetTransport;
  readonly state: SessionLifecycleState;
  readonly isOneshot?: boolean;
  readonly requestId?: string;
  readonly toolTitle?: string;
  readonly lastText?: string;
  readonly error?: string;
  readonly waitingOn?: ReadonlyArray<WaitingItem>;
  readonly currentModelId?: string;
  readonly currentAgentMode?: string;
  readonly currentThoughtLevel?: string;
  readonly tokenUsage?: SessionTokenUsage;
  readonly startedAt?: number;
  readonly updatedAt: number;
  readonly eventCount: number;
  readonly instanceId?: string;
}

export interface LivePluginRegistration {
  readonly instanceId: string;
  readonly pid: number;
  readonly cwd: string;
  readonly port: number;
  readonly token: string;
  readonly startedAt: number;
}

export interface BufferedTurnEvent {
  readonly cursor: number;
  readonly timestamp: number;
  readonly type: 'text_delta' | 'thought_delta' | 'tool_call' | 'status' | 'done' | 'error';
  readonly text: string;
  readonly toolCallId?: string;
  readonly status?: string;
  readonly title?: string;
}

export interface PluginStatusPayload {
  readonly instanceId: string;
  readonly cwd: string;
  readonly pid: number;
  readonly targets: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly transport: TargetTransport;
    readonly available: boolean;
    readonly unavailableReason?: string;
    readonly authIssue?: string;
  }>;
  readonly sessions: ReadonlyArray<LiveSessionSnapshot>;
}
