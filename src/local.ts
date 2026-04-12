/**
 * Reads articles and highlights from the locally installed Readwise Reader
 * macOS app's SQLite databases. Returns the same types as api.ts so the
 * sync command doesn't need to know the data source.
 *
 * Two databases are read (both in read-only mode):
 *   reader.sqlite                          — documents (articles + highlights)
 *   store__documentContent.cache.sqlite    — HTML content cache
 */

import { Database } from "bun:sqlite";
import { join } from "path";
import type { ReaderDocument, V2Highlight } from "./types.ts";
import { canonicalReadwiseUrl } from "./readwise-url.ts";

// --- Helpers (exported for testing) ---

export function msToIso(ms: number | string): string {
  const n = typeof ms === "string" ? Number(ms) : ms;
  if (Number.isNaN(n)) return new Date(0).toISOString();
  return new Date(n).toISOString();
}

export function msToDateStr(ms: number | string): string | null {
  const n = typeof ms === "string" ? Number(ms) : ms;
  if (!n || n <= 0) return null;
  return new Date(n).toISOString().split("T")[0]!;
}

/** Convert a string ULID to a stable numeric ID for the sync DB. */
export function stableNumericId(id: string): number {
  // Use Bun's built-in hash (Wyhash) for speed and low collision rate.
  // Mask to Number.MAX_SAFE_INTEGER to stay within SQLite INTEGER range.
  return Number(BigInt(Bun.hash(id)) & BigInt(Number.MAX_SAFE_INTEGER));
}

// --- Row mapping ---

interface LocalArticleData {
  id: string;
  url: string;
  title: string;
  author?: string;
  source?: string;
  category: string;
  triage_status?: string;
  tags?: Record<string, unknown>;
  site_name?: string;
  word_count?: number;
  saved_at?: number | string;
  updated?: number | string;
  published_date?: number | string;
  summary?: string;
  notes?: string;
  parsed_doc_id?: number;
  reading_progress?: number;
}

interface LocalHighlightData {
  id: string;
  parent: string;
  text?: string;
  content?: string;
  note?: string;
  offset?: number;
  color?: string;
  tags?: Record<string, unknown>;
  saved_at?: number;
  highlighted_at?: string;
}

export function mapArticleRow(data: LocalArticleData, html?: string): ReaderDocument {
  const savedAt = data.saved_at ? msToIso(data.saved_at) : new Date().toISOString();
  const updatedAt = data.updated ? msToIso(data.updated) : savedAt;
  return {
    id: data.id,
    url: canonicalReadwiseUrl(data.id),
    source_url: data.url ?? "",
    title: data.title ?? "",
    author: data.author ?? "",
    source: data.source ?? "",
    category: data.category ?? "article",
    location: data.triage_status ?? "new",
    tags: (data.tags ?? {}) as Record<string, unknown>,
    site_name: data.site_name ?? "",
    word_count: data.word_count ?? 0,
    created_at: savedAt,
    updated_at: updatedAt,
    published_date: data.published_date ? msToDateStr(data.published_date) : null,
    summary: data.summary ?? "",
    notes: data.notes ?? "",
    parent_id: null,
    reading_progress: data.reading_progress ?? 0,
    saved_at: savedAt,
    html_content: html,
  };
}

export function mapHighlightRow(data: LocalHighlightData): V2Highlight {
  const savedIso = data.saved_at ? msToIso(data.saved_at) : "";
  return {
    id: stableNumericId(data.id),
    text: data.text ?? data.content ?? "",
    note: data.note ?? "",
    location: data.offset ?? 0,
    location_type: "offset",
    highlighted_at: data.highlighted_at ?? savedIso,
    url: null,
    color: data.color ?? "yellow",
    tags: Object.keys(data.tags ?? {}).map((name) => ({ name })),
  };
}

// --- Database access ---

function openReadOnly(path: string): Database {
  // Don't use { readonly: true } — bun:sqlite's readonly mode can't read WAL
  // databases that another process (Reader app) has open. Opening without
  // readonly still allows concurrent reads safely.
  const db = new Database(path, { readwrite: true, create: false });
  db.run("PRAGMA query_only = ON");
  return db;
}

/** Batch-fetch HTML content from the content cache DB for the given parsed_doc_ids. */
function fetchHtmlContent(contentDb: Database, parsedIds: number[]): Map<number, string> {
  const htmlByParsedId = new Map<number, string>();
  const chunkSize = 500;
  for (let i = 0; i < parsedIds.length; i += chunkSize) {
    const chunk = parsedIds.slice(i, i + chunkSize);
    const placeholders = chunk.map(() => "?").join(",");
    const keys = chunk.map((id) => `item__${id}`);
    const rows = contentDb
      .query(
        `SELECT key, json_extract(value, '$.html') as html
         FROM keyvaluepairs WHERE key IN (${placeholders})`,
      )
      .all(...keys) as Array<{ key: string; html: string | null }>;
    for (const row of rows) {
      const id = parseInt(row.key.replace("item__", ""), 10);
      if (row.html) htmlByParsedId.set(id, row.html);
    }
  }
  return htmlByParsedId;
}

