import type { RovingNext } from './types.js';

/**
 * **`gridNext`: Up and Down among items drawn in lines of several**, by their boxes at the key and not by a number of columns, so a group
 * that wraps by its width needs nothing said. The item of the next line whose middle is nearest; none there: it stays. Every other key
 * is the group's own. Boxes are read outward from the focused item and no further than the line it goes to. A line whose items cannot
 * take focus is passed over. An item with no box (`hidden`) is none.
 */
export const gridNext: RovingNext = (items, index, key, _axis, reachable) => {
  const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
  if (step === 0) return undefined;
  const from = items[index].getBoundingClientRect();
  const middle = from.left + from.right;
  /** The line the walk is in: the focused item's until one stands wholly past it (a pixel is let go, for fractions). */
  let line = from;
  let past = false;
  let best = -1;
  let nearest = Infinity;
  for (let i = index + step; i >= 0 && i < items.length; i += step) {
    const box = items[i].getBoundingClientRect();
    if (box.width === 0 && box.height === 0) continue;
    if (step > 0 ? box.top >= line.bottom - 1 : box.bottom <= line.top + 1) {
      if (best !== -1) break;
      line = box;
      past = true;
    }
    if (!past || !reachable(i)) continue;
    const away = Math.abs(box.left + box.right - middle);
    /** Two as near: the earlier one, whichever way the walk goes. */
    if (away < nearest || (away === nearest && i < best)) {
      nearest = away;
      best = i;
    }
  }
  return best === -1 ? index : best;
};
