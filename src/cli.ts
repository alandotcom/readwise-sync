import { join } from "path";
import {
  SyncCommandSchema,
  StatusCommandSchema,
  IndexCommandSchema,
  ResetCommandSchema,
  HelpCommandSchema,
  VersionCommandSchema,
  QmdEmbedCommandSchema,
  QmdStatusCommandSchema,
} from "./schemas.ts";
import type { CliConfig } from "./types.ts";

const COMMANDS = ["sync", "status", "index", "reset", "qmd"] as const;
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

function resolveOutputDir(
  args: string[],
  env: Record<string, string | undefined>,
  scriptDir: string,
): string {
  const skip = new Set<number>();
  for (let i = 0; i < args.length; i++) {
    if (
      args[i] === "--limit" ||
      args[i] === "--dir" ||
      args[i] === "-d" ||
      args[i] === "--reader-db"
    ) {
      skip.add(i);
      skip.add(i + 1);
      i++;
    } else if (args[i]!.startsWith("--") || args[i] === "-h") {
      skip.add(i);
    }
  }
  for (let i = 0; i < args.length; i++) {
    if (!skip.has(i)) return args[i]!;
  }
  return env.READWISE_DIR || join(scriptDir, "articles");
}

function resolveGlobalOptions(
  args: string[],
  env: Record<string, string | undefined>,
  scriptDir: string,
  requireToken = true,
) {
  const token = env.READWISE_API_KEY ?? "";
  if (requireToken && !token) {
    throw new Error(
      "READWISE_API_KEY is required in .env\nGet your token at https://readwise.io/access_token",
    );
  }
  const dirFlag = getFlagValue(args, "--dir") ?? getFlagValue(args, "-d");
  const outputDir = dirFlag || resolveOutputDir(args, env, scriptDir);
  return { token, outputDir, dbPath: join(outputDir, ".sync.sqlite") };
}

function parseSyncCommand(
  args: string[],
  env: Record<string, string | undefined>,
  scriptDir: string,
) {
  const local = hasFlag(args, "--local") || !!getFlagValue(args, "--reader-db");
  const global = resolveGlobalOptions(args, env, scriptDir, false);
  const limitStr = getFlagValue(args, "--limit");
  const readerDb = getFlagValue(args, "--reader-db");
  return SyncCommandSchema.parse({
    command: "sync",
    ...global,
    dryRun: hasFlag(args, "--dry-run"),
    limit: limitStr ? parseInt(limitStr, 10) : Infinity,
    full: hasFlag(args, "--full"),
    noIndex: hasFlag(args, "--no-index"),
    local,
    readerDbDir: readerDb,
  });
}

function parseResetCommand(
  args: string[],
  env: Record<string, string | undefined>,
  scriptDir: string,
) {
  const global = resolveGlobalOptions(args, env, scriptDir, false);
  return ResetCommandSchema.parse({ command: "reset", ...global, hard: hasFlag(args, "--hard") });
}

function parseQmdCommand(args: string[]): CliConfig {
  if (args.length === 0 || hasFlag(args, "--help") || hasFlag(args, "-h")) {
    return HelpCommandSchema.parse({ command: "help", subcommand: "qmd" });
  }
  const sub = args[0]!;
  switch (sub) {
    case "embed":
      return QmdEmbedCommandSchema.parse({
        command: "qmd",
        subcommand: "embed",
        force: hasFlag(args, "--force"),
      });
    case "status":
      return QmdStatusCommandSchema.parse({
        command: "qmd",
        subcommand: "status",
      });
    default:
      return HelpCommandSchema.parse({ command: "help", subcommand: "qmd" });
  }
}

export function parseCliArgs(
  argv: string[],
  env: Record<string, string | undefined>,
  scriptDir: string,
): CliConfig {
  const args = argv.slice(2);

  if (args.length === 0 || hasFlag(args, "--help") || hasFlag(args, "-h")) {
    const sub = args.find((a) => isCommand(a));
    return HelpCommandSchema.parse({ command: "help", subcommand: sub });
  }

  if (hasFlag(args, "--version") || hasFlag(args, "-v")) {
    return VersionCommandSchema.parse({ command: "version" });
  }

  const command: CommandName = isCommand(args[0]!) ? args[0]! : "sync";
  const cmdArgs = isCommand(args[0]!) ? args.slice(1) : args;

  switch (command) {
    case "sync":
      return parseSyncCommand(cmdArgs, env, scriptDir);
    case "status":
      return StatusCommandSchema.parse({
        command: "status",
        ...resolveGlobalOptions(cmdArgs, env, scriptDir),
      });
    case "index":
      return IndexCommandSchema.parse({
        command: "index",
        ...resolveGlobalOptions(cmdArgs, env, scriptDir),
      });
    case "qmd":
      return parseQmdCommand(cmdArgs);
    case "reset":
      return parseResetCommand(cmdArgs, env, scriptDir);
  }
}
