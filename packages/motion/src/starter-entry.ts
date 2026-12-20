/**
 * **`@verajs/motion/starter` — the reveal page in one file**: the directives kernel, the lean motion host, the
 * play-once driver and the presets, built as one bundle. A page that reveals on scroll loads this alone:
 *
 *     import { wireDirectives, motion, intersection, presets } from '@verajs/motion/starter';
 *     wireDirectives([motion({ play: 0.6 }), intersection, presets]);
 *
 * The kernel is inside this file, so wire every other motion pack through THIS file's `wireDirectives` (the packs
 * carry no kernel of their own). A page that also loads `@verajs/directives/core` runs two kernels, which the second
 * one to boot says in development (`kernel-twice`): load one or the other.
 */
export * from '@verajs/directives/core';
export { motion, enableMotion } from './host/host.js';
export { intersection } from './host/intersection.js';
export { presets } from './host/presets.js';
export type { MotionHostOptions, MotionDriver, MotionCompiled, MotionDelivery, MotionDeclaration, MotionWrite, MotionVocabulary, MotionKernelSeams } from './types.js';
