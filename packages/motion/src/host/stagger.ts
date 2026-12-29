/**
 * **`stagger` — a parent's `stagger: <percent>` delays each motion child by that share of its `play`**, one step per
 * child in document order: `<ul data-vd-motion="{ stagger: 10 }"><li data-vd-motion="fade-up">…`. The delay rides
 * an inline custom property the shared rule reads, so every child keeps one set of rules. Opt-in: a page with no
 * stagger carries neither this nor a delay declaration.
 */
import { STAGGER_PROPERTY, STAGGER_BACK_PROPERTY } from './properties.js';
import { regrouping } from './regroup.js';
import type { MotionKernelSeams } from '../types.js';
import { needsKernel } from './kernel.js';
import { own } from '../../../directives/src/own-reads.js';

/** Called on the node, never asked of it: a form's field can stand in for either (`own-reads.ts`), and a climb that asks the form never ends. */
const [parentOf, attributeOf] = own('parentElement getAttribute') as [(this: Element) => HTMLElement | null, (this: Element, name: string) => string | null];

/**
 * Each staggering parent's group: how many children it has started, one started again counted once, and the step the last
 * one took. Both ways through a group are read from it, so starting a group writes nothing on the parent, whose `style` can
 * be a form's field. Module-level: one motion host per page, and a child's place is its parent's running count. Weak, so a
 * parent the page drops takes its group with it.
 */
const groups = new WeakMap<Element, [started: number, each: number]>();

/** The kernel's seams, held from wiring: the host's setting reader is read through them when an element starts. */
let wired: MotionKernelSeams | null = null;

/** An edited group counts its children from the start again. */
const joined = regrouping((parent) => {
  groups.delete(parent);
});

/**
 * The stagger step for `element` from its nearest ancestor with a `stagger`, or null. Sets the element's offset, the first
 * time it starts under that ancestor, as its place among that ancestor's staggered children. A stagger in lengths is the
 * scroll driver's, and is not read.
 */
const step = (element: Element): number | null => {
  const read = (wired?.seam('motion') as { object(raw: string): Record<string, string> | null } | undefined)?.object;
  if (!read) return null;
  for (let node = parentOf.call(element); node; node = parentOf.call(node)) {
    const raw = attributeOf.call(node, 'data-vd-motion');
    const value = raw === null ? undefined : read(raw)?.['stagger'];
    if (value === undefined) continue;
    /** A percent of `play`, quoted or not, with or without its `%`; a stagger in lengths is the scroll driver's. */
    const match = /^\s*['"]?\s*(-?[\d.]+)%?\s*['"]?\s*$/.exec(value);
    const each = match ? +match[1]! : null;
    if (each === null) return null;
    /** Started again under the same parent, it keeps its place: a list written item by item (put in, then given its
     *  attribute) is started twice in one task. An offset the page has written away is given anew. */
    if (joined(element, node) && (element as HTMLElement).style.getPropertyValue?.(STAGGER_PROPERTY)) return each;
    const at = groups.get(node)?.[0] ?? 0;
    groups.set(node, [at + 1, each]);
    /** An element that is a form with a field named `style` has no `setProperty`: it starts with no wait. */
    (element as HTMLElement).style.setProperty?.(STAGGER_PROPERTY, String((at * each) / 100));
    return each;
  }
  return null;
};

/**
 * **A staggered child's offset back, written as it leaves** (the intersection driver calls it through
 * `motion-stagger-leave`): its group's last offset (the nearest ancestor's that has a group; the walk starts at the
 * parent, so a group host that is itself a staggered child reads its own host's) minus its own (`--vm-so`), so
 * the last in leaves first. Worked out as it leaves rather than when the group starts, so starting writes nothing per
 * child and the count read is current. A child with no offset is not staggered and is left alone.
 */
const leave = (element: HTMLElement): void => {
  /** Of a form with a field named `style`, nothing: a throw here would end the driver's pass over the others. */
  const offset = element.style.getPropertyValue?.(STAGGER_PROPERTY);
  if (!offset) return;
  for (let node = parentOf.call(element); node; node = parentOf.call(node)) {
    const group = groups.get(node);
    if (group) return element.style.setProperty(STAGGER_BACK_PROPERTY, String(((group[0] - 1) * group[1]) / 100 - +offset));
  }
};

/** **`stagger` — wire it with the host: `wireDirectives([motionHost, intersection, stagger])`.** */
export const stagger = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  wired = seams;
  seams.contribute('motion-stagger', step);
  seams.contribute('motion-stagger-leave', leave);
};
