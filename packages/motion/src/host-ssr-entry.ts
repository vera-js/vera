/**
 * **`@verajs/motion/host-ssr` — the lean server**: `renderHostMotion(document, { wire })` serves every element the lean
 * client plays (played elements and CSS scrubs), from the page's own `wire`. A page that wires `./kinetics` imports
 * `renderHostMotion` from `@verajs/motion/ssr` instead, which serves kinetics' elements too; here they are skipped and
 * named once in the report (`motion-ssr-kinetics-unwired`).
 *
 *     const wire = [motionHost({ play: 0.6 }), intersection, scroll];
 *     renderHostMotion(document, { wire });
 */
import { serveWith } from './host/serve.js';

export const renderHostMotion = serveWith();
export type { RenderHostMotionOptions, RenderHostMotionReport } from './host/serve.js';
export type { MotionServerPage } from './types.js';
