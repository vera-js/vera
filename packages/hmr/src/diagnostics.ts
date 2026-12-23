/**
 * **`@verajs/hmr`'s diagnostics, keyed by code — DEVELOPMENT ONLY** (referenced behind `__DEV__`; production drops it and
 * prints the shared short line). `scripts/sync-diagnostics.mjs` publishes it as `packages/hmr/diagnostics.json`, the docs
 * pages at `https://verajs.dev/e/<code>`.
 */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'hmr-no-core': () => [
    "was wired where core's `customElements.define` wrapper is not installed, so a swap would replace core's lifecycle callbacks instead of running inside them.",
    'Import `@verajs/core` before wiring, and wire hmr through core\'s `wire`: `wire([renderer, hmr])`.',
  ],
  'hmr-defined-first': (tag) => [
    `<${tag}> was defined before @verajs/hmr was wired, so its registration is the real class and cannot be redefined.`,
    "Wire hmr in a module of its own, without a top-level await, and import that module on the entry's first line.",
  ],
  'hmr-reload': (tag, reason) => [
    `<${tag}> changed in a way a live element cannot take (${reason}), so a reload was requested.`,
    'Cancel the `vera-hmr-reload` event on the window to handle it yourself (a preview frame, for instance).',
  ],
};
