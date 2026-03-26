import type { z } from "zod";
import type {
  ReaderDocumentSchema,
  V2HighlightSchema,
  V2BookExportSchema,
  CliConfigSchema,
  SyncCommandSchema,
  StatusCommandSchema,
  IndexCommandSchema,
  ResetCommandSchema,
  HelpCommandSchema,
  VersionCommandSchema,
} from "./schemas.ts";

export type ReaderDocument = z.infer<typeof ReaderDocumentSchema>;
export type V2Highlight = z.infer<typeof V2HighlightSchema>;
export type V2BookExport = z.infer<typeof V2BookExportSchema>;

export type CliConfig = z.infer<typeof CliConfigSchema>;
export type SyncCommand = z.infer<typeof SyncCommandSchema>;
export type StatusCommand = z.infer<typeof StatusCommandSchema>;
export type IndexCommand = z.infer<typeof IndexCommandSchema>;
export type ResetCommand = z.infer<typeof ResetCommandSchema>;
export type HelpCommand = z.infer<typeof HelpCommandSchema>;
export type VersionCommand = z.infer<typeof VersionCommandSchema>;
