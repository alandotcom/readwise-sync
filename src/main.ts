#!/usr/bin/env bun

// setCustomSQLite must run before any module imports bun:sqlite, including
// @tobilu/qmd's db.ts. Static imports resolve before top-level code, so
// commands that use QMD are imported dynamically below.
import { Database } from "bun:sqlite";
import { existsSync } from "fs";

const BREW_SQLITE = "/opt/homebrew/opt/sqlite/lib/libsqlite3.dylib";
if (process.platform === "darwin" && existsSync(BREW_SQLITE)) {
  Database.setCustomSQLite(BREW_SQLITE);
}

import { join } from "path";
import { parseCliArgs } from "./cli.ts";
import { VERSION } from "./config.ts";
import { formatHelp } from "./help.ts";

try {
  const config = parseCliArgs(process.argv, process.env, join(import.meta.dir, ".."));

  switch (config.command) {
    case "help":
      console.log(formatHelp(config.subcommand));
      break;
    case "version":
      console.log(`readwise-sync v${VERSION}`);
      break;
    case "sync": {
      const { runSync } = await import("./commands/sync.ts");
      await runSync(config);
      break;
    }
    case "status": {
      const { runStatus } = await import("./commands/status.ts");
      runStatus(config);
      break;
    }
    case "index": {
      const { runIndex } = await import("./commands/index.ts");
      await runIndex(config);
      break;
    }
    case "reset": {
      const { runReset } = await import("./commands/reset.ts");
      await runReset(config);
      break;
    }
    case "qmd": {
      const { runQmdEmbed, runQmdStatus } = await import("./commands/qmd.ts");
      if (config.subcommand === "embed") {
        await runQmdEmbed(config);
      } else {
        await runQmdStatus(config);
      }
      break;
    }
  }
} catch (err) {
  console.error("Fatal:", err instanceof Error ? err.message : err);
  process.exit(1);
}
