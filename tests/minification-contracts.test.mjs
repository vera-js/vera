/**
 * What minification must not do.
 *
 * Production applies four transformations the development build does not: property mangling,
 * `__DEV__` folding, `drop_console: ['log']`, and workspace inlining. Until now these were verified
 * only by "the other suites still pass", plus a manual check I ran by hand during the 2026-08-22
 * audit. Manual checks do not survive contact with a busy week.
 *
 * These assertions read the SHIPPED bundles directly rather than importing them, because what is
 * being tested is a property of the artifact, not of its behavior.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { init, parse } from 'es-module-lexer';
import { packageDirs } from '../scripts/packages.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const PROD = {
  core: 'packages/core/dist/vera.min.js',
  lite: 'packages/lite/dist/vera-lite.min.js',
  static: 'packages/static/dist/vera-static.min.js',
  jsx: 'packages/jsx/dist/vera-jsx.min.js',
  'jsx-standalone': 'packages/jsx/dist/vera-jsx-standalone.min.js',
  renderer: 'packages/renderer/dist/vera-renderer.min.js',
  hydration: 'packages/renderer/dist/vera-renderer-hydration.min.js',
  'hydrate-slots': 'packages/renderer/dist/vera-renderer-hydrate-slots.min.js',
  router: 'packages/router/dist/vera-router.min.js',
  inserts: 'packages/inserts/dist/vera-inserts.min.js',
  styles: 'packages/styles/dist/vera-styles.min.js',
  'styles-css': 'packages/styles/dist/vera-styles-css.min.js',
  'styles-css-served': 'packages/styles/dist/vera-styles-css-served.min.js',
  autoloader: 'packages/autoloader/dist/vera-autoloader.min.js',
  collections: 'packages/store/dist/vera-store-collections.min.js',
  keyed: 'packages/renderer/dist/vera-renderer-keyed.min.js',
  slots: 'packages/renderer/dist/vera-renderer-slots.min.js',
  namespaces: 'packages/renderer/dist/vera-renderer-namespaces.min.js',
  elements: 'packages/renderer/dist/vera-renderer-elements.min.js',
  'native-elements': 'packages/renderer/dist/vera-renderer-native-elements.min.js',
  'multi-window': 'packages/renderer/dist/vera-renderer-multi-window.min.js',
  until: 'packages/renderer/dist/vera-renderer-until.min.js',
  'renderer-allow-refresh': 'packages/renderer/dist/vera-renderer-allow-refresh.min.js',
  spread: 'packages/renderer/dist/vera-renderer-spread.min.js',
  tag: 'packages/renderer/dist/vera-renderer-tag.min.js',
  'light-dismiss': 'packages/hooks/dist/vera-hooks-light-dismiss.min.js',
  'hooks-anchor': 'packages/hooks/dist/vera-hooks-anchor.min.js',
  'hooks-announce': 'packages/hooks/dist/vera-hooks-announce.min.js',
  'hooks-focus-handoff': 'packages/hooks/dist/vera-hooks-focus-handoff.min.js',
  'hooks-labeled': 'packages/hooks/dist/vera-hooks-labeled.min.js',
  'hooks-roving-focus': 'packages/hooks/dist/vera-hooks-roving-focus.min.js',
  'hooks-sortable': 'packages/hooks/dist/vera-hooks-sortable.min.js',
  'hooks-typeahead': 'packages/hooks/dist/vera-hooks-typeahead.min.js',
  'hooks-virtual-range': 'packages/hooks/dist/vera-hooks-virtual-range.min.js',
  /** Plain functions over options: it takes only a type from listbox, so nothing of core's is in it. */
  'select-fonts': 'packages/components/select/dist/vera-select-fonts.min.js',
  directives: 'packages/directives/dist/vera-directives.min.js',
  'directives-standalone': 'packages/directives/dist/vera-directives-standalone.min.js',
  'directives-core': 'packages/directives/dist/vera-directives-core.min.js',
  'directives-expressions': 'packages/directives/dist/vera-directives-expressions.min.js',
  'directives-untrusted': 'packages/directives/dist/vera-directives-untrusted.min.js',
  'directives-allow-refresh': 'packages/directives/dist/vera-directives-allow-refresh.min.js',
  'directives-poll': 'packages/directives/dist/vera-directives-poll.min.js',
  'directives-compile': 'packages/directives/dist/vera-directives-compile.min.js',
  'directives-each': 'packages/directives/dist/vera-directives-each.min.js',
  'directives-interactions': 'packages/directives/dist/vera-directives-interactions.min.js',
  'directives-query': 'packages/directives/dist/vera-directives-query.min.js',
  'directives-sensors': 'packages/directives/dist/vera-directives-sensors.min.js',
  'directives-remote': 'packages/directives/dist/vera-directives-remote.min.js',
  motion: 'packages/motion/dist/vera-motion.min.js',
  'motion-ssr': 'packages/motion/dist/vera-motion-ssr.min.js',
  'motion-internal': 'packages/motion/dist/vera-motion-internal.min.js',
  'motion-host': 'packages/motion/dist/vera-motion-host.min.js',
  'motion-intersection': 'packages/motion/dist/vera-motion-intersection.min.js',
  'motion-kinetics': 'packages/motion/dist/vera-motion-kinetics.min.js',
  'motion-scroll': 'packages/motion/dist/vera-motion-scroll.min.js',
  'motion-pointer': 'packages/motion/dist/vera-motion-pointer.min.js',
  'motion-tilt': 'packages/motion/dist/vera-motion-tilt.min.js',
  'motion-paint': 'packages/motion/dist/vera-motion-paint.min.js',
  'motion-path': 'packages/motion/dist/vera-motion-path.min.js',
  'motion-sequence': 'packages/motion/dist/vera-motion-sequence.min.js',
  'motion-split': 'packages/motion/dist/vera-motion-split.min.js',
  'motion-host-ssr': 'packages/motion/dist/vera-motion-host-ssr.min.js',
  'motion-presets': 'packages/motion/dist/vera-motion-presets.min.js',
  'motion-starter': 'packages/motion/dist/vera-motion-starter.min.js',
  'motion-starter-lite': 'packages/motion/dist/vera-motion-starter-lite.min.js',
  'motion-springs': 'packages/motion/dist/vera-motion-springs.min.js',
  'motion-stagger': 'packages/motion/dist/vera-motion-stagger.min.js',
  hmr: 'packages/hmr/dist/vera-hmr.min.js',
  'hmr-vite': 'packages/hmr/dist/vera-hmr-vite.min.js',
  'motion-keyframes': 'packages/motion/dist/vera-motion-keyframes.min.js',
  'motion-playback': 'packages/motion/dist/vera-motion-playback.min.js',
  'motion-tween': 'packages/motion/dist/vera-motion-tween.min.js',
};

