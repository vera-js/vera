/**
 * `@verajs/motion/ssr` — the server half alone: mark a document, emit its sheet.
 * Its own entry so a page's bundle never carries the emitter.
 */
export { renderMotion } from './ssr.js';
