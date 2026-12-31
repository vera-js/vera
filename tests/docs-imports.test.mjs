/**
 * Every `import { … } from '@verajs/…'` in the documentation must name something the package
 * actually exports.
 *
 * This is the gap the 2026-08-25 audit found the hard way. `tests/docs-recipes.test.mjs` executes
 * blocks marked `<!-- recipe -->`, which is a strong check on the blocks that carry the marker and
 * no check at all on the prose around them — and prose is where the API names live. When `insert`
 * became `wire` and `setRenderer` was removed, the code changed and 23 references did not; the
 * suite stayed green throughout, because none of them were recipes.
 *
 * Every doc file is discovered rather than listed, so a new one is covered the day it is written.
 * Names are checked against the **built artifacts**, so this fails on a rename the moment the
 * package is rebuilt.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { distUrl, isProduction, NO_PRODUCTION_BUILD } from './dist.mjs';
import { fsPath } from '../scripts/fs-path.mjs';
import { ROOT, packageDirs } from '../scripts/packages.mjs';
import { COMPONENT_MODULES } from './component-exports.mjs';

/**
 * **A package's stylesheet subpath** (`@vera-components/textarea/textarea.css`, an attribute package's look as a file):
 * real when that package's `exports` declares it. It names no JS export, so it is read from the manifest, not loaded.
 * `./kit` is a file too: a tag to import by itself.
 */
const manifests = new Map(packageDirs().map((dir) => {
  const manifest = JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8'));
  return [manifest.name, manifest];
}));
export const declaresSheet = (specifier, byName = manifests) => {
  const match = /^(@[^/]+\/[^/]+)\/(.+\.css|kit)$/.exec(specifier);
  return match !== null && typeof byName.get(match[1])?.exports?.[`./${match[2]}`] === 'string';
};

test('a stylesheet subpath counts only when the package declares it (CONTROL and PLANT)', () => {
  const byName = new Map([['@vera-components/x', { exports: { '.': {}, './x.css': './dist/vera-x.css' } }]]);
  assert.equal(declaresSheet('@vera-components/x/x.css', byName), true, 'CONTROL: a declared sheet');
  assert.equal(declaresSheet('@vera-components/x/y.css', byName), false, 'PLANT: an undeclared sheet');
  assert.equal(declaresSheet('@vera-components/x', byName), false, 'a bare package is not a sheet');
});

/**
 * The renderer builds two `TreeWalker`s at import time, so it needs a DOM before it is loaded. The directives kernel's
 * development build asks the document whether another kernel is loaded (a `CustomEvent`), so the event comes from the
 * same realm as the document.
 */
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'CustomEvent'])
  globalThis[key] = dom.window[key];

/** Bare specifier -> the bundle name `tests/dist.mjs` resolves. The components' come from their manifests. */
const PACKAGES = {
  ...Object.fromEntries(COMPONENT_MODULES.map((specifier) => [specifier, specifier.slice(1)])),
  '@verajs/hooks/focus-handoff': 'hooks/focus-handoff',
  '@verajs/hooks/light-dismiss': 'hooks/light-dismiss',
  '@verajs/hooks/selectable': 'hooks/selectable',
  '@verajs/hooks/labeled': 'hooks/labeled',
  '@verajs/hooks/roving-focus': 'hooks/roving-focus',
  '@verajs/hooks/announce': 'hooks/announce',
  '@verajs/hooks/anchor': 'hooks/anchor',
  '@verajs/hooks/typeahead': 'hooks/typeahead',
  '@verajs/hooks/virtual-range': 'hooks/virtual-range',
  '@verajs/hooks/sortable': 'hooks/sortable',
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
  '@verajs/store/collections': 'store/collections',
  '@verajs/inserts': 'inserts',
  '@verajs/store': 'store',
  '@verajs/store/resource': 'store/resource',
  /** Build-time, so `dist.mjs` resolves it to its source under both conditions — see `UNBUILT` there. */
  '@verajs/jsx': 'jsx',
  '@verajs/jsx/standalone': 'jsx/standalone',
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
  '@verajs/motion/ssr': 'motion/ssr',
  '@verajs/motion/presets': 'motion/presets',
  '@verajs/motion/springs': 'motion/springs',
  '@verajs/motion/starter': 'motion/starter',
  '@verajs/motion/starter-lite': 'motion/starter-lite',
  '@verajs/motion/stagger': 'motion/stagger',
  '@verajs/hmr': 'hmr',
  '@verajs/hmr/vite': 'hmr/vite',
  '@verajs/motion/keyframes': 'motion/keyframes',
  '@verajs/motion/tween': 'motion/tween',
  '@verajs/motion/playback': 'motion/playback',
};

