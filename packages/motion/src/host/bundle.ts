/**
 * **A motion bundle's connector type**: the host and the parts a page wires beside it, in one wire. Dual, as `motionHost`
 * is: wired bare it connects them with the host's default settings; called with the host's options it sets them first
 * (through `motionHost`, which holds them) and answers the connector. The two call forms are typed apart, as
 * `motionHost`'s are (`host.ts` MotionHost), so a strict project wires either.
 *
 * Each bundle writes its own connector (`whole.ts`, `lite.ts`) rather than sharing a factory: the two never ship in one
 * file, and a shared factory measured 9–11 B gz more in each (a loop over the parts and one pasted call), 2026-12-21.
 * Wiring a part beside a bundle that holds it is the kernel's one-holder rule's to refuse (`kernel-seam-taken`, naming
 * the seam): the part is already connected.
 */
import type { MotionHostOptions, MotionKernelSeams } from '../types.js';

/** A set of motion modules as one: wired as it is, or called with options first. */
export type MotionBundle = {
  (options?: MotionHostOptions): (seams: MotionKernelSeams) => void;
  (seams: MotionKernelSeams): void;
};
