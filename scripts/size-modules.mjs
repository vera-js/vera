/**
 * The bundles whose sizes are CLAIMED — the one list, imported by both readers.
 *
 * Data only, with no side effects, and that is the point: `bench/size.mjs --snapshot` needs this
 * list, and importing `sync-size-claims.mjs` for it ran that whole script — rewriting the docs as a
 * side effect of taking a measurement.
 *
 * The two readers must agree exactly. `sync-size-claims.mjs --check` compares every module here
 * against the snapshot, so one that is claimed but unsnapshotted reads as stale on every run and no
 * rebuild can clear it. That is what enrolling `@verajs/directives` walked into, with the list
 * written out twice and eight entries added to one copy.
 */
export const MODULES = [
  { pkg: 'core', dist: 'packages/core/dist/vera.min.js', what: 'state (incl. Map and Set), hooks, lifecycle, render' },
  { pkg: 'lite', dist: 'packages/lite/dist/vera-lite.min.js', what: 'the lite tier: `define`, `signal`, `html`, a renderer that patches in place' },
  { pkg: 'static', dist: 'packages/static/dist/vera-static.min.js', what: 'the static tier: `define` and `html` rendered once into markup, values never code' },
  { pkg: 'renderer', dist: 'packages/renderer/dist/vera-renderer.min.js', what: 'keyed template renderer, refs, `hold`' },
  { pkg: 'router', dist: 'packages/router/dist/vera-router.min.js', what: 'nested routes, params, wildcards, redirects, scroll memory' },
  { pkg: 'autoloader', dist: 'packages/autoloader/dist/vera-autoloader.min.js', what: 'lazy component discovery' },
  { pkg: 'styles', dist: 'packages/styles/dist/vera-styles.min.js', what: '`static styles` adoption, shadow and light DOM' },
  { pkg: 'spread', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-spread.min.js', what: '`${spread(props)}` — runtime-named bindings' },
  { pkg: 'tag', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-tag.min.js', what: '`<${tag}>` — runtime tag names, in templates and JSX' },
  { pkg: 'store', dist: 'packages/store/dist/vera-store.min.js', what: 'the standalone store — subscriptions without components' },
  { pkg: 'jsx', dist: 'packages/jsx/dist/vera-jsx.min.js', what: 'the JSX transform + Vite plugin — build-time, never shipped to a page' },
  { pkg: 'standalone', dir: 'jsx', dist: 'packages/jsx/dist/vera-jsx-standalone.min.js', what: 'JSX in the browser with no build — the CodePen path' },
  { pkg: 'collections', dir: 'store', dist: 'packages/store/dist/vera-store-collections.min.js', what: 'reactive `Map` and `Set` in a store' },
  { pkg: 'resource', dir: 'store', dist: 'packages/store/dist/vera-store-resource.min.js', what: 'async data as a reactive cell' },
  { pkg: 'keyed', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-keyed.min.js', what: '`keyed()` — keyed list reconciliation' },
  { pkg: 'native-elements', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-native-elements.min.js', what: '`nativeElements` — `init` on a built-in host (a div, a section…) with a custom element\'s lifecycle, and the components of a window that goes away retired' },
  { pkg: 'multi-window', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-multi-window.min.js', what: '`multiWindow` — components left in a pop-out or an iframe are released when that window closes' },
  { pkg: 'until', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-until.min.js', what: '`until(promise, fallback)` — a promise at a child position: the fallback, then its value' },
  { pkg: 'slots', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-slots.min.js', what: '`<slot>` distribution in a LIGHT-DOM component, and `slotted()`' },
  { pkg: 'namespaces', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-namespaces.min.js', what: 'an `html` template parsed in the namespace of the position it lands in — SVG children of components' },
  { pkg: 'elements', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-elements.min.js', what: 'behavior attached to claimed elements in templates, mounted and unmounted with their instances' },
  { pkg: 'portal', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-portal.min.js', what: 'drawing into another element from a component, in a range of its own' },
  { pkg: 'hydration', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-hydration.min.js', what: 'adopting server-rendered markup — wired BESIDE the renderer (`wire([renderer, hydration])`)' },
  { pkg: 'hydrate-slots', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-hydrate-slots.min.js', what: 'hydrating light-DOM slots — the server\'s light-slot format, read only where both are used (`wire([renderer, hydration, slots, hydrateSlots])`)' },
  { pkg: 'inserts', dist: 'packages/inserts/dist/vera-inserts.min.js', what: 'the extension point' },
  /**
   * `@verajs/directives` enrolls per ENTRY, not as one number, because one number is the thing that
   * misleads here: the root bundle re-exports every pack and reads ~31 KB, while an app wiring the
   * engine plus expressions and interaction ships a third of that and one wiring motion pays more
   * than the rest combined. A single figure would be true of a bundle almost nobody builds.
   */
  { pkg: 'directives', label: 'directives/core', dist: 'packages/directives/dist/vera-directives-core.min.js', what: 'the engine — registry, activation, context, delegation (core external)' },
  { pkg: 'directives-standalone', dir: 'directives', label: 'directives/standalone', dist: 'packages/directives/dist/vera-directives-standalone.min.js', what: 'the engine with its own store, for a page running no vera' },
  { pkg: 'directives-kernel', dir: 'directives', label: 'directives/kernel', dist: 'packages/directives/dist/vera-directives-kernel.min.js', what: 'the kernel alone: find, wire, watch, rebuild, tear down' },
  { pkg: 'directives-expressions', dir: 'directives', label: 'directives/expressions', dist: 'packages/directives/dist/vera-directives-expressions.min.js', what: 'the expression tier — arithmetic, comparisons, calls' },
  { pkg: 'directives-interactions', dir: 'directives', label: 'directives/interactions', dist: 'packages/directives/dist/vera-directives-interactions.min.js', what: 'the interaction pack — events, reflections, state' },
  { pkg: 'directives-query', dir: 'directives', label: 'directives/query', dist: 'packages/directives/dist/vera-directives-query.min.js', what: 'the query pack — route, query, list' },
  { pkg: 'directives-sensors', dir: 'directives', label: 'directives/sensors', dist: 'packages/directives/dist/vera-directives-sensors.min.js', what: 'the sensors pack — environment to state' },
  { pkg: 'directives-remote', dir: 'directives', label: 'directives/remote', dist: 'packages/directives/dist/vera-directives-remote.min.js', what: 'the remote pack — server-driven interactions' },
  { pkg: 'directives-motion', dir: 'directives', label: 'directives/motion', dist: 'packages/directives/dist/vera-directives-motion.min.js', what: 'the motion pack — presets, easings, paint, path, sequence, split' },
  /** The @verajs/motion package (the cut, 2026-09-10) — the three adoption entries. */
  { pkg: 'motion', label: 'motion/core', dist: 'packages/motion/dist/vera-motion.min.js', what: 'the motion engine — compiler + writer, no directives engine, no packs' },
  { pkg: 'motion-ssr', dir: 'motion', label: 'motion/ssr', dist: 'packages/motion/dist/vera-motion-ssr.min.js', what: 'renderMotion — mark a server document, emit its sheet' },
  { pkg: 'motion-client', dir: 'motion', label: 'motion/client', dist: 'packages/motion/dist/vera-motion-client.min.js', what: 'the reader — delivery, drive and functions, no compiler' },
  /** The lean host on the directives kernel, its play-once driver and its opt-in modules. */
  { pkg: 'motion-host', dir: 'motion', label: 'motion/host', dist: 'packages/motion/dist/vera-motion-host.min.js', what: 'the lean host — data-vd-motion compiled into content-named rules, on the kernel' },
  { pkg: 'motion-transition', dir: 'motion', label: 'motion/transition', dist: 'packages/motion/dist/vera-motion-transition.min.js', what: 'the play-once driver — the trigger and the transition rules' },
  { pkg: 'motion-presets', dir: 'motion', label: 'motion/presets', dist: 'packages/motion/dist/vera-motion-presets.min.js', what: 'named motions for the lean host' },
  { pkg: 'motion-springs', dir: 'motion', label: 'motion/springs', dist: 'packages/motion/dist/vera-motion-springs.min.js', what: 'spring easings for the lean host' },
  { pkg: 'motion-stagger', dir: 'motion', label: 'motion/stagger', dist: 'packages/motion/dist/vera-motion-stagger.min.js', what: 'staggered children for the lean host' },
  /** The components and hooks that are public, by directory; a package joins when it is published (`tests/package-structure.test.mjs`). */
  { pkg: 'components/select', dist: 'packages/components/select/dist/vera-select.min.js', what: '`<vera-select>` — a styled, accessible, form-associated select; its own file, which imports core, three renderer modules and @vera-hooks/listbox' },
  { pkg: 'select-elements', dir: 'components/select', subpath: 'elements', dist: 'packages/components/select/dist/vera-select-elements.min.js', what: 'the select class without registering it — for a page that defines its own tag; its own file, which imports what select\'s does' },
  { pkg: 'hooks/listbox', dist: 'packages/hooks/listbox/dist/vera-listbox.min.js', what: 'the select behavior, headless; its own file, which imports core and @vera-hooks/light-dismiss' },
  { pkg: 'hooks/light-dismiss', dist: 'packages/hooks/light-dismiss/dist/vera-light-dismiss.min.js', what: 'outside-press and Escape dismissal, headless' },
];