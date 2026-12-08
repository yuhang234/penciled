import type { Annotation, ExportOptions } from './types.ts';

/** The per-annotation fields an export includes, after applying the include options. */
export interface ExportRecord {
  quote: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  color: string;
}

/** Escapes text for inclusion in HTML element content. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Escapes text for a Markdown table cell or a line that may start with special characters. */
export function escapeMd(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

/** Formats an ISO timestamp for display: `YYYY-MM-DD HH:MM`. */
export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Formats an ISO timestamp as a date only: `YYYY-MM-DD`. */
export function formatDay(iso: string): string {
  return formatTime(iso).slice(0, 10);
}

/** The export options with defaults filled in. */
export interface ResolvedOptions {
  title: string;
  author: string | undefined;
  includeQuote: boolean;
  includeNote: boolean;
  includeTime: boolean;
}

/** Resolves the effective options, filling defaults. */
export function resolveOptions(options: ExportOptions): ResolvedOptions {
  return {
    title: options.title ?? 'Annotations',
    author: options.author,
    includeQuote: options.includeQuote ?? true,
    includeNote: options.includeNote ?? true,
    includeTime: options.includeTime ?? true,
  };
}

/** Builds a per-annotation record with only the fields the export should include. */
export function recordOf(a: Annotation, options: ResolvedOptions): ExportRecord {
  return {
    quote: options.includeQuote ? a.quote : '',
    note: options.includeNote ? (a.note ?? '') : '',
    createdAt: options.includeTime ? a.createdAt : '',
    updatedAt: options.includeTime ? a.updatedAt : '',
    color: a.color,
  };
}
