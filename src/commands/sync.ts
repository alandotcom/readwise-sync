import { join } from "path";
import type { SyncCommand } from "../types.ts";
import { fetchDocuments, fetchHighlights } from "../api.ts";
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
import { runIndex } from "./index.ts";

export async function runSync(config: SyncCommand) {
  const { token, dryRun, limit, outputDir, dbPath, full, noIndex } = config;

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

  const docs = await fetchDocuments(token, updatedAfter, limit);
  console.log(`\nFetched ${docs.length} articles\n`);

  if (docs.length === 0) {
    console.log("Nothing to sync.");
    if (!dryRun) {
      setMeta(syncDb, "last_sync", new Date().toISOString());
    }
    syncDb.close();
    return;
  }

  const docSourceUrls = new Set(docs.map((d) => d.source_url).filter(Boolean));
  const freshHighlights = await fetchHighlights(token, updatedAfter, docSourceUrls);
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
      skipped++;
      continue;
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

  if (!dryRun && !noIndex && written > 0) {
    await runIndex(config);
  }
}
