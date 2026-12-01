/**
 * **`@verajs/motion/transition` — the play-once driver** for the lean host: an element plays its transition when it
 * scrolls into view, and reverses when it leaves through the bottom.
 *
 *     wireDirectives([motion({ play: 0.6 }), transition]);
 */
export { transition } from './host/transition.js';
