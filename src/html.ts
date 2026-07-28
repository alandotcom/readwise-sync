import { htmlToMarkdown } from "@mdream/js";

const LEADING_CRUFT = [
  /^Listen distraction-free on Substack\n*/,
  /^Open in app\s*Listen via\.\.\.\n*/,
  /^Open in app\n*/,
  /^Share this post\n*/,
  /^Share\n*/,
];

export function stripLeadingCruft(md: string): string {
  let result = md;
  let changed = true;
  while (changed) {
    changed = false;
    for (const pattern of LEADING_CRUFT) {
      const stripped = result.replace(pattern, "");
      if (stripped !== result) {
        result = stripped;
        changed = true;
      }
    }
    result = result.replace(/^\n+/, "");
  }
  return result;
}

const TABLE_SECTION_TAG = /<(?:tr|td|th|thead|tbody|tfoot)[\s>]/i;
const TABLE_OPEN_TAG = /<table[\s>]/i;

/**
 * Wrap orphan table fragments in <table> so @mdream/js doesn't crash.
 *
 * Reader clips some pages (Hacker News especially) partway into a table, so the
 * markup arrives starting at a bare <tr> or <td> with its opening <table> lost.
 * mdream then reads the enclosing table's column alignments, finds no table,
 * and throws on `alignments.length`.
 *
 * Testing for "no <table> anywhere" is not enough: a clipped page can still
 * contain perfectly balanced tables further down. What matters is whether a row
 * or cell shows up *before* any table opens.
 */
function wrapOrphanTableFragments(html: string): string {
  const section = html.search(TABLE_SECTION_TAG);
  if (section === -1) return html;
  const table = html.search(TABLE_OPEN_TAG);
  if (table === -1 || section < table) return `<table>${html}</table>`;
  return html;
}

export function convertHtml(html: string): string {
  return stripLeadingCruft(htmlToMarkdown(wrapOrphanTableFragments(html)));
}
