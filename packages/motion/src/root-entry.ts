/**
 * **`@verajs/motion` — the whole motion bundle**, for the directives kernel: the lean host with its play-once driver, the
 * CSS scroll and pointer drivers and the presets, and `motion`, which wires all five in one entry. No kernel inside: wire it
 * through `@verajs/directives/core` (or load `@verajs/motion/starter`, which carries the kernel). The full
 * `@verajs/directives` is no way in: its `wireDirectives` hands a connector no kernel.
 *
 *     import { wireDirectives } from '@verajs/directives/core';
 *     import { motion } from '@verajs/motion';
 *     wireDirectives([motion({ play: 0.6 })]);
 *
 * À la carte, each part has its own entry too (`./host`, `./intersection`, `./scroll`, `./pointer`, `./presets`).
 */
export { motion } from './host/whole.js';
export type { MotionBundle } from './host/bundle.js';
/** Show motion while the system asks for less, in development only; a no-op in production. */
export { enableMotion } from './host/host.js';
export { intersection } from './host/intersection.js';
export { scroll } from './host/scroll.js';
export { pointer } from './host/pointer.js';
export { presets } from './host/presets.js';
export type { MotionHostOptions, MotionDriver, MotionCompiled, MotionDelivery, MotionDeclaration, MotionWrite, MotionVocabulary, MotionKernelSeams } from './types.js';
