import { Database } from "bun:sqlite";
import type { V2Highlight } from "./types.ts";

export function openSyncDb(path: string): Database {
  const db = new Database(path, { create: true });
  db.run("PRAGMA journal_mode = WAL");
  db.run(`CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS docs (
    doc_id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS highlights (
    source_url TEXT NOT NULL,
    highlight_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    location INTEGER NOT NULL DEFAULT 0,
    location_type TEXT NOT NULL DEFAULT '',
    highlighted_at TEXT NOT NULL DEFAULT '',
    url TEXT,
    color TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '[]',
    PRIMARY KEY (source_url, highlight_id)
  )`);
  return db;
}

export function getMeta(db: Database, key: string): string | null {
  const row = db.query("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | null;
  return row?.value ?? null;
}

export function setMeta(db: Database, key: string, value: string): void {
  db.run("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", [key, value]);
}

export function getDoc(
  db: Database,
  docId: string,
): { filename: string; updated_at: string } | null {
  return db.query("SELECT filename, updated_at FROM docs WHERE doc_id = ?").get(docId) as {
    filename: string;
    updated_at: string;
  } | null;
}

export function upsertDoc(db: Database, docId: string, filename: string, updatedAt: string): void {
  db.run("INSERT OR REPLACE INTO docs (doc_id, filename, updated_at) VALUES (?, ?, ?)", [
    docId,
    filename,
    updatedAt,
  ]);
}

export function getHighlights(db: Database, sourceUrl: string): V2Highlight[] {
  const rows = db
    .query(
      "SELECT highlight_id, text, note, location, location_type, highlighted_at, url, color, tags FROM highlights WHERE source_url = ?",
    )
    .all(sourceUrl) as Array<{
    highlight_id: number;
    text: string;
    note: string;
    location: number;
    location_type: string;
    highlighted_at: string;
    url: string | null;
    color: string;
    tags: string;
  }>;
  return rows.map((r) => ({
    id: r.highlight_id,
    text: r.text,
    note: r.note,
    location: r.location,
    location_type: r.location_type,
    highlighted_at: r.highlighted_at,
    url: r.url,
    color: r.color,
    tags: JSON.parse(r.tags),
  }));
}

export function upsertHighlights(db: Database, sourceUrl: string, highlights: V2Highlight[]): void {
  db.run("DELETE FROM highlights WHERE source_url = ?", [sourceUrl]);
  const insert = db.prepare(
    "INSERT INTO highlights (source_url, highlight_id, text, note, location, location_type, highlighted_at, url, color, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const tx = db.transaction(() => {
    for (const hl of highlights) {
      insert.run(
        sourceUrl,
        hl.id,
        hl.text,
        hl.note ?? "",
        hl.location,
        hl.location_type,
        hl.highlighted_at,
        hl.url,
        hl.color,
        JSON.stringify(hl.tags),
      );
    }
  });
  tx();
}

export function mergeHighlightsToDb(db: Database, fresh: Map<string, V2Highlight[]>): void {
  for (const [url, highlights] of fresh) {
    upsertHighlights(db, url, highlights);
  }
}

export function countDocs(db: Database): number {
  return (db.query("SELECT count(*) as n FROM docs").get() as { n: number }).n;
}

export function countHighlights(db: Database): number {
  return (db.query("SELECT count(*) as n FROM highlights").get() as { n: number }).n;
}
