#!/usr/bin/env bun

import { join } from "path";
import { parseCliArgs } from "./cli.ts";
import { VERSION } from "./config.ts";
import { formatHelp } from "./help.ts";
import { runSync } from "./commands/sync.ts";
import { runStatus } from "./commands/status.ts";
import { runIndex } from "./commands/index.ts";
import { runReset } from "./commands/reset.ts";

try {
  const config = parseCliArgs(process.argv, process.env, join(import.meta.dir, ".."));

  switch (config.command) {
    case "help":
      console.log(formatHelp(config.subcommand));
      break;
    case "version":
      console.log(`readwise-sync v${VERSION}`);
      break;
    case "sync":
      await runSync(config);
      break;
    case "status":
      runStatus(config);
      break;
    case "index":
      await runIndex(config);
      break;
    case "reset":
      await runReset(config);
      break;
  }
} catch (err) {
  console.error("Fatal:", err instanceof Error ? err.message : err);
  process.exit(1);
}
