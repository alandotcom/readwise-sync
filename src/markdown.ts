import type { ReaderDocument, V2Highlight } from "./types.ts";
import { convertHtml } from "./html.ts";
import { insertHighlights } from "./highlights.ts";
import { savedCalendarDate } from "./file-dates.ts";

export function buildMarkdown(doc: ReaderDocument, highlights: V2Highlight[]): string {
  const tags = Object.keys(doc.tags || {});

  let md = `# ${doc.title}\n\n`;

  const meta: string[] = [];
  if (doc.author) meta.push(`**Author:** ${doc.author}`);
  if (doc.site_name) meta.push(`**Source:** ${doc.site_name}`);
  if (doc.source_url) meta.push(`**URL:** ${doc.source_url}`);
  if (doc.url) meta.push(`**Readwise:** ${doc.url}`);
  if (doc.published_date) meta.push(`**Published:** ${doc.published_date}`);
  meta.push(`**Saved:** ${savedCalendarDate(doc.saved_at, doc.created_at)}`);
  if (tags.length > 0) meta.push(`**Tags:** ${tags.join(", ")}`);
  if (doc.word_count) meta.push(`**Word count:** ${doc.word_count.toLocaleString()}`);
  if (doc.notes?.trim()) meta.push(`**Note:** ${doc.notes.trim()}`);

  md += meta.join("  \n") + "\n\n---\n\n";

  if (doc.html_content) {
    let content = convertHtml(doc.html_content);
    content = insertHighlights(content, highlights);
    md += content;
  } else if (doc.summary) {
    md += doc.summary;
  } else {
    md += "*No content available.*";
  }

  return md;
}
