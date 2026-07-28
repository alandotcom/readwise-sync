import { homedir } from "os";
import { join } from "path";

export const VERSION = "0.1.0";
export const API_V3 = "https://readwise.io/api/v3";
export const API_V2 = "https://readwise.io/api/v2";
export const LOCATIONS = ["new", "archive"] as const;
export const READER_DB_DIR = join(homedir(), "Library/Application Support/io.readwise.read");

// Everything sync produces lives here. This is deliberately not configurable —
// one fixed location means no flag, env var, or positional argument can send
// articles somewhere unexpected.
const OUTPUT_DIR_NAME = "Readwise";
export const OUTPUT_DIR = join(homedir(), OUTPUT_DIR_NAME);
export const SYNC_DB_PATH = join(OUTPUT_DIR, ".sync.sqlite");

// Help text uses this instead of the absolute path so output stays identical
// across machines (and so snapshot tests don't encode one user's home dir).
export const OUTPUT_DIR_DISPLAY = `~/${OUTPUT_DIR_NAME}`;
