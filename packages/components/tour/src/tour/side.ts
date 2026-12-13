/** **Which side of its target a step goes on**: the first with room for all of it, so it does not cover what it is about. */
import type { Rect, Side, Size } from '@verajs/hooks/anchor';

/** CSS pixels between the target and the step, and kept clear of the window's edges: what `anchor` is given too. */
export const GAP = 12;
export const EDGE = 8;

const SIDES: readonly Side[] = ['bottom', 'top', 'end', 'start'];
export const isSide = (value: string | null): value is Side => SIDES.includes(value as Side);

/** `view` is the window's size. Where no side has the room, the wanted one: `anchor` then takes the roomier of it and its opposite. */
export const sideFor = (target: Rect, step: Size, view: Size, wanted: Side, rtl: boolean): Side => {
  const left = target.left;
  const right = view.width - target.left - target.width;
  const room = { top: target.top, bottom: view.height - target.top - target.height, start: rtl ? right : left, end: rtl ? left : right };
  const fits = (side: Side): boolean => room[side] >= (side === 'top' || side === 'bottom' ? step.height : step.width) + GAP + EDGE;
  return [wanted, ...SIDES].find(fits) ?? wanted;
};
