# OpenChamber ACPX

Outbound [Agent Client Protocol (ACP)](https://agentclientprotocol.com) client extension for **OpenChamber** (`>=2.8.2`) and **OpenCode V2**, built on [`acpx`](https://github.com/openclaw/acpx).

Wraps `acpx`'s in-process `AcpxRuntime` inside an OpenCode plugin (`plugin/index.js`) with a bundled WebSocket + Streamable HTTP/2 bridge (`dist/bridge/main.js`) and a stateless OpenChamber Work Status service (`dist/service/main.js`).

## Features

- **In-chat delegation (`acp_delegate` & `acp_session`):** Delegate turns to external ACP harnesses (`claude`, `gemini`, `agy`, `opencode`, or custom remote `ws://` / `http://` endpoints) with clean tool cards, cooperative cancellation, native OpenCode permission prompts (`ctx.permission.assert`), interactive elicitation forms (`ctx.session.form`), and automatic background wake-ups (`ctx.session.synthetic`).
- **Work Status monitoring (`statusSection`):** Shows active and saved ACP sessions across workspaces with inline **Cancel** and **Close** controls (no iframe panel or `keepRunning` daemon required).
- **Local `stdio` + Remote WS/HTTP transports:** Local harnesses run over `stdio`; remote `ws://`, `wss://`, `http://`, and `https://` ACP endpoints connect through a bundled `acp-stdio-bridge` built on `@agentclientprotocol/sdk` (`ws-client` and `http-client`), persisting affinity cookies (`AcpCookieStore`) and disabling local `fs/*` and `terminal/*` callbacks for off-box agents.
- **Single-owner architecture:** `plugin/index.js` owns `AcpxRuntime` inside OpenCode's server (surviving Work Status collapse and supporting headless `opencode run`), while `dist/service/main.js` stays a stateless aggregator reading live plugin loopback sockets and `~/.acpx/sessions/*.json`.

## Install in OpenChamber

Install from GitHub (`https://github.com/chen-ye/openchamber-acpx`) or add a local checkout in **Settings → Extensions**:

- Repository URL: `https://github.com/chen-ye/openchamber-acpx`
- One-click desktop link: `[Install OpenChamber ACPX](openchamber://extensions/install?url=https%3A%2F%2Fgithub.com%2Fchen-ye%2Fopenchamber-acpx)`
- Required approvals shown at install time:
  - `opencodePlugin`: runs `acp_delegate` / `acp_session` inside OpenCode
  - `skills`: loads the `openchamber-acpx` usage skill
  - `service` + `exec` binaries (`claude`, `gemini`, `agy`, `opencode`, `npx`, `node`, `bun`)

## Configuring Remote WS / Streamable HTTP Targets

Create `~/.config/openchamber-acpx/targets.json`:

```json
{
  "targets": {
    "remote-claude": {
      "name": "Remote Claude (WS)",
      "transport": "ws",
      "url": "wss://agents.example.com/claude/acp",
      "authEnv": "REMOTE_ACP_TOKEN",
      "description": "Remote Claude Code ACP server over WebSocket"
    },
    "staging-http": {
      "name": "Staging Agent (HTTP/2)",
      "transport": "http",
      "url": "https://agents.example.com/staging/acp",
      "tokenFile": "~/.config/openchamber-acpx/tokens/staging.token"
    }
  }
}
```

Custom `stdio` entries in `~/.acpx/config.json` and `<project>/.acpxrc.json` are also discovered automatically.

### Security defaults for remote targets

- Remote `ws` and `http` targets (and `ssh` targets from `.acpxrc.json`) always force `fs: false` and `terminal: false` so an off-box harness cannot invoke local OpenCode filesystem or terminal callbacks.
- Credentials are read inside the bridge process from `authEnv` or `tokenFile` (never placed in process CLI arguments).
- Affinity cookies are persisted per target with `0600` permissions under `~/.acpx/cookies/`.

## Development & Verification

```sh
bun install
bun run verify
```

`bun run verify` runs `tsc --noEmit`, `bun test`, `scripts/build.ts` (`openchamber-guest-bundle --node`), and `bunx openchamber-guest-check`. Commit rebuilt `dist/` and `plugin/index.js` / `plugin/bridge.js` changes alongside source edits (do not commit `node_modules/`).
