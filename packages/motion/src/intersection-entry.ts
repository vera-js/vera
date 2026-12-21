/**
 * **`@verajs/motion/intersection` — the play-once driver** for the lean host: an element plays its transition when
 * it scrolls into view, and reverses when it leaves through the bottom.
 *
 *     wireDirectives([motionHost({ play: 0.6 }), intersection]);
 */
export { intersection } from './host/intersection.js';