/**
 * The deliberate exception, and the only one: `@verajs/store` builds **on** core's public API
 * rather than implementing an extension point, so it must import core in every mode instead of
 * inlining it.
 *
 * This is not a preference. `createStore` and core's raw hook (internal) reach module-level state inside core —
 * the tracking cell, `proxyCallbacks` — so a bundle carrying its own copy would set a *different*
 * tracking cell and register into a *different* callback map. Every computed would evaluate once and
 * then never invalidate again: no error, no warning, and only in a production build. That is the
 * exact failure `@verajs/styles` shipped once already.
 *
 * `alwaysExternal` in `packages/store/rollup.config.js` is what holds it, and until this test
 * existed nothing checked that it was still there.
 */
const EXTERNAL_CORE = {
  reactivity: 'packages/store/dist/vera-store.min.js',
  resource: 'packages/store/dist/vera-store-resource.min.js',
  /** `portal` draws through one of core's effects, owned by the component being set up — it must be core's own. */
  portal: 'packages/renderer/dist/vera-renderer-portal.min.js',
  /** A controller's state is a `createStore` store its host's template reads, so both must be in one core. */
  listbox: 'packages/hooks/dist/vera-hooks-selectable.min.js',
  select: 'packages/components/select/dist/vera-select.min.js',
  'select-elements': 'packages/components/select/dist/vera-select-elements.min.js',
  /** Its rows are drawn into select's own template, so it must be the core select's is. */
  'select-window': 'packages/components/select/dist/vera-select-window.min.js',
  'directives-reactivity': 'packages/directives/dist/vera-directives-reactivity.min.js',
};

/**
 * **The components' bundles, read from their directories**: 160 of them, a list too long to keep by hand. Each is built on the
 * framework and keeps every package it uses outside, in both builds, so its rule is one sentence: its production bundle
 * imports exactly what its development one does. A package taken inside instead is a second copy of its module state, core's
 * tracking cell among them.
 */
const COMPONENTS = packageDirs()
  .filter((dir) => dir.startsWith('packages/components/') && existsSync(`${dir}/dist`))
  .flatMap((dir) => readdirSync(`${dir}/dist`).filter((file) => file.endsWith('.min.js')).map((file) => `${dir}/dist/${file}`));
