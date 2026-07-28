#!/usr/bin/env bun

import { parseCliArgs } from "./cli.ts";
import { VERSION } from "./config.ts";
import { formatHelp } from "./help.ts";

try {
  const config = parseCliArgs(process.argv, process.env);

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
    case "reset": {
      const { runReset } = await import("./commands/reset.ts");
      await runReset(config);
      break;
    }
  }
} catch (err) {
  console.error("Fatal:", err instanceof Error ? err.message : err);
  process.exit(1);
}
