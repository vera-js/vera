/**
 * **`@verajs/motion/starter-lite` — the reveal page in one file, at its smallest**: the directives kernel, the lean host,
 * the play-once driver and the presets, built as one bundle. A page that only reveals elements as they scroll into view
 * loads this alone; a page that also scrubs by scroll or follows the pointer loads `@verajs/motion/starter`.
 *
 *     import { wireDirectives, motionLite } from '@verajs/motion/starter-lite';
 *     wireDirectives([motionLite({ play: 0.6 })]);
 *
 * The kernel is inside this file, as in the starter: wire every other pack through THIS file's `wireDirectives`, and do
 * not also load `@verajs/directives/core` (two kernels, `kernel-twice` in development).
 */
export { deactivate, namespace, observe, strict, trust, wireDirectives } from '@verajs/directives/core';
export { motionLite } from './host/lite.js';
export type { MotionBundle } from './host/bundle.js';
export { enableMotion } from './host/host.js';
export { intersection } from './host/intersection.js';
export { presets } from './host/presets.js';
export type { MotionHostOptions, MotionDriver, MotionCompiled, MotionDelivery, MotionDeclaration, MotionWrite, MotionVocabulary, MotionKernelSeams } from './types.js';
