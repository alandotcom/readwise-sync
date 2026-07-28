# readwise-sync

Sync Readwise Reader documents into local markdown files with highlights inlined as blockquotes.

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
bun src/main.ts status                 # show sync database stats
bun src/main.ts reset                  # clear last_sync so next run is full
bun src/main.ts reset --hard           # delete .sync.sqlite entirely
```

Output location:

Everything is written to `~/Readwise`, defined once as `OUTPUT_DIR` in `src/config.ts`.
There is no `--dir` flag, no positional path argument, and no `READWISE_DIR` env var.
This is deliberate — the previous four-way fallback let a stray argument silently
redirect output, which is how stray `Article/` and `Rss/` directories ended up nested
inside the sync output. `rejectStrayArgs` in `src/cli.ts` now fails on leftover
positional arguments instead of treating them as a path.

Sync state lives in `~/Readwise/.sync.sqlite` (`SYNC_DB_PATH`).

## Environment and data sources

- Bun auto-loads `.env`. Do not add `dotenv`.
- `READWISE_API_KEY` is required for API syncs.
- If the macOS Readwise Reader app is installed, sync auto-detects `~/Library/Application Support/io.readwise.read` and reads `reader.sqlite` directly.
- Local mode is preferred when available because it is instant and avoids API calls.
- In local mode, if a document is missing `html_content` and `READWISE_API_KEY` is set, sync backfills that document from the API.

## Critical invariants

1. Keep command imports in `src/main.ts` dynamic. Do not convert them to static imports.
2. Incremental sync behavior depends on the `meta.last_sync` value in `.sync.sqlite`. `--full` and `reset` intentionally bypass or clear it.
3. Local mode only reads documents whose Reader `category` is `article` (see `src/local.ts`). Tweets, RSS items, emails, videos, PDFs, and epubs are deliberately skipped.
4. Filenames are derived from the current title plus the first 8 chars of the Readwise document id. Renames are expected when titles change.
5. Highlight merging and markdown rendering should remain deterministic. Snapshot changes are significant and should be reviewed, not hand-waved.
6. A file's mtime is its `**Saved:**` date. Both come from `savedCalendarDate()` in `src/file-dates.ts` — render and stamp from that one string, never from the raw `saved_at` instant, or the two drift a day apart in western timezones.
7. Reader clips some pages mid-table, so HTML can open on a bare `<tr>` while containing intact tables further down. `wrapOrphanTableFragments` in `src/html.ts` compares tag positions rather than testing for the presence of a `<table>`; @mdream/js throws on `alignments.length` if an orphan reaches it.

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

- `src/commands/sync.ts`: select source, fetch docs, merge highlights, write markdown
- `src/sync-db.ts`: local sync state DB for tracked docs, highlights, and metadata
- `src/readwise-url.ts`: canonical Readwise URL normalization

Markdown generation:

- `src/html.ts`: HTML-to-markdown conversion and cleanup
- `src/highlights.ts`: splice highlights into markdown as blockquotes
- `src/markdown.ts`: final markdown assembly
- `src/slugify.ts`: filename-safe slugs

Status and reset:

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

### Style

- Prefer small pure functions in parsing and transformation code.
- Preserve the current separation between CLI parsing, I/O, and formatting/rendering.
- Avoid mixing API fetch logic into markdown-rendering modules or vice versa.

## Agent workflow

When making changes:

1. Read the directly affected command/module first, then its tests.
2. Add or update focused tests when changing parsing, markdown rendering, highlight placement, URL normalization, or sync DB behavior.
3. Prefer the smallest change that preserves existing CLI behavior and snapshot output unless the task explicitly changes output.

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
