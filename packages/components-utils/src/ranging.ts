import type { Ranging } from './types.js';

/**
 * **Choosing a range with Shift**: from the item last chosen to the one reached. What was chosen before the range stays
 * chosen, and a range that gets shorter gives back what it leaves as it was. It writes nothing: `to` answers what each item should be.
 *
 * @param chosen Every item that is chosen now, also one that cannot be seen: read when a range begins
 */
export const createRanging = <T>(chosen: () => Iterable<T>): Ranging<T> => {
  let anchor: T | null = null;
  /** Where the range under way ends; null while none is. */
  let reach: T | null = null;
  let before = new Set<T>();
  /** The items of the range under way: kept, since one may be out of sight by the next step. */
  let held: readonly T[] = [];
  return {
    start: (item) => {
      anchor = item;
      reach = null;
    },
    end: () => {
      reach = null;
    },
    to: (items, item, left) => {
      if (left !== undefined && reach !== left) {
        anchor = left;
        reach = null;
      }
      /** An anchor that was removed or is out of sight is none. */
      if (anchor === null || !items.includes(anchor)) {
        anchor = left !== undefined && items.includes(left) ? left : item;
        reach = null;
      }
      if (reach === null) {
        before = new Set(chosen());
        held = [];
      }
      const want = new Map<T, boolean>();
      for (const each of held) want.set(each, before.has(each));
      const a = items.indexOf(anchor);
      const b = items.indexOf(item);
      held = items.slice(Math.min(a, b), Math.max(a, b) + 1);
      for (const each of held) want.set(each, true);
      reach = item;
      return want;
    },
    from: () => anchor,
  };
};
