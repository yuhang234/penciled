---
'penciled': minor
---

Add a `penciled/export` entry point for time-based filtering and multi-format export of annotations.

Annotations already record their creation and update timestamps. This adds a separate, opt-in
`penciled/export` entry that filters annotations by date range and exports them — preserving the
original quote, note and timestamps — to Markdown, EPUB, TXT, PDF or HTML, all in one call:

```ts
import { exportAnnotations, filterByDay, groupByDay } from 'penciled/export';

// Everything from a single day, as Markdown:
const { data, filename, mimeType, count } = exportAnnotations(annotations, {
  format: 'markdown',
  from: '2026-12-06',
  to: '2026-12-06',
});

// Or filter and group first, then format individually:
const today = filterByDay(annotations, '2026-12-06');
const byDay = groupByDay(annotations);
```

A date-only `from`/`to` string (`YYYY-MM-DD`) selects the whole local day. The export entry is
separate from the core so the bundle stays small; it has no runtime dependencies and is SSR-safe.
