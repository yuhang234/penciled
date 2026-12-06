import type { Annotation } from '../engine/types.ts';
import type { ExportRange } from './types.ts';

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a range bound into epoch milliseconds. A date-only string (`YYYY-MM-DD`) is interpreted as
 * a local calendar day: `from` as local midnight, `to` as local end-of-day, so a single-day range
 * selects every annotation created that day regardless of the time of day or timezone. A `Date` or
 * a full timestamp is a precise instant and is used as-is.
 */
function parseBound(bound: string | Date, isEnd: boolean): number {
  if (bound instanceof Date) return bound.getTime();
  if (DAY_ONLY.test(bound)) {
    // `YYYY-MM-DD` without a time parses as local midnight, matching `dayOf`'s local grouping.
    const d = new Date(`${bound}T00:00:00`);
    if (isEnd) d.setHours(23, 59, 59, 999);
    return d.getTime();
  }
  return new Date(bound).getTime();
}

/**
 * Filters annotations to those whose `createdAt` falls within `range`. Both bounds are inclusive.
 * A date-only `from`/`to` string (`YYYY-MM-DD`) is widened to the whole local day, so a single-day
 * range selects every annotation created that day.
 */
export function filterByRange(annotations: Annotation[], range: ExportRange = {}): Annotation[] {
  const from = range.from !== undefined ? parseBound(range.from, false) : null;
  const to = range.to !== undefined ? parseBound(range.to, true) : null;
  return annotations.filter((a) => {
    const at = new Date(a.createdAt).getTime();
    if (from !== null && at < from) return false;
    if (to !== null && at > to) return false;
    return true;
  });
}

/** Every annotation created on the calendar day `day` (`YYYY-MM-DD`), in document order. */
export function filterByDay(annotations: Annotation[], day: string): Annotation[] {
  return filterByRange(annotations, { from: day, to: day });
}

/** Groups annotations by the calendar day of their `createdAt`, in chronological day order. */
export function groupByDay(annotations: Annotation[]): Map<string, Annotation[]> {
  const groups = new Map<string, Annotation[]>();
  for (const a of annotations) {
    const day = dayOf(a.createdAt);
    const list = groups.get(day);
    if (list) list.push(a);
    else groups.set(day, [a]);
  }
  return new Map([...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

/** The `YYYY-MM-DD` calendar day of an ISO timestamp, in local time. */
export function dayOf(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
