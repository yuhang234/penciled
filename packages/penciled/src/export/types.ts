import type { Annotation } from '../engine/types.ts';

/** Output formats supported by `exportAnnotations`. */
export type ExportFormat = 'markdown' | 'epub' | 'txt' | 'pdf' | 'html';

/**
 * A date range used to filter annotations by their `createdAt` timestamp.
 * Bounds may be `Date` objects or strings. A date-only string (`YYYY-MM-DD`) is treated as a
 * whole day: `from` as the start of that day and `to` as its end, so a single-day range selects
 * every annotation created that day.
 */
export interface ExportRange {
  /** Inclusive lower bound. */
  from?: string | Date;
  /** Inclusive upper bound. */
  to?: string | Date;
}

/** Options for exporting annotations. */
export interface ExportOptions extends ExportRange {
  /** Output format. */
  format: ExportFormat;
  /** Document title. Defaults to `"Annotations"`. */
  title?: string;
  /** Author or source, recorded in the document metadata. */
  author?: string;
  /** Include the highlighted quote (original text). Defaults to `true`. */
  includeQuote?: boolean;
  /** Include the note, where present. Defaults to `true`. */
  includeNote?: boolean;
  /** Include the creation/update timestamps. Defaults to `true`. */
  includeTime?: boolean;
}

/** What an export produces: the content, a suggested filename and its MIME type. */
export interface ExportResult {
  format: ExportFormat;
  /** Text formats return a string; binary formats (`epub`, `pdf`) return a `Uint8Array`. */
  data: string | Uint8Array;
  /** Suggested filename, including the extension. */
  filename: string;
  /** MIME type for the produced content. */
  mimeType: string;
  /** Number of annotations included. */
  count: number;
}

/** Re-exported so callers can build options without a second import. */
export type { Annotation };
