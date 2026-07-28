import { utimes } from "fs/promises";

/**
 * The calendar date rendered as `**Saved:**` in the markdown.
 *
 * Takes the UTC portion of the timestamp. Both the markdown and the file's
 * mtime are derived from this one string so they can never disagree — stamping
 * the raw instant instead would show the previous day in Finder for anything
 * saved between midnight and morning UTC.
 */
export function savedCalendarDate(savedAt?: string | null, createdAt?: string | null): string {
  return savedAt?.split("T")[0] || createdAt?.split("T")[0] || "";
}

/**
 * Parse the date an article was saved to Readwise.
 *
 * Accepts both shapes we deal with: the full ISO timestamp that comes back on a
 * document (`saved_at`), and the bare `YYYY-MM-DD` written into the markdown
 * `**Saved:**` line. Returns null for anything unparseable so callers can skip
 * the file rather than stamping it with an epoch date.
 */
export function parseSavedDate(savedAt: string | null | undefined): Date | null {
  if (!savedAt) return null;
  const trimmed = savedAt.trim();
  if (!trimmed) return null;
  // A bare date parses as UTC midnight, which would shift a day backwards in
  // western timezones. Pin it to local noon so the calendar date survives.
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T12:00:00` : trimmed;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Set a file's modified time to when the article was saved to Readwise, so
 * sorting by date reflects the order things entered the reading queue instead
 * of whenever sync last rewrote the file.
 */
export async function stampSavedDate(
  filepath: string,
  savedAt: string | null | undefined,
): Promise<void> {
  const date = parseSavedDate(savedAt);
  if (!date) return;
  await utimes(filepath, date, date);
}
