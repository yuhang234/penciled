import { groupByDay } from './filter.ts';
import type { Annotation, ExportOptions } from './types.ts';
import { formatTime, recordOf, resolveOptions } from './util.ts';

/** Renders annotations as plain text, grouped by the day each was created. */
export function toTxt(annotations: Annotation[], options: ExportOptions): string {
  const opts = resolveOptions(options);
  const lines: string[] = [opts.title, ''];
  if (opts.author) lines.push(opts.author, '');

  const groups = groupByDay(annotations);
  if (groups.size === 0) {
    lines.push('(No annotations)', '');
    return lines.join('\n');
  }

  const rule = '='.repeat(60);
  for (const [day, list] of groups) {
    lines.push(rule, day, rule, '');
    for (const a of list) {
      const r = recordOf(a, opts);
      lines.push(r.quote, '');
      if (r.note) {
        lines.push(`Note: ${r.note}`, '');
      }
      if (opts.includeTime) {
        lines.push(`Created: ${formatTime(r.createdAt)}`);
        if (r.updatedAt && r.updatedAt !== r.createdAt)
          lines.push(`Updated: ${formatTime(r.updatedAt)}`);
        lines.push('');
      } else if (!r.note) {
        lines.push('');
      }
    }
  }
  return `${lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()}\n`;
}
