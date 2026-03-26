import { test, expect, describe } from "bun:test";
import { insertHighlights } from "../src/highlights.ts";
import type { V2Highlight } from "../src/types.ts";

function makeHighlight(overrides: Partial<V2Highlight> & { text: string }): V2Highlight {
  return {
    id: 1,
    note: "",
    location: 0,
    location_type: "offset",
    highlighted_at: "2025-01-01T00:00:00Z",
    url: null,
    color: "yellow",
    tags: [],
    ...overrides,
  };
}

describe("insertHighlights", () => {
  test("returns markdown unchanged with no highlights", () => {
    const md = "First paragraph.\n\nSecond paragraph.";
    expect(insertHighlights(md, [])).toBe(md);
  });

  test("blockquotes a matching paragraph", () => {
    const md = "Intro.\n\nThis is the highlighted text.\n\nConclusion.";
    const hl = makeHighlight({ text: "This is the highlighted text" });
    const result = insertHighlights(md, [hl]);
    expect(result).toContain("> This is the highlighted text.");
    expect(result).toContain("Intro.");
    expect(result).toContain("Conclusion.");
  });

  test("adds note after matched highlight", () => {
    const md = "Some paragraph with important content.";
    const hl = makeHighlight({ text: "important content", note: "Remember this" });
    const result = insertHighlights(md, [hl]);
    expect(result).toContain("> **Note:** Remember this");
  });

  test("appends unmatched highlights to Highlights section", () => {
    const md = "First paragraph.\n\nSecond paragraph.";
    const hl = makeHighlight({ text: "text not in the document" });
    const result = insertHighlights(md, [hl]);
    expect(result).toContain("## Highlights");
    expect(result).toContain("> text not in the document");
  });

  test("handles mix of matched and unmatched", () => {
    const md = "Alpha paragraph.\n\nBeta paragraph.";
    const matched = makeHighlight({ id: 1, text: "Alpha paragraph", location: 0 });
    const unmatched = makeHighlight({ id: 2, text: "missing text", location: 100 });
    const result = insertHighlights(md, [matched, unmatched]);
    expect(result).toContain("> Alpha paragraph.");
    expect(result).toContain("## Highlights");
    expect(result).toContain("> missing text");
  });

  test("normalizes whitespace when matching", () => {
    const md = "This  has   extra    spaces.";
    const hl = makeHighlight({ text: "This has extra spaces" });
    const result = insertHighlights(md, [hl]);
    expect(result).toContain("> This  has   extra    spaces.");
  });

  test("skips empty highlight text", () => {
    const md = "Some content.";
    const hl = makeHighlight({ text: "" });
    expect(insertHighlights(md, [hl])).toBe(md);
  });

  test("sorts highlights by location", () => {
    const md = "First.\n\nSecond.\n\nThird.";
    const h1 = makeHighlight({ id: 1, text: "Third", location: 200 });
    const h2 = makeHighlight({ id: 2, text: "First", location: 0 });
    const result = insertHighlights(md, [h1, h2]);
    // Both should be blockquoted regardless of input order
    expect(result).toContain("> First.");
    expect(result).toContain("> Third.");
  });
});