export function fetchLocalDocuments(
  readerDbDir: string,
  updatedAfter?: string,
  limit?: number,
): ReaderDocument[] {
  const readerDb = openReadOnly(join(readerDbDir, "reader.sqlite"));
  const contentDb = openReadOnly(join(readerDbDir, "store__documentContent.cache.sqlite"));

  try {
    // Build article query
    let sql = `SELECT id, json(data) as data FROM "documents-0"
      WHERE deleted = 0
        AND json_extract(data, '$.category') = 'article'
        AND json_extract(data, '$.parent') IS NULL`;
    const params: (number | string)[] = [];

    if (updatedAfter) {
      const afterMs = new Date(updatedAfter).getTime();
      sql += ` AND json_extract(data, '$.updated') > ?`;
      params.push(afterMs);
    }

    sql += ` ORDER BY json_extract(data, '$.updated') DESC`;

    if (limit) {
      sql += ` LIMIT ?`;
      params.push(limit);
    }

    const rows = readerDb.query(sql).all(...params) as Array<{
      id: string;
      data: string;
    }>;

    // Batch-fetch HTML content from the cache DB
    const parsedIds = rows
      .map((r) => (JSON.parse(r.data) as LocalArticleData).parsed_doc_id)
      .filter((id): id is number => id !== null && id !== undefined && id > 0);
    const htmlByParsedId =
      parsedIds.length > 0 ? fetchHtmlContent(contentDb, parsedIds) : new Map<number, string>();

    // Map rows to ReaderDocument
    return rows.map((r) => {
      const d = JSON.parse(r.data) as LocalArticleData;
      const html = d.parsed_doc_id ? htmlByParsedId.get(d.parsed_doc_id) : undefined;
      return mapArticleRow(d, html);
    });
  } finally {
    readerDb.close();
    contentDb.close();
  }
}

export function fetchLocalHighlights(
  readerDbDir: string,
  updatedAfter?: string,
  articleIds?: Set<string>,
): Map<string, V2Highlight[]> {
  const readerDb = openReadOnly(join(readerDbDir, "reader.sqlite"));

  try {
    let sql = `SELECT id, json(data) as data FROM "documents-0"
      WHERE deleted = 0
        AND json_extract(data, '$.category') = 'highlight'`;
    const params: (number | string)[] = [];

    if (updatedAfter) {
      const afterMs = new Date(updatedAfter).getTime();
      sql += ` AND json_extract(data, '$.updated') > ?`;
      params.push(afterMs);
    }

    const rows = readerDb.query(sql).all(...params) as Array<{
      id: string;
      data: string;
    }>;

    // Build a map of parent article ID → source_url
    const parentIds = new Set<string>();
    for (const row of rows) {
      const d = JSON.parse(row.data) as LocalHighlightData;
      if (d.parent) parentIds.add(d.parent);
    }

    const sourceUrlByArticleId = new Map<string, string>();
    if (parentIds.size > 0) {
      const idList = [...parentIds];
      const chunkSize = 500;
      for (let i = 0; i < idList.length; i += chunkSize) {
        const chunk = idList.slice(i, i + chunkSize);
        const placeholders = chunk.map(() => "?").join(",");
        const parentRows = readerDb
          .query(
            `SELECT id, json_extract(data, '$.url') as url
             FROM "documents-0" WHERE id IN (${placeholders})`,
          )
          .all(...chunk) as Array<{ id: string; url: string }>;
        for (const r of parentRows) {
          sourceUrlByArticleId.set(r.id, r.url);
        }
      }
    }

    // Group highlights by parent article's source_url
    const bySourceUrl = new Map<string, V2Highlight[]>();
    for (const row of rows) {
      const d = JSON.parse(row.data) as LocalHighlightData;
      const sourceUrl = d.parent ? sourceUrlByArticleId.get(d.parent) : undefined;
      if (!sourceUrl) continue;
      // If we have a set of article IDs, only include highlights for those articles
      if (articleIds && !articleIds.has(d.parent)) continue;

      const highlight = mapHighlightRow(d);
      const existing = bySourceUrl.get(sourceUrl) ?? [];
      existing.push(highlight);
      bySourceUrl.set(sourceUrl, existing);
    }

    console.log(`  Highlights for ${bySourceUrl.size} sources`);
    return bySourceUrl;
  } finally {
    readerDb.close();
  }
}
