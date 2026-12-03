/**
 * **The arithmetic of a split panel, with no DOM in it.** A size is the author's own: a length stays one, a share (`fr`) stays one, so
 * which panes keep their width when the window changes is said by the unit and by nothing else.
 */

/** A pane as it was when a hand came to a bar, in pixels. `small` is its size once collapsed, null where it may not be; `rims` its paddings and borders. */
export type Pane = { size: number; min: number; max: number; small: number | null; rims: number };

const SIZE = /^(?:\d+\.?\d*|\.\d+)(?:px|r?em|ch|[sld]?v[whib]|fr)$/;
const SHARE = '1fr';
/** A pane with no minimum collapses this near to nothing, in pixels. */
const NEAR = 12;

/** One size for each of `count` panes; null where one is no length or share, or there is another number of them. */
export const parse = (text: string, count: number): string[] | null => {
  const sizes = text.trim().split(/\s+/);
  return sizes.length === count && sizes.every((size) => SIZE.test(size)) ? sizes : null;
};

export const even = (count: number): string[] => Array.from({ length: count }, () => SHARE);

/** Four decimals: less than a pixel of any screen. */
const short = (value: number): number => Math.round(value * 1e4) / 1e4;
const isShare = (size: string): boolean => size.endsWith('fr');

/**
 * Each pane's `flex-grow`, `flex-shrink` and `flex-basis`. A pane's own CSS minimum holds with no script. `shut` has a collapsed pane's size.
 * With no share among the open ones the last of them takes the rest too, or there would be a hole. `0%` and not `0px`: in a stacked panel with no height
 * of its own it is the content's.
 */
export const flexes = (sizes: readonly string[], shut: readonly (string | null)[]): [string, string, string][] => {
  const open = sizes.map((_, i) => i).filter((i) => shut[i] === null);
  /** Shares of less than 1 together leave room over, so they are made 1. */
  const sum = open.reduce((all, i) => all + (isShare(sizes[i] as string) ? parseFloat(sizes[i] as string) : 0), 0);
  const rest = sum > 0 ? -1 : open.at(-1);
  return sizes.map((size, i) => {
    const small = shut[i] ?? null;
    if (small !== null) return ['0', '0', small];
    if (i === rest) return ['1', '1', isShare(size) ? '0%' : size];
    return isShare(size) ? [String(sum < 1 && sum > 0 ? short(parseFloat(size) / sum) : parseFloat(size)), '1', '0%'] : ['0', '1', size];
  });
};

/**
 * The size of `before` with the bar moved `by` pixels from it: within both panes' bounds, and collapsed past half the way to nothing.
 * `after` has what is left of the two. Null where their bounds leave no place.
 */
export const moved = (before: Pane, after: Pane, by: number): number | null => {
  const both = before.size + after.size;
  const want = before.size + by;
  const shuts = ({ small, min }: Pane, size: number): boolean => small !== null && size < Math.max(min / 2, NEAR);
  if (shuts(before, want)) return before.small as number;
  if (shuts(after, both - want)) return both - (after.small as number);
  const low = Math.max(before.min, both - after.max);
  const high = Math.min(before.max, both - after.min);
  return low > high ? null : Math.min(high, Math.max(low, want));
};

const px = (value: number): number => Math.round(value * 10) / 10;

/**
 * The sizes after a move: the two panes' new ones, and every open share by the pixels it has, so the other panes stand still. Flex shares out what
 * the paddings and borders leave, so those are taken off first. Their sum stays what it was, so a collapsed pane's own share means the same when it
 * comes back. A length in a panel too narrow for it becomes what it shows, or it would grow as another shrinks.
 */
export const resized = (sizes: readonly string[], now: readonly number[], rims: readonly number[], at: number, shut: readonly boolean[]): string[] => {
  let sum = 0;
  let room = 0;
  sizes.forEach((size, i) => {
    if (shut[i] === true || !isShare(size)) return;
    sum += parseFloat(size);
    room += (now[i] as number) - (rims[i] as number);
  });
  return sizes.map((size, i) => {
    if (shut[i] === true) return size;
    if (isShare(size)) return room > 0 ? `${short((((now[i] as number) - (rims[i] as number)) * (sum || 1)) / room)}fr` : size;
    const shrunk = size.endsWith('px') && (now[i] as number) < parseFloat(size) - 0.5;
    return i === at || i === at + 1 || shrunk ? `${px(now[i] as number)}px` : size;
  });
};

/** `snap`: lengths and percentages from the panel's start, `repeat(100px)` for each multiple. The nearest within `reach` of `at`, else null. */
export const snapped = (text: string, at: number, all: number, reach: number): number | null => {
  let best: number | null = null;
  for (const [, repeat, number, unit] of text.matchAll(/(repeat\(\s*)?(\d+\.?\d*|\.\d+)(px|%)/g)) {
    const step = Number(number) * (unit === '%' ? all / 100 : 1);
    if (!(step > 0) && repeat !== undefined) continue;
    const point = repeat === undefined ? step : Math.round(at / step) * step;
    if (Math.abs(point - at) <= reach && (best === null || Math.abs(point - at) < Math.abs(best - at))) best = point;
  }
  return best;
};
