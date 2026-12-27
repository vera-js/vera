/**
 * **The inverse of `tests/docs-imports.test.mjs`: an export nobody documented.**
 *
 * That file asks whether every documented name exists. This one asks whether every name that exists
 * is documented — which is the question that catches an internal escaping into a published entry
 * point, where it becomes a compatibility promise nobody meant to make and nobody can find.
 *
 * It is a weak check by construction: a name mentioned anywhere in any `.md` or `.txt` counts.
 * That is deliberate. The point is not to police how well a thing is written up, only to make a
 * *silent* export impossible — adding one to the public surface now requires writing its name down
 * somewhere, which is the moment to notice you did not mean to export it.
 *
 * Two real leaks were found by running this the first time: `@verajs/store`'s `collectionMethod`
 * and `GLOBAL`, which were the old `'collection'` extension point's building blocks (both retired
 * with it, 2026-09-27), and `@verajs/renderer/tag`'s `jsxName` and `BOOLEAN_ATTRIBUTES`, which exist so
 * `tests/jsx-name-mapping.test.mjs` can hold them against `@verajs/jsx`'s deliberate second copy.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { walkFiles, readIfPresent } from './walk.mjs';
import { JSDOM } from 'jsdom';
import { distUrl, isProduction, NO_PRODUCTION_BUILD } from './dist.mjs';
import { fsPath } from '../scripts/fs-path.mjs';
import { COMPONENT_MODULES, COMPONENT_SHEETS, LOADED_BY_ITS_COMPONENT } from './component-exports.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'Event', 'CustomEvent', 'MouseEvent', 'PopStateEvent', 'NodeFilter', 'Comment', 'Text', 'MutationObserver', 'ShadowRoot', 'Document', 'location', 'history', 'performance'])
  globalThis[key] = dom.window[key];
globalThis.requestAnimationFrame = (fn) => dom.window.setTimeout(() => fn(0), 0);
globalThis.cancelAnimationFrame = (id) => dom.window.clearTimeout(id);

/** Every published entry point, by the specifier a consumer writes. The components' come from their manifests. */
const PACKAGES = {
  ...Object.fromEntries(COMPONENT_MODULES.filter((specifier) => !(specifier in LOADED_BY_ITS_COMPONENT)).map((specifier) => [specifier, specifier.slice(1)])),
  '@verajs/core': 'core',
  '@verajs/lite': 'lite',
  '@verajs/static': 'static',
  '@verajs/renderer': 'renderer',
  '@verajs/renderer/keyed': 'renderer/keyed',
  '@verajs/renderer/native-elements': 'renderer/native-elements',
  '@verajs/renderer/multi-window': 'renderer/multi-window',
  '@verajs/renderer/until': 'renderer/until',
  '@verajs/renderer/allow-refresh': 'renderer/allow-refresh',
  '@verajs/renderer/slots': 'renderer/slots',
  '@verajs/renderer/namespaces': 'renderer/namespaces',
  '@verajs/renderer/elements': 'renderer/elements',
  '@verajs/renderer/portal': 'renderer/portal',
  '@verajs/renderer/spread': 'renderer/spread',
  '@verajs/renderer/hydration': 'renderer/hydration',
  '@verajs/renderer/hydrate-slots': 'renderer/hydrate-slots',
  '@verajs/renderer/tag': 'renderer/tag',
  '@verajs/renderer/profiler': 'renderer/profiler',
  '@verajs/router': 'router',
  '@verajs/autoloader': 'autoloader',
  '@verajs/styles': 'styles',
  '@verajs/styles/css': 'styles/css',
  '@verajs/styles/css-served': 'styles/css-served',
  '@verajs/store': 'store',
  '@verajs/store/collections': 'store/collections',
  '@verajs/store/resource': 'store/resource',
  '@verajs/inserts': 'inserts',
  '@verajs/jsx': 'jsx',
  '@verajs/hooks/anchor': 'hooks/anchor',
  '@verajs/hooks/announce': 'hooks/announce',
  '@verajs/hooks/labeled': 'hooks/labeled',
  '@verajs/hooks/focus-handoff': 'hooks/focus-handoff',
  '@verajs/hooks/light-dismiss': 'hooks/light-dismiss',
  '@verajs/hooks/selectable': 'hooks/selectable',
  '@verajs/hooks/roving-focus': 'hooks/roving-focus',
  '@verajs/hooks/sortable': 'hooks/sortable',
  '@verajs/hooks/typeahead': 'hooks/typeahead',
  '@verajs/hooks/virtual-range': 'hooks/virtual-range',
  '@verajs/directives': 'directives',
  '@verajs/directives/reactivity': 'directives/reactivity',
  '@verajs/directives/core': 'directives/core',
  '@verajs/directives/standalone': 'directives/standalone',
  '@verajs/directives/interactions': 'directives/interactions',
  '@verajs/directives/allow-refresh': 'directives/allow-refresh',
  '@verajs/directives/poll': 'directives/poll',
  '@verajs/directives/compile': 'directives/compile',
  '@verajs/directives/each': 'directives/each',
  '@verajs/directives/expressions': 'directives/expressions',
  '@verajs/directives/untrusted': 'directives/untrusted',
  '@verajs/directives/remote': 'directives/remote',
  '@verajs/directives/query': 'directives/query',
  '@verajs/directives/sensors': 'directives/sensors',
  '@verajs/motion': 'motion',
  '@verajs/motion/ssr': 'motion/ssr',
  '@verajs/motion/host': 'motion/host',
  '@verajs/motion/intersection': 'motion/intersection',
  '@verajs/motion/kinetics': 'motion/kinetics',
  '@verajs/motion/scroll': 'motion/scroll',
  '@verajs/motion/pointer': 'motion/pointer',
  '@verajs/motion/tilt': 'motion/tilt',
  '@verajs/motion/paint': 'motion/paint',
  '@verajs/motion/path': 'motion/path',
  '@verajs/motion/sequence': 'motion/sequence',
  '@verajs/motion/split': 'motion/split',
  '@verajs/motion/host-ssr': 'motion/host-ssr',
  '@verajs/motion/presets': 'motion/presets',
  '@verajs/motion/starter': 'motion/starter',
  '@verajs/motion/starter-lite': 'motion/starter-lite',
  '@verajs/motion/springs': 'motion/springs',
  '@verajs/motion/stagger': 'motion/stagger',
  '@verajs/motion/keyframes': 'motion/keyframes',
  '@verajs/motion/playback': 'motion/playback',
  '@verajs/motion/tween': 'motion/tween',
};

