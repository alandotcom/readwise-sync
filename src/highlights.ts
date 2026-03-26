import type { V2Highlight } from "./types.ts";

function normalize(s: string): string {
  return s.replaceAll(/\s+/g, " ").trim().toLowerCase();
}

function appendUnmatched(result: string, unmatched: V2Highlight[]): string {
  if (unmatched.length === 0) return result;
  let out = result + "\n\n---\n\n## Highlights\n";
  for (const hl of unmatched) {
    out += `\n> ${hl.text}\n`;
    if (hl.note?.trim()) {
      out += `>\n> **Note:** ${hl.note.trim()}\n`;
    }
  }
  return out;
}

export function insertHighlights(markdown: string, highlights: V2Highlight[]): string {
  if (highlights.length === 0) return markdown;

  const sorted = highlights.toSorted((a, b) => a.location - b.location);

  let result = markdown;
  const unmatched: V2Highlight[] = [];

  for (const hl of sorted) {
    const hlNorm = normalize(hl.text);
    if (!hlNorm) continue;

    const paragraphs = result.split(/\n\n+/);
    let found = false;

    for (let i = 0; i < paragraphs.length; i++) {
      const para = paragraphs[i]!;
      const paraNorm = normalize(para);

      if (paraNorm.includes(hlNorm)) {
        const quoted = para
          .split("\n")
          .map((line) => `> ${line}`)
          .join("\n");

        const note = hl.note?.trim();
        paragraphs[i] = note ? `${quoted}\n>\n> **Note:** ${note}` : quoted;
        found = true;
        break;
      }
    }

    if (found) {
      result = paragraphs.join("\n\n");
    } else {
      unmatched.push(hl);
    }
  }

  return appendUnmatched(result, unmatched);
}
