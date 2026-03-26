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

export function convertHtml(html: string): string {
  return stripLeadingCruft(htmlToMarkdown(html));
}
