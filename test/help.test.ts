import { test, expect, describe } from "bun:test";
import { formatHelp } from "../src/help.ts";

describe("formatHelp", () => {
  test("main help includes all commands", () => {
    const help = formatHelp();
    expect(help).toContain("sync");
    expect(help).toContain("status");
    expect(help).toContain("index");
    expect(help).toContain("qmd");
    expect(help).toContain("reset");
    expect(help).toContain("--help");
    expect(help).toContain("--version");
  });

  test("sync help includes flags", () => {
    const help = formatHelp("sync");
    expect(help).toContain("--dry-run");
    expect(help).toContain("--limit");
    expect(help).toContain("--full");
    expect(help).toContain("--no-index");
  });

  test("status help", () => {
    const help = formatHelp("status");
    expect(help).toContain("status");
    expect(help).toContain("no API calls");
  });

  test("index help", () => {
    const help = formatHelp("index");
    expect(help).toContain("index");
    expect(help).toContain("qmd");
  });

  test("reset help includes --hard", () => {
    const help = formatHelp("reset");
    expect(help).toContain("--hard");
  });

  test("qmd help includes subcommands", () => {
    const help = formatHelp("qmd");
    expect(help).toContain("embed");
    expect(help).toContain("status");
    expect(help).toContain("--force");
  });

  test("unknown subcommand falls back to main help", () => {
    const help = formatHelp("nonexistent");
    expect(help).toContain("Commands:");
  });

  test("snapshot: main help", () => {
    expect(formatHelp()).toMatchSnapshot();
  });

  test("snapshot: sync help", () => {
    expect(formatHelp("sync")).toMatchSnapshot();
  });
});
