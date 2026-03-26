import { test, expect, describe } from "bun:test";
import { buildMarkdown } from "../src/markdown.ts";
import type { ReaderDocument } from "../src/types.ts";

function makeDoc(overrides: Partial<ReaderDocument> = {}): ReaderDocument {
  return {
    id: "abc12345-6789",
    url: "https://readwise.io/reader/abc",
    source_url: "https://example.com/article",
    title: "Test Article",
    author: "Jane Doe",
    source: "web",
    category: "article",
    location: "archive",
    tags: {},
    site_name: "Example Blog",
    word_count: 500,
    created_at: "2025-01-15T10:00:00Z",
    updated_at: "2025-01-16T12:00:00Z",
    published_date: "2025-01-10",
    summary: "A test article summary.",
    notes: "",
    parent_id: null,
    reading_progress: 1,
    saved_at: "2025-01-15T10:00:00Z",
    ...overrides,
  };
}

describe("buildMarkdown", () => {
  test("renders title and metadata", () => {
    const md = buildMarkdown(makeDoc(), []);
    expect(md).toStartWith("# Test Article\n\n");
    expect(md).toContain("**Author:** Jane Doe");
    expect(md).toContain("**Source:** Example Blog");
    expect(md).toContain("**URL:** https://example.com/article");
    expect(md).toContain("**Readwise:** https://readwise.io/reader/abc");
    expect(md).toContain("**Published:** 2025-01-10");
    expect(md).toContain("**Saved:** 2025-01-15");
    expect(md).toContain("**Word count:** 500");
  });

  test("renders tags", () => {
    const md = buildMarkdown(makeDoc({ tags: { ai: {}, ml: {} } }), []);
    expect(md).toContain("**Tags:** ai, ml");
  });

  test("renders notes", () => {
    const md = buildMarkdown(makeDoc({ notes: "My note" }), []);
    expect(md).toContain("**Note:** My note");
  });

  test("converts html_content to markdown", () => {
    const doc = makeDoc({ html_content: "<p>Hello <strong>world</strong></p>" });
    const md = buildMarkdown(doc, []);
    expect(md).toContain("Hello **world**");
  });

  test("falls back to summary when no html_content", () => {
    const doc = makeDoc({ html_content: undefined, summary: "A brief summary." });
    const md = buildMarkdown(doc, []);
    expect(md).toContain("A brief summary.");
  });

  test("shows placeholder when no content at all", () => {
    const doc = makeDoc({ html_content: undefined, summary: "" });
    const md = buildMarkdown(doc, []);
    expect(md).toContain("*No content available.*");
  });

  test("snapshot: real chrome devtools article with metadata", async () => {
    const html = await Bun.file(
      "test/snapshots/chrome-devtools-mcp-debug-your-browser-session.html",
    ).text();
    const meta = await Bun.file(
      "test/snapshots/chrome-devtools-mcp-debug-your-browser-session.meta.json",
    ).json();
    const doc = makeDoc({
      ...meta,
      html_content: html,
    });
    expect(buildMarkdown(doc, [])).toMatchSnapshot();
  });
});
