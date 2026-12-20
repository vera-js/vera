/**
 * **`@verajs/motion/host-ssr` — the lean host on a server**: `renderHostMotion(document, { wire })` serves the play
 * elements, and `scrollElements(wire)` is the `only` that hands the scroll elements to classic's `renderMotion`.
 *
 *     const wire = [motion({ play: 0.6 }), intersection, scroll];
 *     renderHostMotion(document, { wire });
 *     renderMotion(document, { wire, only: scrollElements(wire) });
 */
export { renderHostMotion, scrollElements } from './host/serve.js';
export type { RenderHostMotionReport } from './host/serve.js';
