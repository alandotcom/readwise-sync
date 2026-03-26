import type { V2Highlight } from "./types.ts";

export function insertHighlights(markdown: string, highlights: V2Highlight[]): string {
  if (highlights.length === 0) return markdown;

  const sorted = [...highlights].sort((a, b) => a.location - b.location);
  const normalize = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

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

  if (unmatched.length > 0) {
    result += "\n\n---\n\n## Highlights\n";
    for (const hl of unmatched) {
      result += `\n> ${hl.text}\n`;
      if (hl.note?.trim()) {
        result += `>\n> **Note:** ${hl.note.trim()}\n`;
      }
    }
  }

  return result;
}
