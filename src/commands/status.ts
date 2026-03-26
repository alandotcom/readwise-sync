import type { StatusCommand } from "../types.ts";
import { openSyncDb, getMeta, countDocs, countHighlights } from "../sync-db.ts";

export function runStatus(config: StatusCommand) {
  const { outputDir, dbPath } = config;

  const dbFile = Bun.file(dbPath);
  if (dbFile.size === 0) {
    console.log(`No sync database found at ${dbPath}`);
    console.log(`Run 'readwise-sync sync' to start.`);
    return;
  }

  const db = openSyncDb(dbPath);

  const lastSync = getMeta(db, "last_sync");
  const docs = countDocs(db);
  const highlights = countHighlights(db);

  db.close();

  console.log(`Output:     ${outputDir}`);
  console.log(`Database:   ${dbPath}`);
  console.log(`Last sync:  ${lastSync || "never"}`);
  console.log(`Documents:  ${docs} tracked`);
  console.log(`Highlights: ${highlights} stored`);
}
