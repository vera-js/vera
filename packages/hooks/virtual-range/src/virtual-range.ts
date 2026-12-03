/**
 * **Which rows of a long list to render, as arithmetic over their sizes.** Nothing here reads or writes a page, so a list, a
 * table and a tree share it, and so can a row that runs sideways.
 *
 * A row nobody has measured has the estimate's size. The sizes are summed in a binary indexed tree, so a measured row and
 * a question for an offset cost the logarithm of the count and not a pass over 100,000 numbers. Only a splice rebuilds it.
 */
import type { Range, View, VirtualRange, VirtualRangeOptions } from './types.js';

/**
 * An offset this near a row's start, in pixels, is that row's: sums of fractions added in another order differ in their last
 * bits, and the smallest step of a layout is many times this.
 */
const NEAR = 1 / 1024;

export const createVirtualRange = ({ count: first, estimate, overscan = 4 }: VirtualRangeOptions): VirtualRange => {
  let count = 0;
  /** Each row's size, and the tree: at `i` the sum of the sizes of the rows below `i` that its lowest bit covers. */
  let sizes = new Float64Array(0);
  let sums = new Float64Array(1);
  /** The highest power of two in `count`, where a search begins. */
  let top = 0;

  const build = (): void => {
    count = sizes.length;
    sums = new Float64Array(count + 1);
    top = 1;
    while (top * 2 <= count) top *= 2;
    for (let i = 1; i <= count; i++) {
      sums[i] += sizes[i - 1];
      // eslint-disable-next-line no-bitwise -- a binary indexed tree goes by the lowest bit
      const above = i + (i & -i);
      if (above <= count) sums[above] += sums[i];
    }
  };
  const inside = (index: number): number => Math.max(0, Math.min(count, Math.trunc(index) || 0));

  const offsetOf = (index: number): number => {
    let sum = 0;
    // eslint-disable-next-line no-bitwise -- as above
    for (let i = inside(index); i > 0; i -= i & -i) sum += sums[i];
    return sum;
  };

  const indexAt = (offset: number): number => {
    let at = 0;
    let left = offset;
    for (let step = top; step > 0; step = Math.floor(step / 2))
      if (at + step <= count && sums[at + step] <= left + NEAR) {
        at += step;
        left -= sums[at];
      }
    return Math.max(0, Math.min(count - 1, at));
  };

  const splice = (at: number, removed: number, added: number): void => {
    const from = inside(at);
    const to = inside(from + Math.max(0, removed));
    const more = Math.max(0, Math.trunc(added) || 0);
    const next = new Float64Array(count - (to - from) + more).fill(estimate);
    next.set(sizes.subarray(0, from));
    next.set(sizes.subarray(to), from + more);
    sizes = next;
    build();
  };
  splice(0, 0, first);

  return {
    get count() {
      return count;
    },
    total: () => offsetOf(count),
    offsetOf,
    indexAt,
    measure: (index, size) => {
      /** A row that is not laid out has no size to tell. */
      if (!Number.isInteger(index) || index < 0 || index >= count || !Number.isFinite(size) || size <= 0) return 0;
      const by = size - sizes[index];
      if (by === 0) return 0;
      sizes[index] = size;
      // eslint-disable-next-line no-bitwise -- as above
      for (let i = index + 1; i <= count; i += i & -i) sums[i] += by;
      return by;
    },
    splice,
    range: ({ top: scrolled, height, travel = 0 }: View): Range => {
      if (count === 0 || !(height > 0)) return { start: 0, end: 0 };
      /** More where the scrolling goes, less behind it. */
      const behind = Math.ceil(overscan / 2);
      const before = travel > 0 ? behind : overscan;
      const after = travel < 0 ? behind : overscan;
      return { start: Math.max(0, indexAt(scrolled) - before), end: Math.min(count, indexAt(scrolled + height) + 1 + after) };
    },
  };
};
