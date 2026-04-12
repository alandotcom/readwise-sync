import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  msToIso,
  msToDateStr,
  stableNumericId,
  mapArticleRow,
  mapHighlightRow,
  fetchLocalDocuments,
  fetchLocalHighlights,
} from "../src/local.ts";

// --- Unit tests for helpers ---

describe("msToIso", () => {
  test("converts millisecond timestamp to ISO string", () => {
    expect(msToIso(1671650218122)).toBe(new Date(1671650218122).toISOString());
  });

  test("handles epoch zero", () => {
    expect(msToIso(0)).toBe("1970-01-01T00:00:00.000Z");
  });

  test("handles string timestamps", () => {
    expect(msToIso("1725554254075")).toBe(new Date(1725554254075).toISOString());
  });
});

describe("msToDateStr", () => {
  test("converts to date string", () => {
    expect(msToDateStr(1671650218122)).toBe("2022-12-21");
  });

  test("returns null for zero", () => {
    expect(msToDateStr(0)).toBeNull();
  });

  test("returns null for negative", () => {
    expect(msToDateStr(-1)).toBeNull();
  });

  test("handles string timestamps", () => {
    expect(msToDateStr("1725554254075")).toBe("2024-09-05");
  });
});

describe("stableNumericId", () => {
  test("returns a positive number", () => {
    const id = stableNumericId("01gmv1w44ahzy4d10kmddys8pe");
    expect(id).toBeGreaterThan(0);
    expect(Number.isSafeInteger(id)).toBe(true);
  });

  test("is deterministic", () => {
    const a = stableNumericId("01gmv1w44ahzy4d10kmddys8pe");
    const b = stableNumericId("01gmv1w44ahzy4d10kmddys8pe");
    expect(a).toBe(b);
  });

  test("different IDs produce different numbers", () => {
    const a = stableNumericId("01gmv1w44ahzy4d10kmddys8pe");
    const b = stableNumericId("01gmv3fkgbhpsvbw170nyd1pns");
    expect(a).not.toBe(b);
  });
});

// --- Unit tests for row mapping ---

describe("mapArticleRow", () => {
  const baseData = {
    id: "01abc",
    url: "https://example.com/article",
    title: "Test Article",
    author: "Test Author",
    source: "web",
    category: "article",
    triage_status: "archive",
    tags: { interesting: { name: "interesting" } },
    site_name: "example.com",
    word_count: 500,
    saved_at: 1700000000000,
    updated: 1700100000000,
    published_date: 1699900000000,
    summary: "A test article",
    notes: "My note",
    parsed_doc_id: 12345,
    reading_progress: 0.5,
  };

  test("maps all fields correctly", () => {
    const doc = mapArticleRow(baseData, "<p>Hello</p>");
    expect(doc.id).toBe("01abc");
    expect(doc.url).toBe("https://read.readwise.io/read/01abc");
    expect(doc.source_url).toBe("https://example.com/article");
    expect(doc.title).toBe("Test Article");
    expect(doc.author).toBe("Test Author");
    expect(doc.location).toBe("archive");
    expect(doc.word_count).toBe(500);
    expect(doc.summary).toBe("A test article");
    expect(doc.notes).toBe("My note");
    expect(doc.parent_id).toBeNull();
    expect(doc.html_content).toBe("<p>Hello</p>");
    expect(doc.saved_at).toBe(msToIso(1700000000000));
    expect(doc.updated_at).toBe(msToIso(1700100000000));
    expect(doc.published_date).toBe(msToDateStr(1699900000000));
  });

  test("handles missing optional fields", () => {
    const doc = mapArticleRow({ id: "01x", url: "https://x.com", title: "X", category: "article" });
    expect(doc.url).toBe("https://read.readwise.io/read/01x");
    expect(doc.author).toBe("");
    expect(doc.site_name).toBe("");
    expect(doc.word_count).toBe(0);
    expect(doc.published_date).toBeNull();
    expect(doc.html_content).toBeUndefined();
    expect(doc.notes).toBe("");
  });

  test("html_content is undefined when no html passed", () => {
    const doc = mapArticleRow(baseData);
    expect(doc.html_content).toBeUndefined();
  });
});

