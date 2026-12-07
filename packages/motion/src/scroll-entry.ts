/**
 * **`@verajs/motion/scroll` — the scrub driver** for the lean host: an element with `play: 'scroll'` follows its passage
 * through the viewport, on the engine's own `view()` timeline where it can, and on one scroll variable where it cannot.
 *
 *     wireDirectives([motion, scroll]);
 */
export { scroll } from './host/scroll.js';
