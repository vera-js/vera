/**
 * **`stagger` — a parent's `stagger: <percent>` delays each motion child by that share of its `play`**, one step per
 * child in document order: `<ul data-vd-motion="{ stagger: 10 }"><li data-vd-motion="fade-up">…`. The delay rides
 * an inline custom property the shared rule reads, so every child keeps one set of rules. Opt-in: a page with no
 * stagger carries neither this nor a delay declaration.
 */
import { STAGGER_PROPERTY } from './properties.js';
import type { MotionKernelSeams } from '../types.js';

/**
 * How many staggered children each parent has started. Module-level: one motion host per page, and a child's place
 * is its parent's running count. Weak, so a parent the page drops takes its count with it.
 */
const counts = new WeakMap<Element, number>();

/** The kernel's seams, held from wiring: the host's setting reader is read through them when an element starts. */
let wired: MotionKernelSeams | null = null;

/**
 * The stagger step for `element` from its nearest ancestor with a `stagger`, or null. Sets the element's offset as
 * its place among that ancestor's staggered children. A stagger in lengths is the scroll driver's, and is not read.
 */
const step = (element: Element): number | null => {
  const read = (wired?.seam('motion') as { object(raw: string): Record<string, string> | null } | undefined)?.object;
  if (!read) return null;
  for (let node = element.parentElement; node; node = node.parentElement) {
    const raw = node.getAttribute('data-vd-motion');
    const value = raw === null ? undefined : read(raw)?.['stagger'];
    if (value === undefined) continue;
    /** A percent of `play`, quoted or not, with or without its `%`; a stagger in lengths is the scroll driver's. */
    const match = /^\s*['"]?\s*(-?[\d.]+)%?\s*['"]?\s*$/.exec(value);
    const each = match ? +match[1]! : null;
    if (each === null) return null;
    const at = counts.get(node) ?? 0;
    counts.set(node, at + 1);
    (element as HTMLElement).style.setProperty(STAGGER_PROPERTY, String((at * each) / 100));
    return each;
  }
  return null;
};

/** **`stagger` — wire it with the host: `wireDirectives([motion, transition, stagger])`.** */
export const stagger = (seams: MotionKernelSeams): void => {
  wired = seams;
  seams.contribute('motion-stagger', step);
};
