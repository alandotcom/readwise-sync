import { join } from "path";

export interface CliConfig {
  token: string;
  dryRun: boolean;
  limit: number;
  outputDir: string;
  dbPath: string;
}

export function parseCliArgs(
  argv: string[],
  env: Record<string, string | undefined>,
  scriptDir: string,
): CliConfig {
  const token = env.READWISE_API_KEY;
  if (!token) {
    throw new Error(
      "READWISE_API_KEY is required in .env\nGet your token at https://readwise.io/access_token",
    );
  }

  const dryRun = argv.includes("--dry-run");

  const limitIdx = argv.indexOf("--limit");
  const limit = limitIdx !== -1 ? parseInt(argv[limitIdx + 1]!, 10) : Infinity;

  // First positional arg that isn't a flag or a flag's value
  const skip = new Set<number>();
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--limit") {
      skip.add(i);
      skip.add(i + 1);
      i++;
    } else if (argv[i]!.startsWith("--")) {
      skip.add(i);
    }
  }
  let outputDir: string | undefined;
  for (let i = 2; i < argv.length; i++) {
    if (!skip.has(i)) {
      outputDir = argv[i]!;
      break;
    }
  }
  outputDir = outputDir || env.READWISE_DIR || join(scriptDir, "articles");

  return {
    token,
    dryRun,
    limit,
    outputDir,
    dbPath: join(outputDir, ".sync.sqlite"),
  };
}
