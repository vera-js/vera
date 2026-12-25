/**
 * **How a vocabulary pack (`paint`, `path`, `sequence`) reaches the scroll driver's runtime**, whichever is wired first.
 *
 * The classic runtime's vocabulary and function registries are module state, and every bundle inlines its own copy: a
 * pack bundle that called `registerVocabulary` itself would fill a registry no element reads. So a pack hands its rows
 * (and its tick functions, for `sequence`) to the kernel seam `'motion-vocabulary'`, and the scroll driver registers
 * them into the runtime IT carries. The same shape as directives' `bridge`: the first pack to find nothing contributes
 * a plain list; the driver takes every item off it when it arrives and points the list's `push` at its registrar, so a
 * pack wired later reaches it through the same call. Contributed once and then mutated, so the kernel's one-holder rule
 * holds, and wiring order never matters.
 *
 * A pure function in its own module, pasted into each pack bundle: it holds no state (the list lives in the seams).
 */
import type { MotionKernelSeams, VocabularyItem, VocabularyRegistrar } from '../types.js';
import { needsKernel } from './kernel.js';

/** The seam's name, one spelling for both sides. */
export const VOCABULARY = 'motion-vocabulary';

/** A pack's connector: hand `item` to the scroll driver's runtime, now or when the driver is wired. */
export const pack = (item: VocabularyItem) => (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  let to = seams.seam(VOCABULARY) as VocabularyRegistrar | undefined;
  if (!to) seams.contribute(VOCABULARY, (to = [] as VocabularyItem[]));
  to.push(item);
};
