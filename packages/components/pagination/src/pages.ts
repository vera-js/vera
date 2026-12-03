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
