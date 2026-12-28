# Reuse `acpx`'s File Session Store Without a Shadow Database

We read transcripts, token usage, model/mode metadata, and unowned session closures directly from `acpx`'s on-disk JSON records (`~/.acpx/sessions/*.json`, `acpx.session.v1`) with an in-memory `(mtimeMs, size)` cache, rather than maintaining a separate extension-owned SQLite or JSON database. This avoids dual-write drift with `acpx` and headless CLI runs with zero schema migrations or native dependencies.

## Considered Options

- **Extension-owned SQLite metadata index:** Faster querying and durable storage for extension-only metadata (`label`, `hostSessionId`, stable `targetId`), rejected for now because it duplicates `acpx`'s authoritative store and adds sync/native-binding complexity.

## Consequences

- Parsing is coupled to `acpx.session.v1` snake_case fields (`src/shared/session-store-view.ts`).
- `targetId` is inferred from `agent_command` for unowned saved records, and extension-only fields (`label`, `hostSessionId`) are not persisted once a **Live Attachment** ends.
