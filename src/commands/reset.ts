import type { ResetCommand } from "../types.ts";
import { openSyncDb } from "../sync-db.ts";

export async function runReset(config: ResetCommand) {
  const { dbPath, hard } = config;

  if (hard) {
    const file = Bun.file(dbPath);
    if (await file.exists()) {
      await Bun.$`rm ${dbPath}`;
      console.log(`Deleted ${dbPath}`);
    } else {
      console.log(`No database found at ${dbPath}`);
    }
    return;
  }

  const db = openSyncDb(dbPath);
  db.run("DELETE FROM meta WHERE key = 'last_sync'");
  db.close();
  console.log(`Cleared last sync timestamp. Next sync will be a full fetch.`);
}
