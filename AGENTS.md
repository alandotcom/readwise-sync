# readwise-sync

Sync Readwise Reader documents into local markdown files with highlights inlined as blockquotes, then index those markdown files into qmd for search.

This file is for coding agents working in this repo. Favor concrete behavior over generic TypeScript/Bun habits.

## Fast start

Install dependencies:

```sh
bun install
```

Primary commands:

```sh
bun run start                          # incremental sync
bun src/main.ts --dry-run --limit 10   # preview without writing
bun src/main.ts --full                 # ignore last_sync and refetch everything
bun src/main.ts --no-index             # sync without reindexing qmd
bun src/main.ts status                 # show sync database stats
bun src/main.ts index                  # reindex existing markdown files into qmd
bun src/main.ts reset                  # clear last_sync so next run is full
bun src/main.ts reset --hard           # delete .sync.sqlite entirely
bun src/main.ts qmd status             # show qmd index health
bun src/main.ts qmd embed              # embed docs that still need vectors
bun src/main.ts qmd embed --force      # re-embed everything
```

Output directory resolution:

- `--dir <path>` if provided
- otherwise first positional path argument
- otherwise `READWISE_DIR`
- otherwise `./articles`

Sync state lives in `<outputDir>/.sync.sqlite`.
QMD uses `~/.cache/qmd/index.sqlite`.

## Environment and data sources

- Bun auto-loads `.env`. Do not add `dotenv`.
- `READWISE_API_KEY` is required for API syncs.
- If the macOS Readwise Reader app is installed, sync auto-detects `~/Library/Application Support/io.readwise.read` and reads `reader.sqlite` directly.
- Local mode is preferred when available because it is instant and avoids API calls.
- In local mode, if a document is missing `html_content` and `READWISE_API_KEY` is set, sync backfills that document from the API.
- The initial bulk embedding helper at `scripts/initial-load/embed.py` uses Python via `uv` and may require `HF_TOKEN` for the gated model.

## Critical invariants

1. `src/main.ts` must call `Database.setCustomSQLite()` before any command module that could load qmd or SQLite extension code.
2. Keep command imports in `src/main.ts` dynamic. Do not convert them to static imports.
3. On macOS, qmd vector search depends on Homebrew SQLite at `/opt/homebrew/opt/sqlite/lib/libsqlite3.dylib`. Do not break that bootstrap path casually.
4. Incremental sync behavior depends on the `meta.last_sync` value in `.sync.sqlite`. `--full` and `reset` intentionally bypass or clear it.
5. Filenames are derived from the current title plus the first 8 chars of the Readwise document id. Renames are expected when titles change.
6. Highlight merging and markdown rendering should remain deterministic. Snapshot changes are significant and should be reviewed, not hand-waved.

## Architecture map

Entry points and CLI:

- `src/main.ts`: bootstrap SQLite override, parse CLI, dispatch commands
- `src/cli.ts`: pure CLI parsing and output-dir resolution
- `src/help.ts`: help text
- `src/schemas.ts`: Zod validation for parsed CLI config

Data fetching:

- `src/local.ts`: read documents and highlights from the local Reader SQLite DB
- `src/api.ts`: Readwise API client for documents and highlights

Sync pipeline:

- `src/commands/sync.ts`: select source, fetch docs, merge highlights, write markdown, trigger qmd indexing
- `src/sync-db.ts`: local sync state DB for tracked docs, highlights, and metadata
- `src/readwise-url.ts`: canonical Readwise URL normalization

Markdown generation:

- `src/html.ts`: HTML-to-markdown conversion and cleanup
- `src/highlights.ts`: splice highlights into markdown as blockquotes
- `src/markdown.ts`: final markdown assembly
- `src/slugify.ts`: filename-safe slugs

Indexing and status:

- `src/commands/index.ts`: index markdown files into qmd
- `src/commands/qmd.ts`: embedding and qmd status
- `src/commands/status.ts`: sync DB status
- `src/commands/reset.ts`: sync DB reset behavior

Tests:

- `test/*.test.ts`: unit and integration tests
- `test/__snapshots__/`: snapshot outputs
- `test/snapshots/`: real article fixtures used by snapshot tests

## Repo conventions

### Bun and TypeScript

- Use Bun, not Node-first tooling.
- Use `bun`, `bun run`, and `bun test`.
- Use `bun:sqlite`, `Bun.file`, and `Bun.write` where appropriate.
- Do not introduce `better-sqlite3`, `dotenv`, or npm/pnpm/yarn-specific workflow unless there is a strong repo-specific reason.

### Python

- Use `uv`, never `pip`.
- Python dependencies are tracked in `pyproject.toml`.
- Run Python scripts as `uv run python ...`.

### Style

- Prefer small pure functions in parsing and transformation code.
- Preserve the current separation between CLI parsing, I/O, and formatting/rendering.
- Avoid mixing API fetch logic into markdown-rendering modules or vice versa.

## Agent workflow

When making changes:

1. Read the directly affected command/module first, then its tests.
2. Preserve the SQLite bootstrap invariant in `src/main.ts`.
3. Add or update focused tests when changing parsing, markdown rendering, highlight placement, URL normalization, or sync DB behavior.
4. Prefer the smallest change that preserves existing CLI behavior and snapshot output unless the task explicitly changes output.

Suggested test scope by area:

- CLI/help changes: `bun test test/cli.test.ts test/help.test.ts`
- HTML/markdown/highlight changes: `bun test test/html.test.ts test/markdown.test.ts test/highlights.test.ts`
- sync DB changes: `bun test test/sync-db.test.ts test/local.test.ts`
- URL changes: `bun test test/readwise-url.test.ts`

Before finishing a non-trivial change, run:

```sh
bun run fmt
bun run lint
bun run typecheck
bun run test
```

Notes:

- `bun run typecheck` uses `tsgo --noEmit`, not plain `tsc`.
- Update snapshots intentionally with `bun test --update-snapshots`.
- If qmd-related work fails on macOS, verify Homebrew SQLite is installed before changing code.
