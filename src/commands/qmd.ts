import { createStore } from "@tobilu/qmd";
import { QMD_DB_PATH } from "../config.ts";
import type { QmdEmbedCommand, QmdStatusCommand } from "../types.ts";

export async function runQmdEmbed(config: QmdEmbedCommand) {
  const store = await createStore({ dbPath: QMD_DB_PATH });
  try {
    const status = await store.getStatus();
    if (!config.force && status.needsEmbedding === 0) {
      console.log(`All documents already embedded.`);
      return;
    }

    const count = config.force ? status.totalDocuments : status.needsEmbedding;
    console.log(`Embedding ${count} documents...`);

    const result = await store.embed({
      force: config.force,
      onProgress: ({ chunksEmbedded, totalChunks }) => {
        if (chunksEmbedded % 100 === 0 || chunksEmbedded === totalChunks) {
          const pct = totalChunks > 0 ? Math.round((chunksEmbedded / totalChunks) * 100) : 100;
          console.log(`  ${chunksEmbedded}/${totalChunks} chunks (${pct}%)`);
        }
      },
    });

    console.log(
      `  Embedded: ${result.chunksEmbedded} chunks across ${result.docsProcessed} docs in ${(result.durationMs / 1000).toFixed(1)}s`,
    );
    if (result.errors > 0) {
      console.log(`  Errors: ${result.errors}`);
    }
  } finally {
    await store.close();
  }
}

export async function runQmdStatus(_config: QmdStatusCommand) {
  const store = await createStore({ dbPath: QMD_DB_PATH });
  try {
    const status = await store.getStatus();
    const health = await store.getIndexHealth();

    console.log(`QMD Index Status`);
    console.log(`  Documents:       ${status.totalDocuments}`);
    console.log(`  Needs embedding: ${status.needsEmbedding}`);
    console.log(`  Vector index:    ${status.hasVectorIndex ? "yes" : "no"}`);
    if (health.daysStale !== null) {
      console.log(
        `  Last embedded:   ${health.daysStale === 0 ? "today" : `${health.daysStale}d ago`}`,
      );
    }
    if (status.collections.length > 0) {
      console.log(`  Collections:`);
      for (const col of status.collections) {
        console.log(`    ${col.name}: ${col.documents} docs${col.path ? ` (${col.path})` : ""}`);
      }
    }
  } finally {
    await store.close();
  }
}
