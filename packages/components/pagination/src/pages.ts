/**
 * **Which pages a row shows, pure**: the first, the last, the current with `siblings` on each side, and `null` where pages are
 * left out. The row is always as long (`2 * siblings + 5`) once there are more pages than that, so the links do not move
 * under a pointer that presses "next" again. One page alone is never replaced by a gap: the gap would be as wide. A total that
 * is not a finite number (NaN, Infinity: a count not known yet) has no pages.
 */
export const pages = (current: number, total: number, siblings = 1): (number | null)[] => {
  const all = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const beside = Math.max(0, Math.floor(siblings) || 0);
  const length = 2 * beside + 5;
  const run = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (all <= length) return run(1, all);
  const at = Math.min(all, Math.max(1, Math.floor(current) || 1));
  /** How far a run from an end goes before its gap. */
  const edge = length - 2;
  if (at <= beside + 3) return [...run(1, edge), null, all];
  if (at >= all - beside - 2) return [1, null, ...run(all - edge + 1, all)];
  return [1, null, ...run(at - beside, at + beside), null, all];
};

/**
 * The page that holds the first item of page `current` once a page holds `to` items instead of `from`: a new page size keeps the
 * reader where they were. A size that is no whole number above 0 leaves the page as it was.
 */
export const pageHolding = (current: number, from: number, to: number): number => {
  const page = Math.max(1, Math.floor(current) || 1);
  const [was, now] = [Math.floor(from), Math.floor(to)];
  if (!(was > 0 && now > 0 && Number.isFinite(was) && Number.isFinite(now))) return page;
  return Math.floor(((page - 1) * was) / now) + 1;
};

/** A digit of any script, as its value: each script's ten run in a row from its zero. */
const digitOf = (digit: string): string => {
  const at = digit.codePointAt(0) as number;
  let zero = at;
  while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1))) zero--;
  return String((at - zero) % 10);
};

/**
 * A page typed to go to, as a page there is: a whole number from 1 to `total`, in the page's numerals or Latin. null for text that is no
 * number, or where there are no pages, so nothing moves. A `total` not known yet (Infinity) bounds it below only.
 */
export const pageFrom = (typed: string | number, total: number): number | null => {
  const text = String(typed).trim().replace(/\p{Nd}/gu, digitOf);
  const value = text === '' ? NaN : Number(text);
  const all = total === Infinity ? Infinity : Number.isFinite(total) ? Math.floor(total) : 0;
  if (!Number.isFinite(value) || all < 1) return null;
  return Math.min(all, Math.max(1, Math.round(value)));
};
