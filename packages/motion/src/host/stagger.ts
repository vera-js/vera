/**
 * **`stagger` — a parent's `stagger: <percent>` delays each motion child by that share of its `play`**, one step per
 * child in document order: `<ul data-vd-motion="{ stagger: 10 }"><li data-vd-motion="fade-up">…`. The delay rides
 * an inline custom property the shared rule reads, so every child keeps one set of rules. Opt-in: a page with no
 * stagger carries neither this nor a delay declaration.
 */
import { STAGGER_PROPERTY, STAGGER_BACK_PROPERTY, STAGGER_SPAN_PROPERTY } from './properties.js';
import { regrouping } from './regroup.js';
import type { MotionKernelSeams } from '../types.js';
import { needsKernel } from './kernel.js';

/**
 * How many staggered children each parent has started, one started again counted once. Module-level: one motion host per
 * page, and a child's place is its parent's running count. Weak, so a parent the page drops takes its count with it.
 */
const counts = new WeakMap<Element, number>();

/**
 * The parents whose groups grew this task, with their step. The way back runs the group mirrored, so each parent gets
 * its group's last offset once at the end of the task, ONE write per group: the intersection driver works out a child's
 * offset back from it when the child leaves. Writing every child's offset back at the start cost 100 children's
 * activation 4.08% in Chromium (2026-12-17, steady, noise 0.80%). Cleared after the pass, so no removed parent is held;
 * a child appended in a later task grows the span then, and every child reads the span current when it leaves.
 */
const grown = new Map<HTMLElement, number>();

const writeSpans = (): void => {
  for (const [parent, each] of grown) parent.style.setProperty(STAGGER_SPAN_PROPERTY, String(((counts.get(parent)! - 1) * each) / 100));
  grown.clear();
};

/** The kernel's seams, held from wiring: the host's setting reader is read through them when an element starts. */
let wired: MotionKernelSeams | null = null;

/** An edited group counts its children from the start again, and drops the old group's span. */
const joined = regrouping((parent) => {
  counts.delete(parent);
  (parent as HTMLElement).style.removeProperty(STAGGER_SPAN_PROPERTY);
});

/**
 * The stagger step for `element` from its nearest ancestor with a `stagger`, or null. Sets the element's offset, the first
 * time it starts under that ancestor, as its place among that ancestor's staggered children. A stagger in lengths is the
 * scroll driver's, and is not read.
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
    /** Started again under the same parent, it keeps its place: a list written item by item (put in, then given its
     *  attribute) is started twice in one task. An offset the page has written away is given anew. */
    if (joined(element, node) && (element as HTMLElement).style.getPropertyValue(STAGGER_PROPERTY)) return each;
    const at = counts.get(node) ?? 0;
    counts.set(node, at + 1);
    (element as HTMLElement).style.setProperty(STAGGER_PROPERTY, String((at * each) / 100));
    if (grown.size === 0) queueMicrotask(writeSpans);
    grown.set(node as HTMLElement, each);
    return each;
  }
  return null;
};

/**
 * **A staggered child's offset back, written as it leaves** (the intersection driver calls it through
 * `motion-stagger-leave`): its group's last offset (`--vm-sn`, on the nearest ancestor that carries one; the walk starts
 * at the parent, so a group host that is itself a staggered child reads its own host's) minus its own (`--vm-so`), so
 * the last in leaves first. Worked out as it leaves rather than when the group starts, so starting writes nothing per
 * child and the span read is current. A child with no offset is not staggered and is left alone.
 */
const leave = (element: HTMLElement): void => {
  const offset = element.style.getPropertyValue(STAGGER_PROPERTY);
  if (offset === '') return;
  for (let node = element.parentElement; node; node = node.parentElement) {
    const span = node.style.getPropertyValue(STAGGER_SPAN_PROPERTY);
    if (span !== '') return element.style.setProperty(STAGGER_BACK_PROPERTY, String(+span - +offset));
  }
};

/** **`stagger` — wire it with the host: `wireDirectives([motionHost, intersection, stagger])`.** */
export const stagger = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  wired = seams;
  seams.contribute('motion-stagger', step);
  seams.contribute('motion-stagger-leave', leave);
};
