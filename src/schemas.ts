import { z } from "zod";

// --- API response schemas ---

export const ReaderDocumentSchema = z.object({
  id: z.string(),
  url: z.string(),
  source_url: z.string(),
  title: z.string(),
  author: z.string(),
  source: z.string(),
  category: z.string(),
  location: z.string(),
  tags: z.record(z.string(), z.unknown()),
  site_name: z.string(),
  word_count: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
  published_date: z.string().nullable(),
  summary: z.string(),
  notes: z.string(),
  parent_id: z.string().nullable(),
  reading_progress: z.number(),
  saved_at: z.string(),
  html_content: z.string().optional(),
});

export const V2HighlightSchema = z.object({
  id: z.number(),
  text: z.string(),
  note: z.string(),
  location: z.number(),
  location_type: z.string(),
  highlighted_at: z.string(),
  url: z.string().nullable(),
  color: z.string(),
  tags: z.array(z.object({ name: z.string() })),
});

export const V2BookExportSchema = z.object({
  user_book_id: z.number(),
  title: z.string(),
  author: z.string(),
  readable_title: z.string(),
  source: z.string(),
  source_url: z.string(),
  unique_url: z.string(),
  category: z.string(),
  document_note: z.string(),
  highlights: z.array(V2HighlightSchema),
});

export const DocumentListResponseSchema = z.object({
  results: z.array(ReaderDocumentSchema),
  nextPageCursor: z.string().nullable(),
});

export const HighlightExportResponseSchema = z.object({
  results: z.array(V2BookExportSchema),
  nextPageCursor: z.string().nullable(),
});

// --- CLI config schemas ---

const GlobalOptionsSchema = z.object({
  outputDir: z.string(),
  dbPath: z.string(),
  token: z.string(),
});

const LimitSchema = z.custom<number>((val) => typeof val === "number");

export const SyncCommandSchema = GlobalOptionsSchema.extend({
  command: z.literal("sync"),
  dryRun: z.boolean(),
  limit: LimitSchema,
  full: z.boolean(),
  noIndex: z.boolean(),
});

export const StatusCommandSchema = GlobalOptionsSchema.extend({
  command: z.literal("status"),
});

export const IndexCommandSchema = GlobalOptionsSchema.extend({
  command: z.literal("index"),
});

export const ResetCommandSchema = GlobalOptionsSchema.extend({
  command: z.literal("reset"),
  hard: z.boolean(),
});

export const HelpCommandSchema = z.object({
  command: z.literal("help"),
  subcommand: z.string().optional(),
});

export const VersionCommandSchema = z.object({
  command: z.literal("version"),
});

export const CliConfigSchema = z.union([
  SyncCommandSchema,
  StatusCommandSchema,
  IndexCommandSchema,
  ResetCommandSchema,
  HelpCommandSchema,
  VersionCommandSchema,
]);