/** The packages a module imports, statically or not, from its syntax: a comment that shows an import is not one. */
const importsOf = (source) => [...new Set(parse(source)[0].map((each) => each.n).filter((name) => name !== undefined))].sort();

// ── cross-bundle contracts ──────────────────────────────────────────────────
//
// These names cross a bundle boundary, so every copy must spell them identically. The renderer
// mangles `/^_[a-z]/`, which is why each of these either starts `_$` or is unprefixed — and why a
// regex added to another package must reserve them. Getting this wrong fails silently: the
// callback simply lands where nothing looks for it.

/** Each bundle is held to the names it READS: hydration, wired beside the renderer, reads a result's strings and values. */
test('the lit template contract survives minification', () => {
  for (const [name, contracts] of [['renderer', ['_$litType$', 'strings', 'values']], ['hydration', ['strings', 'values']]]) {
    const src = read(PROD[name]);
    for (const contract of contracts) {
      assert.ok(src.includes(contract), `${name}: ${contract} must not be mangled`);
    }
  }
});

/**
 * The two halves of the child-position protocol. A third party writes `_$child$` on a value and
 * calls `part._$commit$`, so both names cross a bundle boundary the same way `_$apply$` does — and
 * the renderer mangles `/^_[a-z]/`, which `_$…$` deliberately does not match.
 */
test('the child-position directive protocol survives minification', () => {
  /** Hydration tells a child value and an applier it is adopting — it calls `_$child$` and `_$apply$`, never `_$commit$`. */
  for (const [name, contracts] of [['renderer', ['_$child$', '_$commit$', '_$apply$']], ['hydration', ['_$child$', '_$apply$']]]) {
    const src = read(PROD[name]);
    for (const contract of contracts) {
      assert.ok(src.includes(contract), `${name}: ${contract} must not be mangled`);
    }
  }
});

test('the insert chain priority contract `_p` survives everywhere it is inlined', () => {
  /**
   * `_p` carries the priority order on an insert chain and is read by every inlined copy of
   * `@verajs/inserts`. Mangling it in one bundle and not another makes priorities silently ignored
   * and same-priority registration duplicate instead of replace.
   */
  /**
   * The router is deliberately absent: it carries no registry, so there is no `_p` in its bundle to
   * mangle. That is the point of it importing nothing — the contract stopped being cross-bundle.
   */
  for (const name of ['inserts', 'core']) {
    assert.ok(read(PROD[name]).includes('_p'), `${name}: _p must not be mangled`);
  }
});

test("core's cross-boundary properties survive minification", () => {
  const src = read(PROD.core);
  for (const contract of ['_$h$', '_$g$', '_$c$', '_$r$']) {
    assert.ok(src.includes(contract), `${contract} is public API or read across a boundary`);
  }
});

// ── drop_console ────────────────────────────────────────────────────────────

