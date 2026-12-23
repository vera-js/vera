/**
 * **`@verajs/motion/starter` — the reveal page in one file**: the directives kernel and the whole motion bundle
 * (`@verajs/motion`: the lean host, the play-once, scroll and pointer drivers, the presets), built as one bundle. A page
 * that reveals on scroll loads this alone:
 *
 *     import { wireDirectives, motion } from '@verajs/motion/starter';
 *     wireDirectives([motion({ play: 0.6 })]);
 *
 * The kernel is inside this file, so wire every other motion pack through THIS file's `wireDirectives` (the packs
 * carry no kernel of their own). A page that also loads `@verajs/directives/core` runs two kernels, which the second
 * one to boot says in development (`kernel-twice`): load one or the other.
 */
export { deactivate, namespace, observe, strict, trust, wireDirectives } from '@verajs/directives/core';
export * from './root-entry.js';
