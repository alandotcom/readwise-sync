import { test, expect, describe } from "bun:test";
import { stripLeadingCruft, convertHtml } from "../src/html.ts";

describe("stripLeadingCruft", () => {
  test("strips Substack listen line", () => {
    expect(stripLeadingCruft("Listen distraction-free on Substack\n\n## Title")).toBe("## Title");
  });

  test("strips Open in app line", () => {
    expect(stripLeadingCruft("Open in app\n\nContent")).toBe("Content");
  });

  test("strips Open in app with Listen via", () => {
    expect(stripLeadingCruft("Open in appListen via...\n\nContent")).toBe("Content");
  });

  test("strips Share this post", () => {
    expect(stripLeadingCruft("Share this post\n\nContent")).toBe("Content");
  });

  test("strips multiple cruft patterns stacked", () => {
    const input = "Listen distraction-free on Substack\nOpen in appListen via...\n\n## Title";
    expect(stripLeadingCruft(input)).toBe("## Title");
  });

  test("does not strip cruft in the middle", () => {
    const input = "## Title\n\nListen distraction-free on Substack\n\nContent";
    expect(stripLeadingCruft(input)).toBe(input);
  });

  test("passes through clean content unchanged", () => {
    const input = "## A Great Article\n\nSome content here.";
    expect(stripLeadingCruft(input)).toBe(input);
  });

  test("handles empty string", () => {
    expect(stripLeadingCruft("")).toBe("");
  });
});

describe("convertHtml", () => {
  test("converts basic paragraph", () => {
    expect(convertHtml("<p>Hello world</p>")).toBe("Hello world");
  });

  test("converts headings", () => {
    const html = "<h1>Title</h1><h2>Subtitle</h2><p>Body</p>";
    const md = convertHtml(html);
    expect(md).toContain("# Title");
    expect(md).toContain("## Subtitle");
    expect(md).toContain("Body");
  });

  test("converts links", () => {
    const md = convertHtml('<a href="https://example.com">click</a>');
    expect(md).toContain("[click](https://example.com)");
  });

  test("converts bold and italic", () => {
    const md = convertHtml("<strong>bold</strong> and <em>italic</em>");
    expect(md).toContain("**bold**");
    // mdream uses _italic_ style
    expect(md).toMatch(/[*_]italic[*_]/);
  });

  test("snapshot: haskellforall article", async () => {
    const html = await Bun.file("test/snapshots/a-sufficiently-detailed-spec-is-code.html").text();
    expect(convertHtml(html)).toMatchSnapshot();
  });

  test("snapshot: chrome devtools article", async () => {
    const html = await Bun.file(
      "test/snapshots/chrome-devtools-mcp-debug-your-browser-session.html",
    ).text();
    expect(convertHtml(html)).toMatchSnapshot();
  });

  test("snapshot: vercel agents.md article", async () => {
    const html = await Bun.file(
      "test/snapshots/agents-md-outperforms-skills-in-our-agent-evals.html",
    ).text();
    expect(convertHtml(html)).toMatchSnapshot();
  });

  test("handles orphan <tr> without <table> wrapper", () => {
    const html = '<tr><td colspan="2"></td><td>Content here<p>More content</p></td></tr>';
    const md = convertHtml(html);
    expect(md).toContain("Content here");
    expect(md).toContain("More content");
  });

  test("handles orphan <td> without <table> wrapper", () => {
    const html = "<td>Cell content</td><td>Another cell</td>";
    const md = convertHtml(html);
    expect(md).toContain("Cell content");
  });

  test("handles orphan <thead> without <table> wrapper", () => {
    const html = "<thead><tr><th>Header</th></tr></thead><tbody><tr><td>Data</td></tr></tbody>";
    const md = convertHtml(html);
    expect(md).toContain("Header");
    expect(md).toContain("Data");
  });

  test("handles an orphan <tr> that precedes a well-formed table", () => {
    // Reader clips Hacker News pages mid-table: the markup opens on a bare <tr>
    // whose <table> was cut off, but complete tables still follow. Checking only
    // for "no <table> anywhere" misses this and mdream throws on alignments.
    const html =
      "<tr><td>Clipped opening cell</td></tr>" +
      "<table><tbody><tr><td>Intact table cell</td></tr></tbody></table>";
    const md = convertHtml(html);
    expect(md).toContain("Clipped opening cell");
    expect(md).toContain("Intact table cell");
  });

  test("leaves a well-formed table alone", () => {
    const html = "<table><tbody><tr><td>Only cell</td></tr></tbody></table>";
    const md = convertHtml(html);
    expect(md).toContain("Only cell");
  });

  test("does not wrap normal HTML in <table>", () => {
    const html = "<p>Normal paragraph</p>";
    const md = convertHtml(html);
    expect(md).toBe("Normal paragraph");
  });
});
