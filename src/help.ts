import { OUTPUT_DIR_DISPLAY } from "./config.ts";

const MAIN_HELP = `
readwise-sync — Sync Readwise Reader articles to markdown

Usage: readwise-sync [command] [options]

Commands:
  sync       Fetch articles and write markdown (default)
  status     Show sync state and statistics
  reset      Clear sync state to force full re-sync

Options:
  -h, --help       Show help
  -v, --version    Show version

Articles are always written to ${OUTPUT_DIR_DISPLAY}

Run 'readwise-sync <command> --help' for command-specific help.
`.trim();

const COMMAND_HELP: Record<string, string> = {
  sync: `
readwise-sync sync [options]

Fetch new articles from Readwise Reader and write markdown files.
This is the default command when none is specified.

Options:
  --dry-run          Preview changes without writing files
  --limit N          Fetch at most N articles
  --full             Ignore last sync timestamp, re-fetch everything
  --local            Read from local Readwise Reader app (instant, no API)
  --reader-db DIR    Path to Reader app data dir (auto-detected on macOS)

Examples:
  readwise-sync                            # incremental sync
  readwise-sync sync --local               # sync from local Reader app
  readwise-sync sync --dry-run --limit 5   # preview 5 articles
  readwise-sync sync --full                # full re-fetch
`.trim(),

  status: `
readwise-sync status

Show sync state: last sync time, document count, highlight count.
Reads from the local database only — no API calls.

Example:
  readwise-sync status
`.trim(),

  reset: `
readwise-sync reset

Clear sync state to force a full re-sync on next run.

Options:
  --hard    Delete the entire .sync.sqlite database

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
