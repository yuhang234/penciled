import { groupByDay } from './filter.ts';
import type { Annotation, ExportOptions } from './types.ts';
import { escapeHtml, formatTime, recordOf, resolveOptions } from './util.ts';
import { bytes, zip } from './zip.ts';

type DayEntry = [string, Annotation[]];

/**
 * Builds an EPUB 3 (a ZIP archive) of the annotations, one XHTML "chapter" per day. All user text is
 * escaped; the `mimetype` entry is stored first and uncompressed, as the EPUB spec requires.
 */
export function toEpub(annotations: Annotation[], options: ExportOptions): Uint8Array {
  const opts = resolveOptions(options);
  const title = escapeHtml(opts.title);
  const author = opts.author ? escapeHtml(opts.author) : '';
  const groups = groupByDay(annotations);
  // Always emit at least one chapter so the spine and manifest stay valid, even with no annotations.
  const dayEntries: DayEntry[] = groups.size ? [...groups.entries()] : [['', []]];

  const chapterFiles = dayEntries.map(([day, list], i) => {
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
    return {
      name: `OEBPS/chapter-${i + 1}.xhtml`,
      data: bytes(
        `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(day || opts.title)}</title>
<link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
<h1>${escapeHtml(day || opts.title)}</h1>
${list.length ? `<ul>\n${items}\n</ul>` : '<p>No annotations.</p>'}
</body>
</html>
`,
      ),
    };
  });

  const navItems = dayEntries
    .map(
      ([day], i) =>
        `<li><a href="chapter-${i + 1}.xhtml">${escapeHtml(day || opts.title)}</a></li>`,
    )
    .join('\n');

  const manifestItems = dayEntries
    .map(
      (_, i) =>
        `<item id="chapter-${i + 1}" href="chapter-${i + 1}.xhtml" media-type="application/xhtml+xml"/>`,
    )
    .join('\n');
  const spineItems = dayEntries.map((_, i) => `<itemref idref="chapter-${i + 1}"/>`).join('\n');

  const css = `body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.6;margin:1em;}
h1{font-size:1.4em;}
.annotation{list-style:none;margin:1em 0;padding:.5em 1em;border-left:3px solid #888;}
.quote{font-weight:600;margin:0 0 .25em;}
.note{margin:.25em 0;}
.time{margin:.25em 0 0;color:#666;font-size:.85em;}
`;

  const container = `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles>
<rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
</rootfiles>
</container>
`;

  const contentOpf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="book-id">penciled-annotations</dc:identifier>
<dc:title>${title}</dc:title>
${author ? `<dc:creator>${author}</dc:creator>` : ''}
<dc:language>en</dc:language>
<meta property="dcterms:modified">${new Date().toISOString()}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="css" href="style.css" media-type="text/css"/>
${manifestItems}
</manifest>
<spine toc="ncx">
${spineItems}
</spine>
</package>
`;

  const navXhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head><meta charset="utf-8"/><title>Contents</title></head>
<body>
<nav epub:type="toc">
<h1>Contents</h1>
<ol>
${navItems}
</ol>
</nav>
</body>
</html>
`;

  const tocNcx = `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
<head><meta name="dtb:uid" content="penciled-annotations"/></head>
<docTitle><text>${title}</text></docTitle>
<navMap>
${dayEntries
  .map(
    ([day], i) =>
      `<navPoint id="nav-${i + 1}" playOrder="${i + 1}"><navLabel><text>${escapeHtml(day || opts.title)}</text></navLabel><content src="chapter-${i + 1}.xhtml"/></navPoint>`,
  )
  .join('\n')}
</navMap>
</ncx>
`;

  return zip([
    { name: 'mimetype', data: bytes('application/epub+zip'), storedFirst: true },
    { name: 'META-INF/container.xml', data: bytes(container) },
    { name: 'OEBPS/content.opf', data: bytes(contentOpf) },
    { name: 'OEBPS/nav.xhtml', data: bytes(navXhtml) },
    { name: 'OEBPS/toc.ncx', data: bytes(tocNcx) },
    { name: 'OEBPS/style.css', data: bytes(css) },
    ...chapterFiles,
  ]);
}
