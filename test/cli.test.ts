import { test, expect, describe } from "bun:test";
import { parseCliArgs } from "../src/cli.ts";

const baseEnv = { READWISE_API_KEY: "test-token" };
const scriptDir = "/app";

describe("parseCliArgs", () => {
  test("parses token from env", () => {
    const config = parseCliArgs(["bun", "main.ts"], baseEnv, scriptDir);
    expect(config.token).toBe("test-token");
  });

  test("throws when token is missing", () => {
    expect(() => parseCliArgs(["bun", "main.ts"], {}, scriptDir)).toThrow("READWISE_API_KEY");
  });

  test("parses --dry-run flag", () => {
    const config = parseCliArgs(["bun", "main.ts", "--dry-run"], baseEnv, scriptDir);
    expect(config.dryRun).toBe(true);
  });

  test("defaults dryRun to false", () => {
    const config = parseCliArgs(["bun", "main.ts"], baseEnv, scriptDir);
    expect(config.dryRun).toBe(false);
  });

  test("parses --limit N", () => {
    const config = parseCliArgs(["bun", "main.ts", "--limit", "50"], baseEnv, scriptDir);
    expect(config.limit).toBe(50);
  });

  test("defaults limit to Infinity", () => {
    const config = parseCliArgs(["bun", "main.ts"], baseEnv, scriptDir);
    expect(config.limit).toBe(Infinity);
  });

  test("parses positional output dir", () => {
    const config = parseCliArgs(["bun", "main.ts", "/tmp/articles"], baseEnv, scriptDir);
    expect(config.outputDir).toBe("/tmp/articles");
  });

  test("skips flags when finding positional arg", () => {
    const config = parseCliArgs(
      ["bun", "main.ts", "--dry-run", "--limit", "10", "/tmp/out"],
      baseEnv,
      scriptDir,
    );
    expect(config.outputDir).toBe("/tmp/out");
    expect(config.dryRun).toBe(true);
    expect(config.limit).toBe(10);
  });

  test("falls back to READWISE_DIR env var", () => {
    const config = parseCliArgs(
      ["bun", "main.ts"],
      { ...baseEnv, READWISE_DIR: "/custom/dir" },
      scriptDir,
    );
    expect(config.outputDir).toBe("/custom/dir");
  });

  test("falls back to scriptDir/articles", () => {
    const config = parseCliArgs(["bun", "main.ts"], baseEnv, scriptDir);
    expect(config.outputDir).toBe("/app/articles");
  });

  test("dbPath is inside outputDir", () => {
    const config = parseCliArgs(["bun", "main.ts", "/tmp/out"], baseEnv, scriptDir);
    expect(config.dbPath).toBe("/tmp/out/.sync.sqlite");
  });
});
