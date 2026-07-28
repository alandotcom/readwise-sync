import { test, expect, describe } from "bun:test";
import { parseCliArgs } from "../src/cli.ts";
import { OUTPUT_DIR, SYNC_DB_PATH } from "../src/config.ts";

const baseEnv = { READWISE_API_KEY: "test-token" };

function parse(...args: string[]) {
  return parseCliArgs(["bun", "main.ts", ...args], baseEnv);
}

describe("help and version", () => {
  test("--help shows help", () => {
    const config = parse("--help");
    expect(config.command).toBe("help");
  });

  test("-h shows help", () => {
    const config = parse("-h");
    expect(config.command).toBe("help");
  });

  test("sync --help shows sync help", () => {
    const config = parse("sync", "--help");
    expect(config).toEqual({ command: "help", subcommand: "sync" });
  });

  test("--version shows version", () => {
    const config = parse("--version");
    expect(config.command).toBe("version");
  });

  test("-v shows version", () => {
    const config = parse("-v");
    expect(config.command).toBe("version");
  });

  test("help and version don't require token", () => {
    expect(parseCliArgs(["bun", "main.ts", "--help"], {}).command).toBe("help");
    expect(parseCliArgs(["bun", "main.ts", "--version"], {}).command).toBe("version");
  });
});

describe("output location", () => {
  test("always the fixed output dir", () => {
    expect(parse("sync")).toHaveProperty("outputDir", OUTPUT_DIR);
    expect(parse("status")).toHaveProperty("outputDir", OUTPUT_DIR);
    expect(parse("reset")).toHaveProperty("outputDir", OUTPUT_DIR);
  });

  test("dbPath sits inside the output dir", () => {
    expect(parse("sync")).toHaveProperty("dbPath", SYNC_DB_PATH);
    expect(SYNC_DB_PATH.startsWith(OUTPUT_DIR)).toBe(true);
  });

  test("READWISE_DIR env var no longer redirects output", () => {
    const config = parseCliArgs(["bun", "main.ts", "sync"], {
      ...baseEnv,
      READWISE_DIR: "/custom/dir",
    });
    expect(config).toHaveProperty("outputDir", OUTPUT_DIR);
  });

  test("a stray path argument is rejected rather than used as output dir", () => {
    expect(() => parse("sync", "/tmp/articles")).toThrow();
    expect(() => parse("/tmp/articles")).toThrow();
  });
});

describe("sync command", () => {
  test("bare invocation syncs", () => {
    expect(parse().command).toBe("sync");
  });

  test("default command is sync", () => {
    const config = parse("--dry-run");
    expect(config.command).toBe("sync");
  });

  test("explicit sync command", () => {
    const config = parse("sync");
    expect(config.command).toBe("sync");
  });

  test("parses token from env", () => {
    const config = parse("sync");
    expect(config).toHaveProperty("token", "test-token");
  });

  test("token defaults to empty string when missing", () => {
    const config = parseCliArgs(["bun", "main.ts", "sync"], {});
    expect(config).toHaveProperty("token", "");
  });

  test("parses --dry-run", () => {
    const config = parse("sync", "--dry-run");
    expect(config).toHaveProperty("dryRun", true);
  });

  test("defaults dryRun to false", () => {
    const config = parse("sync");
    expect(config).toHaveProperty("dryRun", false);
  });

  test("parses --limit N", () => {
    const config = parse("sync", "--limit", "50");
    expect(config).toHaveProperty("limit", 50);
  });

  test("defaults limit to Infinity", () => {
    const config = parse("sync");
    expect(config).toHaveProperty("limit", Infinity);
  });

  test("parses --full", () => {
    const config = parse("sync", "--full");
    expect(config).toHaveProperty("full", true);
  });
});

describe("unknown commands", () => {
  test("a typo'd command fails instead of silently syncing", () => {
    expect(() => parse("snyc")).toThrow(/Unknown command: snyc/);
  });

  test("removed commands fail loudly", () => {
    expect(() => parse("index")).toThrow(/Unknown command/);
    expect(() => parse("qmd")).toThrow(/Unknown command/);
  });
});

describe("status command", () => {
  test("parses status", () => {
    const config = parse("status");
    expect(config.command).toBe("status");
  });
});

describe("local mode", () => {
  test("parses --local", () => {
    const config = parse("sync", "--local");
    expect(config).toHaveProperty("local", true);
  });

  test("defaults local to false", () => {
    const config = parse("sync");
    expect(config).toHaveProperty("local", false);
  });

  test("--local does not require READWISE_API_KEY", () => {
    const config = parseCliArgs(["bun", "main.ts", "sync", "--local"], {});
    expect(config).toHaveProperty("local", true);
    expect(config).toHaveProperty("token", "");
  });

  test("parses --reader-db", () => {
    const config = parse("sync", "--local", "--reader-db", "/custom/path");
    expect(config).toHaveProperty("readerDbDir", "/custom/path");
  });

  test("--reader-db implies --local", () => {
    const config = parseCliArgs(["bun", "main.ts", "sync", "--reader-db", "/custom/path"], {});
    expect(config).toHaveProperty("local", true);
    expect(config).toHaveProperty("token", "");
  });

  test("--local with token still works", () => {
    const config = parse("sync", "--local");
    expect(config).toHaveProperty("local", true);
    expect(config).toHaveProperty("token", "test-token");
  });
});

describe("reset command", () => {
  test("parses reset", () => {
    const config = parse("reset");
    expect(config.command).toBe("reset");
    expect(config).toHaveProperty("hard", false);
  });

  test("parses reset --hard", () => {
    const config = parse("reset", "--hard");
    expect(config).toHaveProperty("hard", true);
  });
});