describe("mapHighlightRow", () => {
  test("maps highlight fields", () => {
    const hl = mapHighlightRow({
      id: "01hl1",
      parent: "01art1",
      text: "Important text",
      note: "My note",
      offset: 500,
      color: "blue",
      tags: { key: { name: "key" } },
      saved_at: 1700000000000,
    });
    expect(hl.text).toBe("Important text");
    expect(hl.note).toBe("My note");
    expect(hl.location).toBe(500);
    expect(hl.color).toBe("blue");
    expect(hl.location_type).toBe("offset");
    expect(hl.tags).toEqual([{ name: "key" }]);
    expect(hl.highlighted_at).toBe(msToIso(1700000000000));
  });

  test("defaults missing fields", () => {
    const hl = mapHighlightRow({ id: "01hl2", parent: "01art1" });
    expect(hl.text).toBe("");
    expect(hl.note).toBe("");
    expect(hl.location).toBe(0);
    expect(hl.color).toBe("yellow");
    expect(hl.tags).toEqual([]);
  });

  test("falls back to content when text is missing", () => {
    const hl = mapHighlightRow({ id: "01hl3", parent: "01art1", content: "Fallback text" });
    expect(hl.text).toBe("Fallback text");
  });
});

// --- Integration tests with temp SQLite fixtures ---

describe("fetchLocalDocuments", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "readwise-test-"));

    // Create reader.sqlite
    const readerDb = new Database(join(tempDir, "reader.sqlite"));
    readerDb.run(`CREATE TABLE "documents-0" (
      id TEXT NOT NULL PRIMARY KEY,
      revision TEXT,
      deleted BOOLEAN NOT NULL DEFAULT 0,
      lastWriteTime INTEGER NOT NULL DEFAULT 0,
      data json
    )`);
    readerDb.run(
      `INSERT INTO "documents-0" (id, deleted, lastWriteTime, data) VALUES (?, 0, 0, ?)`,
      [
        "art1",
        JSON.stringify({
          id: "art1",
          url: "https://example.com/post",
          title: "Example Post",
          author: "Jane",
          source: "web",
          category: "article",
          triage_status: "new",
          tags: {},
          site_name: "example.com",
          word_count: 200,
          saved_at: 1700000000000,
          updated: 1700100000000,
          summary: "An example",
          parsed_doc_id: 999,
        }),
      ],
    );
    readerDb.run(
      `INSERT INTO "documents-0" (id, deleted, lastWriteTime, data) VALUES (?, 0, 0, ?)`,
      [
        "art2",
        JSON.stringify({
          id: "art2",
          url: "https://example.com/old",
          title: "Old Post",
          category: "article",
          saved_at: 1600000000000,
          updated: 1600100000000,
          parsed_doc_id: 888,
        }),
      ],
    );
    // A deleted article (should not appear)
    readerDb.run(
      `INSERT INTO "documents-0" (id, deleted, lastWriteTime, data) VALUES (?, 1, 0, ?)`,
      [
        "art3",
        JSON.stringify({
          id: "art3",
          url: "https://example.com/deleted",
          title: "Deleted",
          category: "article",
          saved_at: 1700000000000,
          updated: 1700200000000,
        }),
      ],
    );
    readerDb.close();

    // Create content cache
    const contentDb = new Database(join(tempDir, "store__documentContent.cache.sqlite"));
    contentDb.run(`CREATE TABLE keyvaluepairs (key TEXT PRIMARY KEY, value JSON)`);
    contentDb.run(`INSERT INTO keyvaluepairs (key, value) VALUES (?, ?)`, [
      "item__999",
      JSON.stringify({
        html: "<p>Hello world</p>",
        url: "https://example.com/post",
        status: "success",
      }),
    ]);
    contentDb.close();
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true });
  });

  test("fetches articles from local DB", () => {
    const docs = fetchLocalDocuments(tempDir);
    expect(docs).toHaveLength(2);
    expect(docs[0]!.title).toBe("Example Post");
    expect(docs[0]!.source_url).toBe("https://example.com/post");
  });

  test("excludes deleted articles", () => {
    const docs = fetchLocalDocuments(tempDir);
    const titles = docs.map((d) => d.title);
    expect(titles).not.toContain("Deleted");
  });

  test("attaches HTML content from cache", () => {
    const docs = fetchLocalDocuments(tempDir);
    const post = docs.find((d) => d.id === "art1");
    expect(post?.html_content).toBe("<p>Hello world</p>");
  });

  test("html_content undefined when not in cache", () => {
    const docs = fetchLocalDocuments(tempDir);
    const old = docs.find((d) => d.id === "art2");
    expect(old?.html_content).toBeUndefined();
  });

  test("respects limit", () => {
    const docs = fetchLocalDocuments(tempDir, undefined, 1);
    expect(docs).toHaveLength(1);
  });

  test("respects updatedAfter", () => {
    const docs = fetchLocalDocuments(tempDir, msToIso(1700050000000));
    expect(docs).toHaveLength(1);
    expect(docs[0]!.id).toBe("art1");
  });
});

