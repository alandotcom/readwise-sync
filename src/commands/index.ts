import { join } from "path";
import { homedir } from "os";
import { createStore } from "@tobilu/qmd";
import { QMD_COLLECTION, QMD_CONTEXT } from "../config.ts";

export async function runIndex(config: { outputDir: string }) {
  console.log(`\nIndexing into qmd...`);
  const dbPath = join(homedir(), ".cache/qmd/index.sqlite");
  const store = await createStore({ dbPath });

  await store.addCollection(QMD_COLLECTION, {
    path: config.outputDir,
    pattern: "**/*.md",
  });
  await store.addContext(QMD_COLLECTION, "/", QMD_CONTEXT);

  const result = await store.update({
    collections: [QMD_COLLECTION],
    onProgress: ({ current, total, file }) => {
      if (current % 20 === 0 || current === total) {
        console.log(`  ${current}/${total} ${file}`);
      }
    },
  });

  console.log(
    `  Indexed: ${result.indexed} new, ${result.updated} updated, ${result.removed} removed`,
  );
  await store.close();
}