test('production drops console.log but keeps error and warn', () => {
  /**
   * `drop_console: ['log']`, not `true`. `console.error`/`warn` are how the library reports real
   * failures — the autoloader's load failure, core's hook-registration warning — and dropping them
   * would silence exactly the diagnostics a consumer needs.
   */
  const bundles = Object.entries(PROD).map(([n, p]) => [n, read(p)]);
  const withWarnOrError = bundles.filter(([, src]) => /console\.(error|warn)/.test(src));
  assert.ok(withWarnOrError.length > 0, 'at least one bundle reports failures to the console');

  for (const [name, src] of bundles) {
    assert.doesNotMatch(src, /console\.log\(/, `${name}: console.log should be dropped`);
  }
});

// ── __DEV__ folding ─────────────────────────────────────────────────────────

test('__DEV__ is folded away entirely in production', () => {
  for (const [name, path] of Object.entries(PROD)) {
    assert.doesNotMatch(read(path), /__DEV__/, `${name}: the constant must not reach production`);
  }
});

test('development-only code is absent from production bundles', () => {
  /** The profiler hook and the dev guards live behind `__DEV__`; none may survive the fold. */
  assert.doesNotMatch(read(PROD.renderer), /_profileHook/, 'profiler instrumentation is stripped');
  assert.doesNotMatch(read(PROD.core), /no renderer registered/, 'the dev guard message is stripped');
});

// ── workspace inlining ──────────────────────────────────────────────────────

test('production bundles are standalone — no bare workspace imports', () => {
  for (const [name, path] of Object.entries(PROD)) {
    assert.doesNotMatch(
      read(path),
      /from\s*["']@verajs\//,
      `${name}: production must inline workspace deps, not import them`
    );
  }
});

test("a component's production bundle imports exactly what its development one does", async () => {
  await init;
  assert.deepEqual(importsOf("/* import '@a/shown' */ import '@b/bare'; import { x } from '@a/named'; import('@c/late');"), ['@a/named', '@b/bare', '@c/late'], 'CONTROL: each form of import, and not a comment');
  let onCore = 0;
  const wrong = [];
  for (const path of COMPONENTS) {
    const production = importsOf(read(path));
    const development = importsOf(read(path.replace('/dist/', '/dist/development/').replace(/\.min\.js$/, '.js')));
    if (production.includes('@verajs/core')) onCore++;
    if (production.join() !== development.join()) wrong.push(`${path}: production [${production}], development [${development}]`);
    assert.doesNotMatch(read(path), /console\.log\(|__DEV__/, `${path}: console.log and the constant must not reach production`);
  }
  assert.ok(COMPONENTS.length >= 160 && onCore >= 110, `CONTROL: ${COMPONENTS.length} bundles, ${onCore} of them on core`);
  assert.deepEqual(wrong, [], 'a package inlined in one build alone is a second copy of its state');
});

test('the bundles built on core import it in production rather than inlining it', () => {
  for (const [name, path] of Object.entries(EXTERNAL_CORE)) {
    assert.match(
      read(path),
      /from\s*["']@verajs\/core["']/,
      `${name}: must import core — a second copy means a second tracking cell, and computeds that ` +
        `evaluate once and never invalidate, silently and in production only`
    );
  }
});

/**
 * Everything that is not that exception is standalone, and the two lists have to stay exhaustive or
 * a new package quietly inherits neither rule — which is how a build-config mistake would ship.
 *
 * Private packages are skipped: `shared-utils` and `shared-types` are inlined into every build and
 * never published, so what their own bundle imports is nobody's contract.
 */
test('every published bundle is covered by one of the rules', () => {
  const covered = new Set([...Object.values(PROD), ...Object.values(EXTERNAL_CORE), ...COMPONENTS]);
  const missing = [];
  let examined = 0;
  for (const pkg of packageDirs()) {
    const dir = `${pkg}/dist`;
    if (!existsSync(dir)) continue;
    if (JSON.parse(readFileSync(`${pkg}/package.json`, 'utf8')).private) continue;
    for (const file of readdirSync(dir))
      if (file.endsWith('.min.js')) {
        examined++;
        if (!covered.has(`${dir}/${file}`)) missing.push(`${dir}/${file}`);
      }
  }
  /**
   * **The floor, and it is not hypothetical.** This walk skips any package with no `dist`, so
   * before a build EVERY package is skipped, `missing` is empty, and the test passes having
   * examined nothing — on the guard whose whole purpose is to stop a new package inheriting
   * neither minification rule. An exhaustiveness check that finds nothing to be exhaustive over
   * is not exhaustive, it is absent.
   */
/**
 * **A floor answers "is the corpus non-empty", never "is it the RIGHT corpus".** Repoint the root
 * at a superset, a sibling, or a directory of decoys and a count floor stays green — measured. So
 * this floor names a KNOWN MEMBER too: quantity closes one direction of the fault, identity
 * closes the other. (The gap is the omni engine's, found by turning this audit's own
 * "which direction did this close?" question on the floors it had just written.)
 */
  assert.ok(covered.has('packages/core/dist/vera.min.js'), 'the rule set no longer names core — it is describing a tree this is not');
  assert.ok(
    examined >= 15,
    `only ${examined} production bundle(s) were examined — the walk found nothing, so this rule ` +
      `checked nothing. Run a build before trusting a green here.`
  );
  assert.deepEqual(missing, [], `production bundles checked by no rule:\n  ${missing.join('\n  ')}`);
});

test('development bundles keep workspace deps external', () => {
  /** The mirror of the above: dev keeps them external so the consumer's bundler dedupes. */
  const dev = read('packages/core/dist/development/vera.js');
  assert.match(dev, /from\s*['"]@verajs\/inserts['"]/, 'core imports inserts rather than inlining it');
});

/**
 * `_$veraStyles$` marks a component class whose light-DOM styles are already hoisted. Two copies of
 * `@verajs/styles` on one page have separate module state, so the mark has to live on the class —
 * the one object both are looking at — and both copies must spell it identically. A mangled copy
 * would hoist the same rules a second time, silently and only in production.
 */
test('the style-hoist marker survives minification', () => {
  assert.match(
    read('packages/styles/dist/vera-styles.min.js'),
    /_\$veraStyles\$/,
    'the mark crosses a bundle boundary and must not be mangled'
  );
});
