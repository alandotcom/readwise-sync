import {
  SyncCommandSchema,
  StatusCommandSchema,
  ResetCommandSchema,
  HelpCommandSchema,
  VersionCommandSchema,
} from "./schemas.ts";
import { OUTPUT_DIR, OUTPUT_DIR_DISPLAY, SYNC_DB_PATH } from "./config.ts";
import type { CliConfig } from "./types.ts";

const COMMANDS = ["sync", "status", "reset"] as const;
type CommandName = (typeof COMMANDS)[number];

function isCommand(s: string): s is CommandName {
  return (COMMANDS as readonly string[]).includes(s);
}

function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

function getFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx === -1 ? undefined : args[idx + 1];
}

/** Flags that consume the argument after them, so it isn't a stray positional. */
const VALUE_FLAGS = new Set(["--limit", "--reader-db"]);

/**
 * No command takes a positional argument any more — the output directory is
 * fixed. Anything left over is a stale `--dir`-style path or a typo, and
 * silently ignoring it is how files end up somewhere unexpected.
 */
function rejectStrayArgs(args: string[]): void {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg.startsWith("-")) {
      if (VALUE_FLAGS.has(arg)) i++;
      continue;
    }
    throw new Error(
      `Unexpected argument: ${arg}\nArticles are always written to ${OUTPUT_DIR_DISPLAY}.\nRun 'readwise-sync --help' for usage.`,
    );
  }
}

/**
 * Options every command carries. The output directory is a fixed constant, so
 * there is nothing to resolve — commands read it from here rather than
 * importing config directly, which keeps them testable.
 */
function globalOptions(env: Record<string, string | undefined>) {
  return {
    token: env.READWISE_API_KEY ?? "",
    outputDir: OUTPUT_DIR,
    dbPath: SYNC_DB_PATH,
  };
}

function parseSyncCommand(args: string[], env: Record<string, string | undefined>) {
  const readerDb = getFlagValue(args, "--reader-db");
  const limitStr = getFlagValue(args, "--limit");
  return SyncCommandSchema.parse({
    command: "sync",
    ...globalOptions(env),
    dryRun: hasFlag(args, "--dry-run"),
    limit: limitStr ? parseInt(limitStr, 10) : Infinity,
    full: hasFlag(args, "--full"),
    local: hasFlag(args, "--local") || !!readerDb,
    readerDbDir: readerDb,
  });
}

export function parseCliArgs(argv: string[], env: Record<string, string | undefined>): CliConfig {
  const args = argv.slice(2);

  if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
    return HelpCommandSchema.parse({ command: "help", subcommand: args.find(isCommand) });
  }

  if (hasFlag(args, "--version") || hasFlag(args, "-v")) {
    return VersionCommandSchema.parse({ command: "version" });
  }

  // A bare invocation syncs. Anything else must name a real command, so a typo
  // fails loudly instead of being silently treated as a sync.
  const first = args[0];
  if (first !== undefined && !first.startsWith("-") && !isCommand(first)) {
    throw new Error(`Unknown command: ${first}\nRun 'readwise-sync --help' for usage.`);
  }

  const command: CommandName = first !== undefined && isCommand(first) ? first : "sync";
  const cmdArgs = first !== undefined && isCommand(first) ? args.slice(1) : args;
  rejectStrayArgs(cmdArgs);

  switch (command) {
    case "sync":
      return parseSyncCommand(cmdArgs, env);
    case "status":
      return StatusCommandSchema.parse({ command: "status", ...globalOptions(env) });
    case "reset":
      return ResetCommandSchema.parse({
        command: "reset",
        ...globalOptions(env),
        hard: hasFlag(cmdArgs, "--hard"),
      });
  }
}
