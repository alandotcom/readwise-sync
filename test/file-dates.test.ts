import { test, expect, describe } from "bun:test";
import { mkdtempSync, statSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { parseSavedDate, savedCalendarDate, stampSavedDate } from "../src/file-dates.ts";

describe("savedCalendarDate", () => {
  test("takes the UTC calendar date from the timestamp", () => {
    expect(savedCalendarDate("2026-07-24T12:37:46.013Z")).toBe("2026-07-24");
  });

  test("falls back to created_at when saved_at is missing", () => {
    expect(savedCalendarDate(null, "2026-01-02T00:00:00.000Z")).toBe("2026-01-02");
  });

  test("returns empty string when neither is available", () => {
    expect(savedCalendarDate(null, null)).toBe("");
  });
});

describe("parseSavedDate", () => {
  test("parses a full ISO timestamp", () => {
    const d = parseSavedDate("2026-07-24T12:37:46.013Z");
    expect(d?.toISOString()).toBe("2026-07-24T12:37:46.013Z");
  });

  test("parses a bare YYYY-MM-DD", () => {
    const d = parseSavedDate("2025-10-01");
    expect(d).not.toBeNull();
    // Anchored at local noon, so the calendar date holds in any timezone.
    expect(d!.getFullYear()).toBe(2025);
    expect(d!.getMonth()).toBe(9);
    expect(d!.getDate()).toBe(1);
  });

  test("returns null for missing or unparseable input", () => {
    expect(parseSavedDate(null)).toBeNull();
    expect(parseSavedDate(undefined)).toBeNull();
    expect(parseSavedDate("")).toBeNull();
    expect(parseSavedDate("   ")).toBeNull();
    expect(parseSavedDate("not a date")).toBeNull();
  });
});

describe("stampSavedDate", () => {
  test("sets file mtime to the saved date", async () => {
    const dir = mkdtempSync(join(tmpdir(), "readwise-dates-"));
    const file = join(dir, "article.md");
    await Bun.write(file, "# hi");

    await stampSavedDate(file, "2025-10-01T08:30:00.000Z");

    expect(statSync(file).mtime.toISOString()).toBe("2025-10-01T08:30:00.000Z");
  });

  test("a saved date renders and stamps as the same calendar day", async () => {
    // An early-morning UTC timestamp is the case that used to drift: stamping
    // the raw instant put the file on the previous day in western timezones.
    const dir = mkdtempSync(join(tmpdir(), "readwise-dates-"));
    const file = join(dir, "article.md");
    await Bun.write(file, "# hi");

    const rendered = savedCalendarDate("2022-03-22T03:00:00.000Z");
    await stampSavedDate(file, rendered);

    const mtime = statSync(file).mtime;
    const local = `${mtime.getFullYear()}-${String(mtime.getMonth() + 1).padStart(2, "0")}-${String(mtime.getDate()).padStart(2, "0")}`;
    expect(local).toBe(rendered);
  });

  test("leaves mtime alone when the date is unusable", async () => {
    const dir = mkdtempSync(join(tmpdir(), "readwise-dates-"));
    const file = join(dir, "article.md");
    await Bun.write(file, "# hi");
    const before = statSync(file).mtimeMs;

    await stampSavedDate(file, "not a date");

    expect(statSync(file).mtimeMs).toBe(before);
  });
});
