import { groupByDay } from './filter.ts';
import type { Annotation, ExportOptions } from './types.ts';
import { escapeHtml, formatTime, recordOf, resolveOptions } from './util.ts';

/**
 * Renders annotations as a self-contained HTML document, grouped by the day each was created. All
 * user-supplied text is escaped, never injected raw.
 */
export function toHtml(annotations: Annotation[], options: ExportOptions): string {
  const opts = resolveOptions(options);
  const groups = groupByDay(annotations);

  const cards = [...groups.entries()]
    .map(([day, list]) => {
      const items = list
        .map((a) => {
          const r = recordOf(a, opts);
          const note = r.note ? `<p class="note">${escapeHtml(r.note)}</p>` : '';
          const time = opts.includeTime
            ? `<p class="time">Created ${escapeHtml(formatTime(r.createdAt))}${
                r.updatedAt && r.updatedAt !== r.createdAt
                  ? ` · Updated ${escapeHtml(formatTime(r.updatedAt))}`
                  : ''
              }</p>`
            : '';
          return `<li class="annotation"><p class="quote">${escapeHtml(r.quote)}</p>${note}${time}</li>`;
        })
        .join('\n');
      return `<section class="day"><h2>${escapeHtml(day)}</h2>\n<ul>\n${items}\n</ul></section>`;
    })
    .join('\n');

  const body = groups.size === 0 ? '<p class="empty">No annotations.</p>' : cards;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(opts.title)}</title>
<style>
:root { color-scheme: light dark; }
body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; margin: 2rem auto; max-width: 46rem; padding: 0 1rem; line-height: 1.6; }
h1 { font-size: 1.6rem; }
.subtitle { color: #666; font-style: italic; margin-top: -.5rem; }
.day { margin: 2rem 0; }
.day h2 { font-size: 1.1rem; border-bottom: 1px solid #8884; padding-bottom: .25rem; }
.annotation { list-style: none; margin: 1rem 0; padding: .75rem 1rem; border-left: 3px solid #8884; }
.quote { font-weight: 600; margin: 0 0 .25rem; }
.note { margin: .25rem 0; }
.time { margin: .25rem 0 0; color: #666; font-size: .85rem; }
.empty { color: #666; font-style: italic; }
</style>
</head>
<body>
<h1>${escapeHtml(opts.title)}</h1>
${opts.author ? `<p class="subtitle">${escapeHtml(opts.author)}</p>` : ''}
${body}
</body>
</html>
`;
}
