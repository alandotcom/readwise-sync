import { join } from "path";
import type { SyncCommand, ReaderDocument, V2Highlight } from "../types.ts";
import { fetchDocuments, fetchDocumentById, fetchHighlights } from "../api.ts";
import { fetchLocalDocuments, fetchLocalHighlights } from "../local.ts";
import { READER_DB_DIR } from "../config.ts";
import {
  openSyncDb,
  getMeta,
  setMeta,
  getDoc,
  upsertDoc,
  getHighlights,
  mergeHighlightsToDb,
  countDocs,
} from "../sync-db.ts";
import { buildMarkdown } from "../markdown.ts";
import { slugify } from "../slugify.ts";
import { savedCalendarDate, stampSavedDate } from "../file-dates.ts";

function localDbExists(dir: string): Promise<boolean> {
  return Bun.file(join(dir, "reader.sqlite")).exists();
}

async function docHasExpectedReadwiseUrl(filepath: string, readwiseUrl: string): Promise<boolean> {
  const file = Bun.file(filepath);
  if (!(await file.exists())) return false;
  const current = await file.text();
  return current.includes(`**Readwise:** ${readwiseUrl}`);
}

export async function runSync(config: SyncCommand) {
  const { token, dryRun, limit, outputDir, dbPath, full, readerDbDir } = config;
  const local = config.local || (await localDbExists(readerDbDir ?? READER_DB_DIR));

  if (dryRun) console.log("=== DRY RUN — no files will be written ===\n");

  console.log(`Readwise → Markdown sync`);
  console.log(`Output: ${outputDir}\n`);

  if (!dryRun) {
    await Bun.$`mkdir -p ${outputDir}`;
  }

  const syncDb = openSyncDb(dbPath);

  const updatedAfter = full ? undefined : (getMeta(syncDb, "last_sync") ?? undefined);
  if (full) {
    console.log(`Full sync (--full flag)\n`);
  } else if (updatedAfter) {
    console.log(`Incremental sync since ${updatedAfter}\n`);
  } else {
    console.log(`First run — full sync\n`);
  }

  let docs: ReaderDocument[];
  let freshHighlights: Map<string, V2Highlight[]>;

  if (local) {
    const readerDir = readerDbDir ?? READER_DB_DIR;
    console.log(`Reading from local Reader DB: ${readerDir}\n`);
    docs = fetchLocalDocuments(readerDir, updatedAfter, limit === Infinity ? undefined : limit);
    console.log(`\nFound ${docs.length} articles\n`);

    if (docs.length === 0) {
      console.log("Nothing to sync.");
      if (!dryRun) setMeta(syncDb, "last_sync", new Date().toISOString());
      syncDb.close();
      return;
    }

    const articleIds = new Set(docs.map((d) => d.id));
    freshHighlights = fetchLocalHighlights(readerDir, updatedAfter, articleIds);
  } else {
    if (!token) {
      throw new Error(
        "READWISE_API_KEY is required in .env (or use --local for local Reader app)\nGet your token at https://readwise.io/access_token",
      );
    }
    docs = await fetchDocuments(token, updatedAfter, limit);
    console.log(`\nFetched ${docs.length} articles\n`);

    if (docs.length === 0) {
      console.log("Nothing to sync.");
      if (!dryRun) setMeta(syncDb, "last_sync", new Date().toISOString());
      syncDb.close();
      return;
    }

    const docSourceUrls = new Set(docs.map((d) => d.source_url).filter(Boolean));
    freshHighlights = await fetchHighlights(token, updatedAfter, docSourceUrls);
  }

  // In local mode, backfill content from the API for docs missing HTML
  if (local && token) {
    const missing = docs.filter((d) => !d.html_content);
    if (missing.length > 0) {
      console.log(`Fetching ${missing.length} article(s) missing from local cache via API...`);
      for (const doc of missing) {
        const fetched = await fetchDocumentById(token, doc.id);
        if (fetched?.html_content) {
          doc.html_content = fetched.html_content;
          console.log(`  ✓ ${doc.title}`);
        }
      }
    }
  }

  if (!dryRun) {
    mergeHighlightsToDb(syncDb, freshHighlights);
  }
  console.log();

  let written = 0;
  let skipped = 0;

  for (const doc of docs) {
    if (doc.parent_id !== null) continue;

    const highlights = getHighlights(syncDb, doc.source_url);

    const slug = slugify(doc.title || "untitled");
    const shortId = doc.id.slice(0, 8);
    const filename = `${slug}-${shortId}.md`;

    const existing = getDoc(syncDb, doc.id);
    if (
      existing &&
      existing.updated_at === doc.updated_at &&
      !freshHighlights.has(doc.source_url)
    ) {
      const filepath = join(outputDir, existing.filename);
      if (doc.url && (await docHasExpectedReadwiseUrl(filepath, doc.url))) {
        skipped++;
        continue;
      }
    }

    const markdown = buildMarkdown(doc, highlights);
    const filepath = join(outputDir, filename);

    if (dryRun) {
      const hlCount = highlights.length;
      const size = new Blob([markdown]).size;
      console.log(`  [dry] ${filename} (${(size / 1024).toFixed(1)}KB, ${hlCount} highlights)`);
    } else {
      if (existing && existing.filename !== filename) {
        const oldFile = Bun.file(join(outputDir, existing.filename));
        if (await oldFile.exists()) {
          await Bun.$`rm ${join(outputDir, existing.filename)}`;
          console.log(`  Renamed: ${existing.filename} → ${filename}`);
        }
      }

      await Bun.write(filepath, markdown);
      await stampSavedDate(filepath, savedCalendarDate(doc.saved_at, doc.created_at));
      console.log(
        `  ✓ ${filename}${highlights.length > 0 ? ` (${highlights.length} highlights)` : ""}`,
      );
    }

    if (!dryRun) {
      upsertDoc(syncDb, doc.id, filename, doc.updated_at);
    }
    written++;
  }

  if (!dryRun) {
    setMeta(syncDb, "last_sync", new Date().toISOString());
  }

  const totalDocs = countDocs(syncDb);
  syncDb.close();

  console.log(`\nDone: ${written} written, ${skipped} unchanged`);
  console.log(`Total documents tracked: ${totalDocs}`);
}
