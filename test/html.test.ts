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
});
