/**
 * **`@verajs/motion/kinetics` — the scrub driver** for the lean host: an element with `play: 'scroll'` follows the scroll,
 * run by the classic motion runtime (tiers, inertia, pin, anchor and ranges, progress, stagger, `when`, `run-once`).
 *
 *     wireDirectives([motionHost, kinetics]);
 *     wireDirectives([motionHost, kinetics({ inertia: 0.2 })]);
 *
 * `wireFunctions` and `EVENTS` are exported from here because they reach the runtime THIS bundle carries: a bundle
 * inlines its own copy of the function registry, so a page registers its tick functions through the driver it wired.
 */
export { kinetics } from './host/kinetics.js';
export type { KineticsOptions } from './host/kinetics.js';
export { wireFunctions } from './functions.js';
export { EVENTS } from './events.js';
