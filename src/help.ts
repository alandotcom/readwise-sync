const MAIN_HELP = `
readwise-sync — Sync Readwise Reader articles to markdown

Usage: readwise-sync [command] [options]

Commands:
  sync       Fetch articles and write markdown (default)
  status     Show sync state and statistics
  index      Reindex markdown files into qmd
  qmd        QMD operations (embed, status)
  reset      Clear sync state to force full re-sync

Options:
  -h, --help       Show help
  -v, --version    Show version
  -d, --dir DIR    Output directory (default: $READWISE_DIR or ./articles)

Run 'readwise-sync <command> --help' for command-specific help.
`.trim();

const COMMAND_HELP: Record<string, string> = {
  sync: `
readwise-sync sync [options] [DIR]

Fetch new articles from Readwise Reader and write markdown files.
This is the default command when none is specified.

Options:
  --dry-run          Preview changes without writing files
  --limit N          Fetch at most N articles
  --full             Ignore last sync timestamp, re-fetch everything
  --no-index         Skip qmd indexing after sync
  --local            Read from local Readwise Reader app (instant, no API)
  --reader-db DIR    Path to Reader app data dir (auto-detected on macOS)
  -d, --dir DIR      Output directory

Examples:
  readwise-sync                            # incremental sync via API
  readwise-sync sync --local               # sync from local Reader app
  readwise-sync sync --dry-run --limit 5   # preview 5 articles
  readwise-sync sync --full                # full re-fetch
  readwise-sync sync ~/notes/readwise      # custom output dir
`.trim(),

  status: `
readwise-sync status [DIR]

Show sync state: last sync time, document count, highlight count.
Reads from the local database only — no API calls.

Options:
  -d, --dir DIR    Output directory

Example:
  readwise-sync status
`.trim(),

  index: `
readwise-sync index [DIR]

Reindex existing markdown files into qmd for search.
No API calls — works on files already on disk.

Options:
  -d, --dir DIR    Output directory

Example:
  readwise-sync index
`.trim(),

  qmd: `
readwise-sync qmd <subcommand> [options]

Standalone QMD operations.

Subcommands:
  embed      Generate vector embeddings for indexed documents
  status     Show QMD index status

Options (embed):
  --force    Re-embed all documents, not just new ones

Examples:
  readwise-sync qmd embed             # embed documents that need it
  readwise-sync qmd embed --force     # re-embed all documents
  readwise-sync qmd status            # show index status
`.trim(),

  reset: `
readwise-sync reset [DIR]

Clear sync state to force a full re-sync on next run.

Options:
  --hard           Delete the entire .sync.sqlite database
  -d, --dir DIR    Output directory

Examples:
  readwise-sync reset         # clear last sync timestamp
  readwise-sync reset --hard  # delete all sync state
`.trim(),
};

export function formatHelp(subcommand?: string): string {
  if (subcommand && subcommand in COMMAND_HELP) {
    return COMMAND_HELP[subcommand]!;
  }
  return MAIN_HELP;
}