describe("fetchLocalHighlights", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "readwise-test-"));

    const readerDb = new Database(join(tempDir, "reader.sqlite"));
    readerDb.run(`CREATE TABLE "documents-0" (
      id TEXT NOT NULL PRIMARY KEY,
      revision TEXT,
      deleted BOOLEAN NOT NULL DEFAULT 0,
      lastWriteTime INTEGER NOT NULL DEFAULT 0,
      data json
    )`);
    // Parent article
    readerDb.run(
      `INSERT INTO "documents-0" (id, deleted, lastWriteTime, data) VALUES (?, 0, 0, ?)`,
      [
        "art1",
        JSON.stringify({
          id: "art1",
          url: "https://example.com/post",
          title: "Example Post",
          category: "article",
        }),
      ],
    );
    // Highlight 1
    readerDb.run(
      `INSERT INTO "documents-0" (id, deleted, lastWriteTime, data) VALUES (?, 0, 0, ?)`,
      [
        "hl1",
        JSON.stringify({
          id: "hl1",
          parent: "art1",
          text: "First highlight",
          category: "highlight",
          offset: 100,
          saved_at: 1700000000000,
          updated: 1700100000000,
        }),
      ],
    );
    // Highlight 2
    readerDb.run(
      `INSERT INTO "documents-0" (id, deleted, lastWriteTime, data) VALUES (?, 0, 0, ?)`,
      [
        "hl2",
        JSON.stringify({
          id: "hl2",
          parent: "art1",
          text: "Second highlight",
          category: "highlight",
          offset: 500,
          saved_at: 1700000000000,
          updated: 1700200000000,
        }),
      ],
    );
    readerDb.close();

    // Content cache not needed for highlights, but the DB must exist
    // for fetchLocalDocuments (not called here, but keep fixture consistent)
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true });
  });

  test("groups highlights by parent source_url", () => {
    const hlMap = fetchLocalHighlights(tempDir);
    expect(hlMap.size).toBe(1);
    const highlights = hlMap.get("https://example.com/post");
    expect(highlights).toHaveLength(2);
    expect(highlights![0]!.text).toBe("First highlight");
    expect(highlights![1]!.text).toBe("Second highlight");
  });

  test("filters by articleIds", () => {
    const hlMap = fetchLocalHighlights(tempDir, undefined, new Set(["art1"]));
    expect(hlMap.get("https://example.com/post")).toHaveLength(2);

    const empty = fetchLocalHighlights(tempDir, undefined, new Set(["nonexistent"]));
    expect(empty.size).toBe(0);
  });

  test("respects updatedAfter", () => {
    const hlMap = fetchLocalHighlights(tempDir, msToIso(1700150000000));
    const highlights = hlMap.get("https://example.com/post");
    expect(highlights).toHaveLength(1);
    expect(highlights![0]!.text).toBe("Second highlight");
  });
});
