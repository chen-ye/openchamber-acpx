# Remote WS/HTTP Targets Bridged as Local `stdio` Subprocesses

We connect remote `ws://`/`wss://` and `http://`/`https://` ACP targets through a bundled `bridge.js` subprocess that translates remote streams to NDJSON over `stdio`, reads credentials internally from env vars or token files, and persists affinity cookies under `~/.acpx/cookies/`. Remote targets (and `ssh` targets) always run with `fs: false` and `terminal: false`.

## Considered Options

- **Implementing WS/HTTP client transports directly inside `AcpHarnessManager`:** Rejected to avoid duplicating `acpx`'s session store, turn queueing, permission, and elicitation pipeline.

## Consequences

- Each remote session incurs one extra local JS runtime subprocess.
- Capability isolation is enforced per target `(fs, terminal)` pair in `AcpHarnessManager` so local `stdio` targets can also opt out of `fs` or `terminal` access.
