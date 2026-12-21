/**
 * **`@verajs/motion/pointer-css` — the pointer scrub driver written as CSS** for the lean host: a `play: 'scroll'`
 * element with a `pointer` source follows the pointer over the window or its anchor, each property a paused animation
 * seeked by a registered custom property, with no animation loop of its own. `@verajs/motion/scroll` is the full driver.
 *
 *     wireDirectives([motion, pointerCss]);
 */
export { pointerCss } from './host/pointer-css.js';
