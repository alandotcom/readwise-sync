import { test, expect, describe } from "bun:test";
import { parseCliArgs } from "../src/cli.ts";

const baseEnv = { READWISE_API_KEY: "test-token" };
const scriptDir = "/app";

function parse(...args: string[]) {
  return parseCliArgs(["bun", "main.ts", ...args], baseEnv, scriptDir);
}

describe("help and version", () => {
  test("no args shows help", () => {
    const config = parse();
    expect(config.command).toBe("help");
  });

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
    expect(parseCliArgs(["bun", "main.ts", "--help"], {}, scriptDir).command).toBe("help");
    expect(parseCliArgs(["bun", "main.ts", "--version"], {}, scriptDir).command).toBe("version");
  });
});

describe("sync command", () => {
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
    const config = parseCliArgs(["bun", "main.ts", "sync"], {}, scriptDir);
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

  test("parses --no-index", () => {
    const config = parse("sync", "--no-index");
    expect(config).toHaveProperty("noIndex", true);
  });

  test("parses positional output dir", () => {
    const config = parse("sync", "/tmp/articles");
    expect(config).toHaveProperty("outputDir", "/tmp/articles");
  });

  test("parses --dir flag", () => {
    const config = parse("sync", "--dir", "/tmp/out");
    expect(config).toHaveProperty("outputDir", "/tmp/out");
  });

  test("parses -d flag", () => {
    const config = parse("sync", "-d", "/tmp/out");
    expect(config).toHaveProperty("outputDir", "/tmp/out");
  });

  test("skips flags when finding positional arg", () => {
    const config = parse("sync", "--dry-run", "--limit", "10", "/tmp/out");
    expect(config).toHaveProperty("outputDir", "/tmp/out");
    expect(config).toHaveProperty("dryRun", true);
    expect(config).toHaveProperty("limit", 10);
  });

  test("falls back to READWISE_DIR env var", () => {
    const config = parseCliArgs(
      ["bun", "main.ts", "sync"],
      { ...baseEnv, READWISE_DIR: "/custom/dir" },
      scriptDir,
    );
    expect(config).toHaveProperty("outputDir", "/custom/dir");
  });

  test("falls back to scriptDir/articles", () => {
    const config = parse("sync");
    expect(config).toHaveProperty("outputDir", "/app/articles");
  });

  test("dbPath is inside outputDir", () => {
    const config = parse("sync", "/tmp/out");
    expect(config).toHaveProperty("dbPath", "/tmp/out/.sync.sqlite");
  });

  test("implicit sync with positional dir", () => {
    const config = parse("/tmp/articles");
    expect(config.command).toBe("sync");
    expect(config).toHaveProperty("outputDir", "/tmp/articles");
  });
});

describe("status command", () => {
  test("parses status", () => {
    const config = parse("status");
    expect(config.command).toBe("status");
  });

  test("status with dir", () => {
    const config = parse("status", "/tmp/out");
    expect(config).toHaveProperty("outputDir", "/tmp/out");
  });
});

describe("index command", () => {
  test("parses index", () => {
    const config = parse("index");
    expect(config.command).toBe("index");
  });

  test("index with --dir", () => {
    const config = parse("index", "--dir", "/tmp/out");
    expect(config).toHaveProperty("outputDir", "/tmp/out");
  });
});

describe("qmd command", () => {
  test("qmd embed", () => {
    const config = parse("qmd", "embed");
    expect(config.command).toBe("qmd");
    expect(config).toHaveProperty("subcommand", "embed");
    expect(config).toHaveProperty("force", false);
  });

  test("qmd embed --force", () => {
    const config = parse("qmd", "embed", "--force");
    expect(config).toHaveProperty("subcommand", "embed");
    expect(config).toHaveProperty("force", true);
  });

  test("qmd status", () => {
    const config = parse("qmd", "status");
    expect(config.command).toBe("qmd");
    expect(config).toHaveProperty("subcommand", "status");
  });

  test("bare qmd shows help", () => {
    const config = parse("qmd");
    expect(config).toEqual({ command: "help", subcommand: "qmd" });
  });

  test("qmd --help shows help", () => {
    const config = parse("qmd", "--help");
    expect(config).toEqual({ command: "help", subcommand: "qmd" });
  });

  test("qmd does not require token", () => {
    const config = parseCliArgs(["bun", "main.ts", "qmd", "status"], {}, scriptDir);
    expect(config.command).toBe("qmd");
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
    const config = parseCliArgs(["bun", "main.ts", "sync", "--local"], {}, scriptDir);
    expect(config).toHaveProperty("local", true);
    expect(config).toHaveProperty("token", "");
  });

  test("parses --reader-db", () => {
    const config = parse("sync", "--local", "--reader-db", "/custom/path");
    expect(config).toHaveProperty("readerDbDir", "/custom/path");
  });

  test("--reader-db implies --local", () => {
    const config = parseCliArgs(
      ["bun", "main.ts", "sync", "--reader-db", "/custom/path"],
      {},
      scriptDir,
    );
    expect(config).toHaveProperty("local", true);
    expect(config).toHaveProperty("token", "");
  });

  test("--reader-db not mistaken for positional dir", () => {
    const config = parse("sync", "--local", "--reader-db", "/reader/path", "/out/dir");
    expect(config).toHaveProperty("readerDbDir", "/reader/path");
    expect(config).toHaveProperty("outputDir", "/out/dir");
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
