/**
 * **`@verajs/motion/scroll-css` — the native scrub driver** for the lean host: `play: 'scroll'` elements follow their
 * pass through the viewport on the platform's own `animation-timeline: view()`, with no script per frame. An engine
 * without scroll-driven animations shows each element's finished state instead; `@verajs/motion/scroll` is the full
 * driver, for pages that need the scrub everywhere.
 *
 *     wireDirectives([motion, scrollCss]);
 */
export { scrollCss } from './host/scroll-css.js';
