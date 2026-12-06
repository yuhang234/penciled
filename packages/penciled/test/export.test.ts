import { describe, expect, test } from 'vitest';
import type { Annotation } from '../src/engine/types.ts';
import { normalize } from '../src/engine/util.ts';
import {
  exportAnnotations,
  filterByDay,
  filterByRange,
  groupByDay,
  toEpub,
  toHtml,
  toMarkdown,
  toPdf,
  toTxt,
} from '../src/export/index.ts';

/** Builds an annotation with a fixed creation time, for deterministic filter tests. */
function make(quote: string, createdAt: string, note?: string): Annotation {
  return normalize(
    {
      quote,
      prefix: '',
      suffix: '',
      start: 0,
      end: quote.length,
      color: 'yellow',
      createdAt,
      updatedAt: createdAt,
      ...(note && { note }),
    },
    'yellow',
  )!;
}

/** An ISO timestamp for a local calendar time, so tests don't depend on the machine's timezone. */
function local(day: string, hour: number, minute = 0): string {
  return new Date(
    `${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  ).toISOString();
}

const ANNOTATIONS = [
  make('first fox', local('2026-12-01', 9), 'note one'),
  make('second dog', local('2026-12-01', 18, 30)),
  make('third cat', local('2026-12-02', 8), 'note three'),
  make('fourth bird', local('2026-12-03', 23, 59)),
];

describe('filterByRange', () => {
  test('returns everything when no bounds are given', () => {
    expect(filterByRange(ANNOTATIONS)).toHaveLength(4);
  });

  test('a date-only from/to selects the whole day inclusively', () => {
    const day = filterByRange(ANNOTATIONS, { from: '2026-12-01', to: '2026-12-01' });
    expect(day.map((a) => a.quote)).toEqual(['first fox', 'second dog']);
  });

  test('a custom range across days is inclusive on both ends', () => {
    const range = filterByRange(ANNOTATIONS, {
      from: local('2026-12-01', 12),
      to: local('2026-12-02', 12),
    });
    expect(range.map((a) => a.quote)).toEqual(['second dog', 'third cat']);
  });

  test('a Date bound works too', () => {
    const range = filterByRange(ANNOTATIONS, {
      from: new Date('2026-12-02T00:00:00'),
    });
    expect(range.map((a) => a.quote)).toEqual(['third cat', 'fourth bird']);
  });

  test('filterByDay selects one day', () => {
    expect(filterByDay(ANNOTATIONS, '2026-12-02').map((a) => a.quote)).toEqual(['third cat']);
  });
});

describe('groupByDay', () => {
  test('groups by local calendar day in chronological order', () => {
    const groups = groupByDay(ANNOTATIONS);
    expect([...groups.keys()]).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(groups.get('2026-12-01')).toHaveLength(2);
  });
});

describe('text formats', () => {
  test('Markdown groups by day and includes quote, note and time', () => {
    const md = toMarkdown(ANNOTATIONS, { format: 'markdown' });
    expect(md).toContain('# Annotations');
    expect(md).toContain('## 2026-12-01');
    expect(md).toContain('**first fox**');
    expect(md).toContain('> note one');
    expect(md).toContain('Created:');
  });

  test('TXT includes the quote and note', () => {
    const txt = toTxt(ANNOTATIONS, { format: 'txt' });
    expect(txt).toContain('first fox');
    expect(txt).toContain('Note: note one');
    expect(txt).toContain('2026-12-01');
  });

  test('HTML escapes user text and is a full document', () => {
    const html = toHtml([make('<script>alert(1)</script>', '2026-12-01T00:00:00.000Z', 'a & b')], {
      format: 'html',
    });
    expect(html).toContain('<!doctype html>');
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('a &amp; b');
  });

  test('includeQuote / includeNote / includeTime options are honoured', () => {
    const md = toMarkdown([ANNOTATIONS[0]!], {
      format: 'markdown',
      includeQuote: false,
      includeNote: false,
      includeTime: false,
    });
    expect(md).not.toContain('first fox');
    expect(md).not.toContain('note one');
    expect(md).not.toContain('Created:');
  });
});

describe('binary formats', () => {
  test('EPUB returns a Uint8Array with a valid ZIP and the EPUB mimetype', () => {
    const data = toEpub(ANNOTATIONS, { format: 'epub', title: 'My Notes' });
    expect(data).toBeInstanceOf(Uint8Array);
    // A ZIP archive starts with the local file header signature "PK\x03\x04".
    expect(data[0]).toBe(0x50); // 'P'
    expect(data[1]).toBe(0x4b); // 'K'
    // The mimetype entry is stored first and uncompressed, so its content appears in the archive.
    const decoded = new TextDecoder().decode(data);
    expect(decoded).toContain('application/epub+zip');
  });

  test('PDF returns a Uint8Array with a valid header and trailer', () => {
    const data = toPdf(ANNOTATIONS, { format: 'pdf', title: 'My Notes' });
    expect(data).toBeInstanceOf(Uint8Array);
    const text = new TextDecoder().decode(data);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('startxref');
    expect(text).toContain('%%EOF');
    expect(text).toContain('STSong-Light');
  });

  test('an empty set still produces a valid PDF and EPUB', () => {
    expect(toPdf([], { format: 'pdf' }).length).toBeGreaterThan(0);
    expect(toEpub([], { format: 'epub' }).length).toBeGreaterThan(0);
  });
});

describe('exportAnnotations', () => {
  test('exports all annotations by default', () => {
    const result = exportAnnotations(ANNOTATIONS, { format: 'markdown', title: 'My Notes' });
    expect(result.count).toBe(4);
    expect(result.filename).toBe('My_Notes.md');
    expect(result.mimeType).toBe('text/markdown');
    expect(typeof result.data).toBe('string');
  });

  test('filters by range in a single call', () => {
    const result = exportAnnotations(ANNOTATIONS, {
      format: 'markdown',
      from: '2026-12-02',
      to: '2026-12-03',
    });
    expect(result.count).toBe(2);
  });

  test('filename and mime type per format', () => {
    const cases: [Parameters<typeof exportAnnotations>[1]['format'], string, string][] = [
      ['epub', 'annotations.epub', 'application/epub+zip'],
      ['txt', 'annotations.txt', 'text/plain'],
      ['pdf', 'annotations.pdf', 'application/pdf'],
      ['html', 'annotations.html', 'text/html'],
    ];
    for (const [format, filename, mime] of cases) {
      const result = exportAnnotations(ANNOTATIONS, { format });
      expect(result.filename).toBe(filename);
      expect(result.mimeType).toBe(mime);
    }
  });
});
