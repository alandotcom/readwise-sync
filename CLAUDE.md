# readwise-sync

Syncs Readwise Reader articles to markdown files with highlights inlined as blockquotes, then indexes them into qmd for search.

## Running

```sh
bun run start                          # full sync
bun src/main.ts --dry-run --limit 10   # preview without writing
bun src/main.ts /path/to/output        # custom output directory
```

Env: `READWISE_API_KEY` in `.env` (Bun auto-loads it).

## Project structure

```
src/
  main.ts         — entry point, orchestrates sync
  cli.ts          — CLI arg parsing (pure function, no side effects)
  api.ts          — Readwise API client (v3 documents, v2 highlights)
  sync-db.ts      — SQLite state (bun:sqlite) — docs, highlights, metadata
  html.ts         — HTML-to-markdown via @mdream/js + cruft stripping
  highlights.ts   — inserts highlights as blockquotes into markdown
  markdown.ts     — builds final markdown (metadata + content + highlights)
  slugify.ts      — filename slugification
  types.ts        — shared TypeScript interfaces
  config.ts       — API URLs, qmd collection constants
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

- Unit tests for pure functions (slugify, cli parsing, highlight insertion, cruft stripping)
- Snapshot tests using real Readwise article HTML fixtures in `test/snapshots/`
- Integration tests for sync-db using in-memory SQLite (`:memory:`)
- Update snapshots with `bun test --update-snapshots`

## Key dependencies

- `@mdream/js` — HTML-to-markdown conversion
- `@tobilu/qmd` — SDK for indexing into qmd search
- `bun:sqlite` — sync state database
