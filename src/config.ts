import { homedir } from "os";
import { join } from "path";

export const VERSION = "0.1.0";
export const API_V3 = "https://readwise.io/api/v3";
export const API_V2 = "https://readwise.io/api/v2";
export const LOCATIONS = ["new", "archive"] as const;
export const QMD_COLLECTION = "readwise";
export const QMD_CONTEXT = "Articles and highlights saved in Readwise Reader";
export const QMD_DB_PATH = join(homedir(), ".cache/qmd/index.sqlite");
export const READER_DB_DIR = join(homedir(), "Library/Application Support/io.readwise.read");
