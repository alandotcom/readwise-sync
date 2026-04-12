import type { ReaderDocument, V2Highlight } from "./types.ts";
import { DocumentListResponseSchema, HighlightExportResponseSchema } from "./schemas.ts";
import { API_V3, API_V2, LOCATIONS } from "./config.ts";
import { canonicalReadwiseUrl } from "./readwise-url.ts";

function normalizeDocument(doc: ReaderDocument): ReaderDocument {
  return { ...doc, url: canonicalReadwiseUrl(doc.id, doc.url) };
}

async function apiFetch(url: string, token: string, retries = 3): Promise<Response> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const res = await fetch(url, {
      headers: { Authorization: `Token ${token}` },
    });

    if (res.status === 429) {
      const wait = parseInt(res.headers.get("Retry-After") || "30", 10);
      console.log(`  Rate limited, waiting ${wait}s...`);
      await Bun.sleep(wait * 1000);
      continue;
    }

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`API ${res.status}: ${body}`);
    }

    return res;
  }
  throw new Error("Max retries exceeded");
}

/** Fetch a single document by ID with HTML content. Returns null if not found. */
export async function fetchDocumentById(
  token: string,
  docId: string,
): Promise<ReaderDocument | null> {
  const params = new URLSearchParams({ id: docId, withHtmlContent: "true" });
  const res = await apiFetch(`${API_V3}/list/?${params}`, token);
  const data = DocumentListResponseSchema.parse(await res.json());
  return data.results[0] ? normalizeDocument(data.results[0]) : null;
}

export async function fetchDocuments(
  token: string,
  updatedAfter?: string,
  limit = Infinity,
): Promise<ReaderDocument[]> {
  const allDocs: ReaderDocument[] = [];

  for (const location of LOCATIONS) {
    let cursor: string | null = null;
    let page = 0;

    while (true) {
      const params = new URLSearchParams();
      params.set("location", location);
      params.set("category", "article");
      params.set("withHtmlContent", "true");
      if (cursor) params.set("pageCursor", cursor);
      if (updatedAfter) params.set("updatedAfter", updatedAfter);

      page++;
      console.log(`Fetching ${location} articles (page ${page})...`);

      const res = await apiFetch(`${API_V3}/list/?${params}`, token);
      const data = DocumentListResponseSchema.parse(await res.json());

      const articles = data.results.filter((d) => d.parent_id === null).map(normalizeDocument);
      allDocs.push(...articles);
      console.log(`  Got ${articles.length} articles (${allDocs.length} total)`);

      if (allDocs.length >= limit) {
        allDocs.length = limit;
        console.log(`  Reached --limit ${limit}, stopping.`);
        break;
      }

      cursor = data.nextPageCursor;
      if (!cursor) break;

      // v3 list endpoint is rate-limited to 20/min
      await Bun.sleep(3200);
    }

    if (allDocs.length >= limit) break;
  }

  return allDocs;
}

export async function fetchHighlights(
  token: string,
  updatedAfter?: string,
  sourceUrls?: Set<string>,
): Promise<Map<string, V2Highlight[]>> {
  const bySourceUrl = new Map<string, V2Highlight[]>();
  let page = 0;
  let cursor: string | null = null;

  while (true) {
    const params = new URLSearchParams();
    if (updatedAfter) params.set("updatedAfter", updatedAfter);
    if (cursor) params.set("pageCursor", cursor);

    page++;
    console.log(`Fetching highlights (page ${page})...`);

    const res = await apiFetch(`${API_V2}/export/?${params}`, token);
    const data = HighlightExportResponseSchema.parse(await res.json());

    for (const book of data.results) {
      if (!book.source_url || book.highlights.length === 0) continue;
      if (sourceUrls && !sourceUrls.has(book.source_url)) continue;
      bySourceUrl.set(book.source_url, book.highlights);
    }

    cursor = data.nextPageCursor;
    if (!cursor) break;

    await Bun.sleep(3200);
  }

  console.log(`  Highlights for ${bySourceUrl.size} sources`);
  return bySourceUrl;
}
