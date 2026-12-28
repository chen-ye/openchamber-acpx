---
name: openchamber-acpx
description: Delegate tasks to external ACP coding harnesses (claude, gemini, agy, opencode, or remote WebSocket/Streamable HTTP ACP servers) using acp_delegate and manage or inspect sessions with acp_session. Use when asked to run a task in another coding harness, cross-check via another agent, or connect to a remote ACP endpoint.
---

# OpenChamber ACPX

Use `acp_delegate` and `acp_session` to run tasks against external Agent Client Protocol (ACP) harnesses without spawning raw PTY shells.

## Choosing `acp_delegate` vs. built-in `subagent`

- **Built-in `subagent`**: Best for OpenCode-native exploration, reviews, and multi-lane repo work using your configured OpenCode models, skills, and permissions.
- **`acp_delegate`**: Use when you explicitly want another agent harness (`claude`, `gemini`, `agy`, `opencode`, or a configured remote `ws://` / `http://` ACP target) with its own tools and session state.

## Session patterns

1. **Fresh isolated oneshot (default when `sessionKey` is omitted):**
   - Each call gets a unique `oneshot-<id>` key, runs in the background by default, wakes the parent session with `<acp-result ...>`, and closes its runtime handle on completion.
2. **Persistent multi-turn sessions (pass `sessionKey`):**
   - Pass a descriptive `sessionKey` (e.g. `"auth-review"` or `"spec-check"`) to default `mode` to `"persistent"` and isolate parallel workstreams in the same repo.
   - Follow-up `acp_delegate` calls with the same `(agent, sessionKey, cwd)` automatically reuse/resume the same ACP conversation.
3. **Background vs. foreground (`background: true`, default):**
   - `acp_delegate` waits for the remote prompt handshake (`promptStarted`) so connection/auth errors fail immediately, then returns `{ status: "running", requestId }`.
   - When the turn completes, OpenCode wakes automatically with an `<acp-result ...>` notification—do **not** poll in a loop.
   - Pass `background: false` only when you explicitly want to block until completion.
   - Only call `acp_session({ action: "events", agent, sessionKey, cursor })` to tail live mid-turn streaming deltas (`text_delta`, `thought_delta`, `tool_call`), `acp_session({ action: "messages", agent, sessionKey })` to read durable persisted conversation history (`role`, `limit`, `last`, `includeTools`, `includeThinking`), or `acp_session({ action: "cancel", agent, sessionKey })` to stop a turn.

## OpenCode / OpenChamber verb equivalents

| ACP tool / action | OpenCode equivalent | Notes |
| --- | --- | --- |
| `acp_delegate` | `subagent` / `session.send` | Starts a fresh background oneshot by default; pass `sessionKey` to resume a persistent session |
| `acp_session` `list` | `session.list` | Lists managed live sessions and configured target availability |
| `acp_session` `status` | `session.status` | Returns `running` / `waiting` (with `waitingOn`) / `idle` / `error` / `closed`, model, mode, effort, token usage |
| `acp_session` `messages` | `session.messages` | Reads durable persisted history from `~/.acpx/sessions/` (`role`, `limit`, `last`, `includeTools`, `includeThinking`) |
| `acp_session` `cancel` | `session.interrupt` | Cancels the active turn (keeps ACP-native `session/cancel` name) |
| `acp_session` `close` | *(closest: `session.archive`)* | Terminates the harness session (`session/close` + optional `discardRemote`), distinct from archiving a UI thread |
| `acp_session` `events` | *(none)* | ACP-specific live cursor tail of coalesced `text_delta`, `thought_delta`, and `tool_call` transitions |
| `acp_session` `set_mode` | *(none)* | ACP-native `session/set_mode` (e.g. `auto`, `accept-edits`, `plan`) |
| `acp_session` `set_model` | *(none)* | ACP-native `session/set_model` |

## Remote WebSocket & Streamable HTTP targets

Remote targets are configured in `~/.config/openchamber-acpx/targets.json` (and bridged with `fs: false, terminal: false` so remote harnesses do not invoke local workspace file/terminal callbacks):

```json
{
  "targets": {
    "remote-claude": {
      "transport": "ws",
      "url": "wss://agents.example.com/claude/acp",
      "authEnv": "REMOTE_ACP_TOKEN",
      "description": "Remote Claude Code ACP server"
    },
    "staging-agent": {
      "transport": "http",
      "url": "https://agents.example.com/staging/acp",
      "tokenFile": "~/.config/openchamber-acpx/tokens/staging.token"
    }
  }
}
```
