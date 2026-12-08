import { groupByDay } from './filter.ts';
import type { Annotation, ExportOptions } from './types.ts';
import { escapeMd, formatTime, recordOf, resolveOptions } from './util.ts';

/**
 * Renders annotations as a Markdown document, grouped by the day each was created. Each annotation
 * shows its quote, note (where present) and timestamps.
 */
export function toMarkdown(annotations: Annotation[], options: ExportOptions): string {
  const opts = resolveOptions(options);
  const lines: string[] = [`# ${opts.title}`, ''];
  if (opts.author) lines.push(`*${opts.author}*`, '');

  const groups = groupByDay(annotations);
  if (groups.size === 0) {
    lines.push('_No annotations._', '');
    return lines.join('\n');
  }

  for (const [day, list] of groups) {
    lines.push(`## ${day}`, '');
    for (const a of list) {
      const r = recordOf(a, opts);
      lines.push(`**${escapeMd(r.quote)}**`, '');
      if (r.note) {
        lines.push(`> ${escapeMd(r.note)}`, '');
      }
      if (opts.includeTime) {
        lines.push(`- Created: ${formatTime(r.createdAt)}`);
        if (r.updatedAt && r.updatedAt !== r.createdAt)
          lines.push(`- Updated: ${formatTime(r.updatedAt)}`);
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
