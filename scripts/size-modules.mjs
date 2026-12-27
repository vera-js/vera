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
import { readFileSync } from 'node:fs';

export const MODULES = [
  { pkg: 'core', dist: 'packages/core/dist/vera.min.js', what: 'state (incl. Map and Set), hooks, lifecycle, render' },
  { pkg: 'lite', dist: 'packages/lite/dist/vera-lite.min.js', what: 'the lite tier: `define`, `signal`, `html`, a renderer that patches in place' },
  { pkg: 'static', dist: 'packages/static/dist/vera-static.min.js', what: 'the static tier: `define` and `html` rendered once into markup, values never code' },
  { pkg: 'renderer', dist: 'packages/renderer/dist/vera-renderer.min.js', what: 'keyed template renderer, refs, `hold`' },
  { pkg: 'router', dist: 'packages/router/dist/vera-router.min.js', what: 'nested routes, params, wildcards, redirects, scroll memory' },
  { pkg: 'autoloader', dist: 'packages/autoloader/dist/vera-autoloader.min.js', what: 'lazy component discovery' },
  { pkg: 'styles', dist: 'packages/styles/dist/vera-styles.min.js', what: '`static styles` adoption, shadow and light DOM' },
  { pkg: 'styles-css', dir: 'styles', dist: 'packages/styles/dist/vera-styles-css.min.js', what: '`data-vd-css`: scoped CSS written in markup, sanitized, hashed and delivered once per tree' },
  { pkg: 'styles-css-served', dir: 'styles', dist: 'packages/styles/dist/vera-styles-css-served.min.js', what: '`data-vd-css` for rules a server wrote: counted and removed after the last user' },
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
  { pkg: 'renderer-allow-refresh', dir: 'renderer', dist: 'packages/renderer/dist/vera-renderer-allow-refresh.min.js', what: '`allowRefresh(rule)` — lets a page bind its own `<meta http-equiv="refresh">`' },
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
  { pkg: 'directives', dist: 'packages/directives/dist/vera-directives-reactivity.min.js', what: 'the engine — registry, activation, context, delegation (core external)' },
  { pkg: 'directives-standalone', dir: 'directives', dist: 'packages/directives/dist/vera-directives-standalone.min.js', what: 'the engine with its own store, for a page running no vera' },
  { pkg: 'directives-core', dir: 'directives', dist: 'packages/directives/dist/vera-directives-core.min.js', what: 'the kernel alone: find, wire, watch, rebuild, tear down' },
  { pkg: 'directives-untrusted', dir: 'directives', dist: 'packages/directives/dist/vera-directives-untrusted.min.js', what: 'data-vd-untrusted refuses (opt-in)' },
  { pkg: 'directives-allow-refresh', dir: 'directives', dist: 'packages/directives/dist/vera-directives-allow-refresh.min.js', what: '`allowRefresh(rule)` for `interactions({ allowRefresh })`' },
  { pkg: 'directives-expressions', dir: 'directives', dist: 'packages/directives/dist/vera-directives-expressions.min.js', what: 'the expression tier — arithmetic, comparisons, calls' },
  { pkg: 'directives-interactions', dir: 'directives', dist: 'packages/directives/dist/vera-directives-interactions.min.js', what: 'the interaction pack — events, reflections, state' },
  { pkg: 'directives-poll', dir: 'directives', dist: 'packages/directives/dist/vera-directives-poll.min.js', what: '`poll` for `remote({ poll })`: a fetch that asks again on a rhythm' },
  { pkg: 'directives-compile', dir: 'directives', dist: 'packages/directives/dist/vera-directives-compile.min.js', what: 'for tools: the expression compiler with a `call`, and which directives an element refuses' },
  { pkg: 'directives-each', dir: 'directives', dist: 'packages/directives/dist/vera-directives-each.min.js', what: '`data-vd-each`: an element for every item of a list' },
  { pkg: 'directives-query', dir: 'directives', dist: 'packages/directives/dist/vera-directives-query.min.js', what: 'the query pack — route, query, list' },
  { pkg: 'directives-sensors', dir: 'directives', dist: 'packages/directives/dist/vera-directives-sensors.min.js', what: 'the sensors pack — environment to state' },
  { pkg: 'directives-remote', dir: 'directives', dist: 'packages/directives/dist/vera-directives-remote.min.js', what: 'the remote pack — server-driven interactions' },
  /** The @verajs/motion package: the server emitter, then the lean host and its modules. */
  { pkg: 'motion-ssr', dir: 'motion', dist: 'packages/motion/dist/vera-motion-ssr.min.js', what: 'renderMotion — mark a server document, emit its sheet' },
  /** The lean host on the directives kernel, its play-once driver and its opt-in modules. */
  { pkg: 'motion', dir: 'motion', dist: 'packages/motion/dist/vera-motion.min.js', what: 'the whole motion bundle — the lean host, play-once, scroll and pointer drivers and presets, wired by motion; no kernel' },
  { pkg: 'motion-host', dir: 'motion', dist: 'packages/motion/dist/vera-motion-host.min.js', what: 'the lean host — data-vd-motion compiled into content-named rules, on the kernel' },
  { pkg: 'motion-intersection', dir: 'motion', dist: 'packages/motion/dist/vera-motion-intersection.min.js', what: 'the play-once driver — the trigger and the transition rules' },
  { pkg: 'motion-kinetics', dir: 'motion', dist: 'packages/motion/dist/vera-motion-kinetics.min.js', what: 'the scrub driver — native view() where it can, one scroll variable where it cannot' },
  { pkg: 'motion-pointer', dir: 'motion', dist: 'packages/motion/dist/vera-motion-pointer.min.js', what: 'the pointer scrub as CSS — a paused animation per property seeked by a registered --vm-p' },
  { pkg: 'motion-tilt', dir: 'motion', dist: 'packages/motion/dist/vera-motion-tilt.min.js', what: 'the device tilt as pointer sources' },
  { pkg: 'motion-scroll', dir: 'motion', dist: 'packages/motion/dist/vera-motion-scroll.min.js', what: 'the native-only scrub driver — view() through @keyframes, the finished state where an engine has none' },
  { pkg: 'motion-paint', dir: 'motion', dist: 'packages/motion/dist/vera-motion-paint.min.js', what: 'the paint vocabulary for scroll elements — rows handed to the scroll driver' },
  { pkg: 'motion-path', dir: 'motion', dist: 'packages/motion/dist/vera-motion-path.min.js', what: 'motion along a path for scroll elements — rows handed to the scroll driver' },
  { pkg: 'motion-sequence', dir: 'motion', dist: 'packages/motion/dist/vera-motion-sequence.min.js', what: 'an image sequence drawn by scroll — rows and its drawer handed to the scroll driver' },
  { pkg: 'motion-split', dir: 'motion', dist: 'packages/motion/dist/vera-motion-split.min.js', what: 'split an element\'s text into chars, words or lines, each piece animated' },
  { pkg: 'motion-host-ssr', dir: 'motion', dist: 'packages/motion/dist/vera-motion-host-ssr.min.js', what: 'the lean host on a server — play elements served, scroll elements handed to renderMotion' },
  { pkg: 'motion-presets', dir: 'motion', dist: 'packages/motion/dist/vera-motion-presets.min.js', what: 'named motions for the lean host' },
  { pkg: 'motion-springs', dir: 'motion', dist: 'packages/motion/dist/vera-motion-springs.min.js', what: 'spring easings for the lean host' },
  { pkg: 'motion-starter', dir: 'motion', dist: 'packages/motion/dist/vera-motion-starter.min.js', what: 'the reveal page in one file: the kernel and the whole motion bundle' },
  { pkg: 'motion-starter-lite', dir: 'motion', dist: 'packages/motion/dist/vera-motion-starter-lite.min.js', what: 'the reveal page at its smallest: the kernel, the lean host, play-once and presets' },
  { pkg: 'motion-stagger', dir: 'motion', dist: 'packages/motion/dist/vera-motion-stagger.min.js', what: 'staggered children for the lean host' },
  { pkg: 'motion-keyframes', dir: 'motion', dist: 'packages/motion/dist/vera-motion-keyframes.min.js', what: 'multi-step plays and loops for the lean host' },
  { pkg: 'motion-tween', dir: 'motion', dist: 'packages/motion/dist/vera-motion-tween.min.js', what: 'a number over time' },
  { pkg: 'motion-playback', dir: 'motion', dist: 'packages/motion/dist/vera-motion-playback.min.js', what: 'an element\'s motion from script' },
  /** The components that are public, by directory; a package joins when it is published (`tests/package-structure.test.mjs`). */
  { pkg: 'components/select', dist: 'packages/components/select/dist/vera-select.min.js', what: '`<vera-select>` — a styled, accessible, form-associated select; its own file, which imports core, three renderer modules and @verajs/hooks/selectable' },
  { pkg: 'select-elements', dir: 'components/select', dist: 'packages/components/select/dist/vera-select-elements.min.js', what: 'the select class without registering it — for a page that defines its own tag; its own file, which imports what select\'s does' },
  { pkg: 'select-fonts', dir: 'components/select', dist: 'packages/components/select/dist/vera-select-fonts.min.js', what: 'a select of fonts: each option previewed in its own font, loaded once in sight; its own file, which imports nothing' },
  { pkg: 'select-window', dir: 'components/select', dist: 'packages/components/select/dist/vera-select-window.min.js', what: 'a long select\'s rows, only those in view: select loads it itself once its options pass 200; its own file, which imports core and the keyed renderer module' },
  /** `@verajs/hooks`, per entry as directives is: one file per hook, and a page loads only the hooks it uses. */
  { pkg: 'hooks-anchor', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-anchor.min.js', what: 'a layer placed on its target while open, headless' },
  { pkg: 'hooks-announce', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-announce.min.js', what: 'what a screen reader hears, through one live region per document' },
  { pkg: 'hooks-focus-handoff', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-focus-handoff.min.js', what: 'the focus goes on to the next row when its own leaves the list' },
  { pkg: 'hooks-labeled', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-labeled.min.js', what: 'a control wired to its label, hint, count and errors by id references' },
  { pkg: 'hooks-light-dismiss', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-light-dismiss.min.js', what: 'outside-press and Escape dismissal, headless' },
  { pkg: 'hooks-selectable', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-selectable.min.js', what: 'the select behavior, headless and with no trigger; its own file, which imports core and @verajs/hooks/light-dismiss' },
  { pkg: 'hooks-roving-focus', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-roving-focus.min.js', what: 'one tab stop for a group, moved by the arrow keys, Home and End' },
  { pkg: 'hooks-sortable', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-sortable.min.js', what: 'items of one list or several put in order by drag, keys or buttons, headless' },
  { pkg: 'hooks-typeahead', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-typeahead.min.js', what: 'type to jump, pure: a buffer, the caller\'s clock and rows' },
  { pkg: 'hooks-virtual-range', dir: 'hooks', dist: 'packages/hooks/dist/vera-hooks-virtual-range.min.js', what: 'which rows of a long list to render, as arithmetic over their sizes' },
];

/**
 * **The name a reader writes to import a row's file**: its package's name and the `exports` subpath whose target is that
 * file, the root first. Derived, never written by hand: the README's table printed `@verajs/directives/directives-core`
 * and the rest, names no `exports` map holds, while a second table used hand labels that the first one ignored. A row
 * whose file no subpath exports throws, because a size claimed under a name nobody can import is no claim.
 *
 * @param {{ pkg: string, dir?: string, dist: string }} m
 * @returns {string}
 */
export const specifier = (m) => {
  const dir = `packages/${m.dir ?? m.pkg}/`;
  const manifest = JSON.parse(readFileSync(new URL(`../${dir}package.json`, import.meta.url), 'utf8'));
  if (!m.dist.startsWith(dir)) throw new Error(`${m.pkg}: its file ${m.dist} is not in ${dir}`);
  const file = `./${m.dist.slice(dir.length)}`;
  /** Every path a condition object can resolve to, at any depth. */
  const targets = (value) => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(targets) : []);
  const subpaths = Object.keys(manifest.exports ?? {}).filter((key) => targets(manifest.exports[key]).includes(file));
  if (subpaths.length === 0) throw new Error(`${m.pkg}: no subpath of ${manifest.name}'s exports resolves to ${file}`);
  /** The root when it is one of them, else the first listed: the manifest's own order, the one a reader sees. */
  const subpath = subpaths.includes('.') ? '.' : subpaths[0];
  return subpath === '.' ? manifest.name : `${manifest.name}${subpath.slice(1)}`;
};
