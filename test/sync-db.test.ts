import { test, expect, describe, beforeEach } from "bun:test";
import { Database } from "bun:sqlite";
import {
  openSyncDb,
  getMeta,
  setMeta,
  getDoc,
  upsertDoc,
  getHighlights,
  upsertHighlights,
  mergeHighlightsToDb,
  countDocs,
} from "../src/sync-db.ts";
import type { V2Highlight } from "../src/types.ts";

function makeHighlight(id: number, text: string): V2Highlight {
  return {
    id,
    text,
    note: "",
    location: id * 10,
    location_type: "offset",
    highlighted_at: "2025-01-01T00:00:00Z",
    url: null,
    color: "yellow",
    tags: [{ name: "test" }],
  };
}

describe("sync-db", () => {
  let db: Database;

  beforeEach(() => {
    db = openSyncDb(":memory:");
  });

  describe("meta", () => {
    test("getMeta returns null for missing key", () => {
      expect(getMeta(db, "nonexistent")).toBeNull();
    });

    test("setMeta/getMeta roundtrip", () => {
      setMeta(db, "last_sync", "2025-01-01T00:00:00Z");
      expect(getMeta(db, "last_sync")).toBe("2025-01-01T00:00:00Z");
    });

    test("setMeta overwrites existing value", () => {
      setMeta(db, "key", "old");
      setMeta(db, "key", "new");
      expect(getMeta(db, "key")).toBe("new");
    });
  });

  describe("docs", () => {
    test("getDoc returns null for missing doc", () => {
      expect(getDoc(db, "missing-id")).toBeNull();
    });

    test("upsertDoc/getDoc roundtrip", () => {
      upsertDoc(db, "doc-1", "test-article-doc-1.md", "2025-01-01T00:00:00Z");
      const doc = getDoc(db, "doc-1");
      expect(doc).toEqual({
        filename: "test-article-doc-1.md",
        updated_at: "2025-01-01T00:00:00Z",
      });
    });

    test("upsertDoc overwrites existing doc", () => {
      upsertDoc(db, "doc-1", "old-name.md", "2025-01-01T00:00:00Z");
      upsertDoc(db, "doc-1", "new-name.md", "2025-01-02T00:00:00Z");
      const doc = getDoc(db, "doc-1");
      expect(doc!.filename).toBe("new-name.md");
      expect(doc!.updated_at).toBe("2025-01-02T00:00:00Z");
    });

    test("countDocs counts all docs", () => {
      expect(countDocs(db)).toBe(0);
      upsertDoc(db, "doc-1", "a.md", "2025-01-01T00:00:00Z");
      upsertDoc(db, "doc-2", "b.md", "2025-01-01T00:00:00Z");
      expect(countDocs(db)).toBe(2);
    });
  });

  describe("highlights", () => {
    test("getHighlights returns empty array for unknown source", () => {
      expect(getHighlights(db, "https://unknown.com")).toEqual([]);
    });

    test("upsertHighlights/getHighlights roundtrip", () => {
      const hls = [makeHighlight(1, "First"), makeHighlight(2, "Second")];
      upsertHighlights(db, "https://example.com", hls);

      const result = getHighlights(db, "https://example.com");
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("First");
      expect(result[1]!.text).toBe("Second");
      expect(result[0]!.tags).toEqual([{ name: "test" }]);
    });

    test("upsertHighlights replaces existing highlights", () => {
      upsertHighlights(db, "https://example.com", [makeHighlight(1, "Old")]);
      upsertHighlights(db, "https://example.com", [makeHighlight(2, "New")]);

      const result = getHighlights(db, "https://example.com");
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("New");
    });

    test("mergeHighlightsToDb merges multiple sources", () => {
      const fresh = new Map<string, V2Highlight[]>();
      fresh.set("https://a.com", [makeHighlight(1, "A")]);
      fresh.set("https://b.com", [makeHighlight(2, "B")]);

      mergeHighlightsToDb(db, fresh);

      expect(getHighlights(db, "https://a.com")).toHaveLength(1);
      expect(getHighlights(db, "https://b.com")).toHaveLength(1);
    });
  });
});
