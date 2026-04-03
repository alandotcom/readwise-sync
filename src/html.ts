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

const ORPHAN_TABLE_TAG = /<(?:tr|td|th|thead|tbody|tfoot)[\s>]/i;

/** Wrap orphan table fragments in <table> so @mdream/js doesn't crash. */
function wrapOrphanTableFragments(html: string): string {
  if (ORPHAN_TABLE_TAG.test(html) && !/<table[\s>]/i.test(html)) {
    return `<table>${html}</table>`;
  }
  return html;
}

export function convertHtml(html: string): string {
  return stripLeadingCruft(htmlToMarkdown(wrapOrphanTableFragments(html)));
}
