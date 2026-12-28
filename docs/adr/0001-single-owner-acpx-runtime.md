# Single-Owner `AcpxRuntime` Inside the OpenCode Plugin

We run `AcpxRuntime` inside each OpenCode plugin process (`plugin/index.js`) and expose an authenticated loopback HTTP control plane advertised via `~/.acpx/openchamber-live/*.json`, while the OpenChamber host service (`src/service/main.ts`) aggregates live plugin state and persisted `~/.acpx/sessions/*.json` records. This keeps background turns alive when Work Status or the sidepanel is closed and keeps delegation working in headless `opencode run` sessions where no OpenChamber host service exists.

## Considered Options

- **Centralizing `AcpxRuntime` in the OpenChamber host service:** Simpler single-process ownership and always-live event buffers, rejected because headless OpenCode sessions would lose ACP delegation and turns would depend on a `keepRunning` UI service.

## Consequences

- Live ownership (**Live Attachment**) is per-plugin-process and ephemeral across restarts; saved **Session Records** exist in an unowned-but-resumable state until a new **Turn** re-attaches them.
- Observation surfaces must handle both live-attached and unowned saved records clearly.
