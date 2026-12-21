/**
 * **`@verajs/motion/host` — the lean motion host**, for the directives kernel: `data-vd-motion` compiled into
 * content-named rules in each element's own root. It moves nothing on its own; wire a driver beside it.
 *
 *     import { wireDirectives } from '@verajs/directives/core';
 *     import { motionHost } from '@verajs/motion/host';
 *     import { intersection } from '@verajs/motion/intersection';
 *     wireDirectives([motionHost({ play: 0.6 }), intersection]);
 */
export { motionHost } from './host/host.js';
/** Show motion while the system asks for less, in development only; a no-op in production. */
export { enableMotion } from './host/host.js';
export type { MotionHostOptions, MotionDriver, MotionCompiled, MotionDelivery, MotionDeclaration, MotionWrite, MotionVocabulary, MotionKernelSeams } from './types.js';
