# readwise-sync

Syncs Readwise Reader articles to markdown files with highlights inlined as blockquotes, then indexes them into qmd for search.

## Running

```sh
bun run start                          # full sync (auto-detects local Reader app)
bun src/main.ts --dry-run --limit 10   # preview without writing
bun src/main.ts --full                 # full re-fetch
bun src/main.ts /path/to/output        # custom output directory
```

Env: `READWISE_API_KEY` in `.env` (Bun auto-loads it). Not required if local Reader app is installed.

### Data sources

Sync auto-detects the local Readwise Reader macOS app (`~/Library/Application Support/io.readwise.read/`). If found, reads directly from its SQLite DB — instant, no API calls. Falls back to the Readwise API if the app isn't installed.

### QMD subcommands

```sh
bun src/main.ts qmd embed              # embed documents for semantic search
bun src/main.ts qmd embed --force      # re-embed all documents
bun src/main.ts qmd status             # show index health
```

### macOS SQLite setup

`main.ts` calls `Database.setCustomSQLite()` with Homebrew's SQLite before any imports. This is required because Apple's bundled SQLite doesn't support extension loading (needed by sqlite-vec for vector search). All command imports are dynamic to ensure `setCustomSQLite` runs first.

## Project structure

```
src/
  main.ts         — entry point, setCustomSQLite + dynamic command imports
  cli.ts          — CLI arg parsing (pure function, no side effects)
  api.ts          — Readwise API client (v3 documents, v2 highlights)
  local.ts        — local Readwise Reader app SQLite client
  sync-db.ts      — SQLite state (bun:sqlite) — docs, highlights, metadata
  html.ts         — HTML-to-markdown via @mdream/js + cruft/orphan-table fixing
  highlights.ts   — inserts highlights as blockquotes into markdown
  markdown.ts     — builds final markdown (metadata + content + highlights)
  slugify.ts      — filename slugification
  types.ts        — shared TypeScript interfaces
  config.ts       — API URLs, qmd constants, paths
  schemas.ts      — Zod validation schemas
  help.ts         — CLI help text
  commands/
    sync.ts       — main sync operation
    index.ts      — reindex markdown files into qmd
    qmd.ts        — qmd embed and status subcommands
    status.ts     — show sync statistics
    reset.ts      — clear sync state
scripts/
  initial-load/
    embed.py      — MLX-based GPU embedding for bulk initial load
test/
  *.test.ts       — unit and snapshot tests
  snapshots/      — real article HTML fixtures for snapshot testing
```

## Bun conventions

Default to Bun instead of Node.js.

- `bun <file>` instead of `node`/`ts-node`
- `bun install` instead of `npm`/`yarn`/`pnpm install`
- `bun run <script>` instead of `npm run`
- `bunx <pkg>` instead of `npx`
- Bun auto-loads `.env` — don't use dotenv.
- `bun:sqlite` for SQLite — don't use `better-sqlite3`.
- `Bun.file`/`Bun.write` over `node:fs` readFile/writeFile.

## Python

- Use `uv` for Python package management, never `pip`.
- Python deps tracked in `pyproject.toml` — run with `uv run python scripts/...`.
- `ruff` for linting, `ty` for type checking.

## Scripts

- `bun run start` — run the sync
- `bun run test` — run tests
- `bun run fmt` — format with oxfmt
- `bun run fmt:check` — check formatting without writing
- `bun run lint` — lint with oxlint
- `bun run typecheck` — `tsc --noEmit`

Run fmt, lint, typecheck, and test before committing.

## Testing

Tests use `bun test` with `bun:test`.

- Unit tests for pure functions (slugify, cli parsing, highlight insertion, cruft stripping, html conversion)
- Snapshot tests using real Readwise article HTML fixtures in `test/snapshots/`
- Integration tests for sync-db using in-memory SQLite (`:memory:`)
- Update snapshots with `bun test --update-snapshots`

## Key dependencies

- `@mdream/js` — HTML-to-markdown conversion
- `@tobilu/qmd` — SDK for indexing and embedding into qmd search
- `bun:sqlite` — sync state database
- `mlx-embeddings` — MLX-native GPU embedding (Python, for bulk initial load)
- `sqlite-vec` — SQLite vector extension (Python side)