/** Packages resolved from source rather than a bundle — see below. */
const SOURCE_PACKAGES = ['@verajs/eslint-config', '@verajs/ssr'];

const exportsOf = {};
for (const [specifier, bundle] of Object.entries(PACKAGES)) {
  if (isProduction && NO_PRODUCTION_BUILD.has(bundle)) continue;
  exportsOf[specifier] = await import(distUrl(bundle));
}

/**
 * The two packages with no `dist` to resolve. `@verajs/ssr` publishes its source directly and
 * `@verajs/eslint-config` is a config module; both are imported from source for the same reason the
 * others are imported from `dist` — the names have to come from the artifact, not from a list here.
 *
 * `ssr` goes **last** on purpose: it installs DOM globals over the jsdom ones above, which every
 * other module in this file has already finished reading.
 */
exportsOf['@verajs/eslint-config'] = await import('../packages/eslint-config/index.js');
exportsOf['@verajs/ssr'] = await import('../packages/ssr/dist/vera/index.js');
/** Its one other entry, the named-reference table a server wires: from source, like `ssr` itself. */
exportsOf['@verajs/ssr/named-references'] = await import('../packages/ssr/dist/vera/named-references.js');

/** Markdown and text docs, minus changelogs — those describe releases, not the current API. */
const docs = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    /**
     * `internal/` is a **different repository** cloned into this tree (see CLAUDE.md), so its docs
     * are not this repo's contract and its prose discusses APIs across versions.
     */
    if (entry === 'node_modules' || entry === 'dist' || entry === 'internal' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(md|txt)$/.test(entry) && !/CHANGELOG/i.test(entry)) docs.push(full);
  }
};
walk(fsPath(new URL('..', import.meta.url)));

test('every documented @verajs import names a real export', () => {
  assert.ok(docs.length > 10, `expected to find the docs, found ${docs.length}`);
  const problems = [];
  for (const file of docs) {
    const text = readFileSync(file, 'utf8');
    /** A bare `import '…'` (a component's registering entry) names no export, but its package must exist. */
    for (const [, specifier] of text.matchAll(/import '(@(?:verajs|vera-components)\/[^']+)'/g))
      if (!exportsOf[specifier] && !(specifier in PACKAGES) && !SOURCE_PACKAGES.includes(specifier) && !declaresSheet(specifier))
        problems.push(`${file}: no such package "${specifier}"`);
    /** The two scopes: the framework's (the hooks' among it since 2026-12-12), and the components' (2026-11-21). */
    for (const [, names, specifier] of text.matchAll(/import \{([^}]+)\} from '(@(?:verajs|vera-components)\/[^']+)'/g)) {
      const module = exportsOf[specifier];
      /** An unknown specifier is itself a finding — a documented package that does not exist. */
      if (!module) {
        if (!(specifier in PACKAGES) && !SOURCE_PACKAGES.includes(specifier))
          problems.push(`${file}: no such package "${specifier}"`);
        continue;
      }
      for (const raw of names.split(',')) {
        const name = raw.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0];
        /** A type-only export is erased from the bundle, so only value names are checkable. */
        if (name && !(name in module) && !/^[A-Z]/.test(name))
          problems.push(`${file}: ${specifier} has no export "${name}"`);
      }
    }
  }
  assert.deepEqual(problems, [], `documentation names APIs that do not exist:\n  ${problems.join('\n  ')}`);
});
