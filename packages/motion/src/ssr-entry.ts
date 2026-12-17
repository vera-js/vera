/**
 * **`@verajs/motion/ssr` — the whole page on a server**: `renderHostMotion(document, { wire })`, the lean server's pass
 * with kinetics' own beside it, so a page that wires `./kinetics` serves every element with one call and the client's
 * `wire` unchanged. `renderMotion(document, { … })` is kinetics' pass alone, kept for its own options (`diagnostics`,
 * `nonce`, `inline`). Its own entry so neither a page's bundle nor a lean server carries kinetics' generator.
 *
 *     const wire = [motionHost({ play: 0.6 }), intersection, scroll, kinetics];
 *     renderHostMotion(document, { wire });
 */
import { serveWith } from './host/serve.js';
import { renderMotion, serveMotion } from './ssr.js';

export { renderMotion };
/** Kinetics' pass as this call's (`'host'`): its sheet is tagged so a standalone `renderMotion` on the same document
 *  tells the two calls apart (`motion-ssr-served-twice`), and it writes no diagnostics script, as the host's pass writes
 *  none: the call's problems come back in its report. */
export const renderHostMotion = serveWith((doc, options) => serveMotion(doc, { ...options, diagnostics: false }, 'host'));
export type { RenderHostMotionOptions, RenderHostMotionReport } from './host/serve.js';
export type { MotionServerPage } from './types.js';