/**
 * Resolved from source rather than a bundle, because these publish their `src` directly — the same
 * two `docs-imports` treats this way, and for the same reason. They were left out of this check
 * entirely until `@verajs/ssr`'s `hoistedStyles` turned up in the public surface with no mention
 * anywhere: an internal `Map` of hoisted `@scope` blocks that `renderToString` already returns the
 * relevant half of.
 */
const SOURCE_PACKAGES = {
  '@verajs/ssr': '../packages/ssr/dist/vera/index.js',
  '@verajs/ssr/named-references': '../packages/ssr/dist/vera/named-references.js',
};

const root = fsPath(new URL('..', import.meta.url));
const docs = [];
/** `internal/` is a separate private repo cloned in here, and is not documentation of this one. */
docs.push(
  ...walkFiles(root, /\.(md|txt)$/, {
    ignore: ['node_modules', 'dist', '.git', 'internal', '.wireit', '.changeset'],
  }).filter((file) => !/CHANGELOG/i.test(file))
);

const prose = docs.map(readIfPresent).filter((text) => text !== null).join('\n');

test('the docs are actually being read', () => {
  assert.ok(docs.length > 10, `expected the documentation, found ${docs.length} files`);
  assert.ok(prose.includes('createStore'), 'and expected it to mention the API');
});

/** A stylesheet has no export to name, so its own specifier must be written down: a reader cannot link a file nobody mentions. */
const unnamed = (sheets, text) => sheets.filter((specifier) => !text.includes(specifier));

test('every stylesheet a component ships is named somewhere in the documentation', () => {
  assert.ok(COMPONENT_SHEETS.length >= 25, `CONTROL: ${COMPONENT_SHEETS.length} stylesheets read`);
  assert.deepEqual(unnamed(['@vera-components/badge/not-there.css'], prose), ['@vera-components/badge/not-there.css'], 'PLANT: a sheet no page names');
  assert.deepEqual(unnamed(COMPONENT_SHEETS, prose), [], 'name each in its README');
});

test('every public export is named somewhere in the documentation', async () => {
  const undocumented = [];
  const entries = [
    ...Object.entries(PACKAGES).map(([specifier, bundle]) => [specifier, bundle, null]),
    ...Object.entries(SOURCE_PACKAGES).map(([specifier, path]) => [specifier, null, path]),
  ];
  for (const [specifier, bundle, path] of entries) {
    if (bundle && isProduction && NO_PRODUCTION_BUILD.has(bundle)) continue;
    const module = await import(path ? new URL(path, import.meta.url).href : distUrl(bundle));
    for (const name of Object.keys(module)) {
      /** `default` is the module, not a name anyone writes. */
      if (name === 'default') continue;
      if (!new RegExp(`\\b${name.replace(/[$]/g, '\\$')}\\b`).test(prose)) undocumented.push(`${specifier} exports "${name}"`);
    }
  }
  assert.deepEqual(
    undocumented,
    [],
    `these are public API and appear in no .md or .txt in the repo:\n  ${undocumented.join('\n  ')}\n` +
      `Either document what they are for, or stop exporting them.`
  );
});
