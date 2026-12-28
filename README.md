# OpenChamber ACPX

Outbound [Agent Client Protocol (ACP)](https://agentclientprotocol.com) client extension for **OpenChamber** (`>=2.9.0`) and **OpenCode V2**, built on [`acpx`](https://github.com/openclaw/acpx).

Wraps `acpx`'s in-process `AcpxRuntime` inside an OpenCode plugin (`plugin/index.js`) with a bundled WebSocket + Streamable HTTP/2 bridge (`plugin/bridge.js` / `dist/bridge/main.js`), an OpenChamber host service (`dist/service/main.js`), and a mobile-enabled transcript viewer sidepanel (`panel/index.html` / `panel/panel.js`).

## Features

- **In-chat delegation (`acp_delegate` & `acp_session`):** Delegate turns to external ACP harnesses (`claude`, `gemini`, `agy`, `opencode`, or custom remote `ws://` / `http://` endpoints) with background oneshot defaults, persistent `sessionKey` reuse, native OpenCode permission prompts (`ctx.permission.assert`), interactive elicitation forms (`ctx.session.form`), durable transcript reads (`messages`), live delta cursor tailing (`events`), and enriched `<acp-result>` wake notifications (`ctx.session.synthetic`).
- **Work Status monitoring (`statusSection`):** Shows active and saved ACP sessions across workspaces with `waiting`/`running`/`idle`/`error` indicators and inline **Cancel** / **Close** controls (no `keepRunning` daemon required).
- **Transcript & Live Events sidepanel (`panel/index.html`):** React + AI Elements-style viewer (desktop and mobile) with sticky-bottom scroll pinning, keyed collapsible tool/thinking trace cards, token/model/mode badges, project/closed/oneshot filters, and **Transcript** vs. **Live events** tabs.
- **Local `stdio` + Remote WS/HTTP transports:** Local harnesses run over `stdio`; remote `ws://`, `wss://`, `http://`, and `https://` ACP endpoints connect through the bundled bridge using `@agentclientprotocol/sdk`, persisting affinity cookies (`AcpCookieStore`) and forcing `fs: false` and `terminal: false` for off-box (`ws`, `http`, `ssh`) targets.
- **Single-owner architecture:** `plugin/index.js` owns `AcpxRuntime` inside OpenCode's server (surviving Work Status/panel collapse and supporting headless `opencode run`), while `dist/service/main.js` aggregates live plugin loopback sockets and `~/.acpx/sessions/*.json` (holding only ephemeral `actionTargets` IDs for Work Status button callbacks).

## Domain Docs

- [GLOSSARY.md](./GLOSSARY.md) — Canonical vocabulary (`ACP Delegation` bounded context).
- [docs/adr/](./docs/adr/) — Architectural decisions (single-owner runtime, stdio bridge isolation, file session store reuse).

## Install in OpenChamber

Install from GitHub (`https://github.com/chen-ye/openchamber-acpx`) or add a local checkout in **Settings → Extensions**:

- Repository URL: `https://github.com/chen-ye/openchamber-acpx`
- One-click desktop link: `[Install OpenChamber ACPX](openchamber://extensions/install?url=https%3A%2F%2Fgithub.com%2Fchen-ye%2Fopenchamber-acpx)`
- Required approvals shown at install time:
  - `opencodePlugin`: runs `acp_delegate` / `acp_session` inside OpenCode
  - `skills`: loads the `openchamber-acpx` usage skill
  - `service` + `exec` binaries (`claude`, `gemini`, `agy`, `opencode`, `npx`, `node`, `bun`)

## Configuring Targets

Create `~/.config/openchamber-acpx/targets.json`:

```json
{
  "targets": {
    "agy": {
      "name": "Antigravity (ACP)",
      "transport": "stdio",
      "command": ["agy", "acp"],
      "model": "gemini-pro-orchestrator-neon",
      "agentMode": "auto"
    },
    "remote-claude": {
      "name": "Remote Claude (WS)",
      "transport": "ws",
      "url": "wss://agents.example.com/claude/acp",
      "authEnv": "REMOTE_ACP_TOKEN",
      "description": "Remote Claude Code ACP server over WebSocket"
    },
    "staging-http": {
      "transport": "http",
      "url": "https://agents.example.com/staging/acp",
      "tokenFile": "~/.config/openchamber-acpx/tokens/staging.token"
    }
  }
}
```

Custom `stdio` entries in `~/.acpx/config.json` and `<project>/.acpxrc.json` are also discovered automatically.

### Security defaults for remote targets

- Remote `ws`, `http`, and `ssh` targets always force `fs: false` and `terminal: false` so an off-box harness cannot invoke local OpenCode filesystem or terminal callbacks. Local `stdio` targets can also explicitly set `"fs": false` or `"terminal": false` in `targets.json`.
- Credentials are read inside the bridge process from `authEnv` or `tokenFile` (never placed in process CLI arguments).
- Affinity cookies are persisted per target under `~/.acpx/cookies/` (`0600` on POSIX).

## Development & Verification

```sh
bun install
bun run verify
```

`bun run verify` runs `tsc --noEmit` (root + `panel/tsconfig.json`), `scripts/build.ts` (`openchamber-guest-bundle`), `bun test`, and `bunx openchamber-guest-check`. Commit rebuilt `dist/`, `panel/panel.js`, and `plugin/index.js` / `plugin/bridge.js` changes alongside source edits (do not commit `node_modules/`).
