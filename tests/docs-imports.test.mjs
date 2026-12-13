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

/**
 * **A package's stylesheet subpath** (`@vera-components/textarea/textarea.css`, an attribute package's look as a file):
 * real when that package's `exports` declares it. It names no JS export, so it is read from the manifest, not loaded.
 */
const manifests = new Map(packageDirs().map((dir) => {
  const manifest = JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8'));
  return [manifest.name, manifest];
}));
export const declaresSheet = (specifier, byName = manifests) => {
  const match = /^(@[^/]+\/[^/]+)\/(.+\.css)$/.exec(specifier);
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

/** Bare specifier -> the bundle name `tests/dist.mjs` resolves. */
const PACKAGES = {
  '@verajs/hooks/light-dismiss': 'hooks/light-dismiss',
  '@verajs/hooks/listbox': 'hooks/listbox',
  '@verajs/hooks/labeled': 'hooks/labeled',
  '@verajs/hooks/roving-focus': 'hooks/roving-focus',
  '@verajs/hooks/roving-focus/internal': 'hooks/roving-focus/internal',
  '@verajs/hooks/announce': 'hooks/announce',
  '@verajs/hooks/anchor': 'hooks/anchor',
  '@vera-components/field': 'vera-components/field',
  '@vera-components/icon': 'vera-components/icon',
  '@vera-components/kbd': 'vera-components/kbd',
  '@vera-components/kbd/element': 'vera-components/kbd/element',
  '@vera-components/spinner': 'vera-components/spinner',
  '@vera-components/input': 'vera-components/input',
  '@vera-components/input/stepper': 'vera-components/input/stepper',
  '@vera-components/tabs': 'vera-components/tabs',
  '@verajs/hooks/typeahead': 'hooks/typeahead',
  '@vera-components/menu': 'vera-components/menu',
  '@vera-components/dialog': 'vera-components/dialog',
  '@vera-components/checkbox': 'vera-components/checkbox',
  '@vera-components/checkbox/look': 'vera-components/checkbox/look',
  '@vera-components/switch': 'vera-components/switch',
  '@vera-components/switch/look': 'vera-components/switch/look',
  '@vera-components/tree': 'vera-components/tree',
  '@vera-components/tree/form': 'vera-components/tree/form',
  '@vera-components/textarea': 'vera-components/textarea',
  '@vera-components/tooltip': 'vera-components/tooltip',
  '@vera-components/button': 'vera-components/button',
  '@vera-components/toolbar': 'vera-components/toolbar',
  '@vera-components/toast': 'vera-components/toast',
  '@vera-components/alert': 'vera-components/alert',
  '@vera-components/copy-button': 'vera-components/copy-button',
  '@vera-components/button-group': 'vera-components/button-group',
  '@vera-components/hover-card': 'vera-components/hover-card',
  '@vera-components/popover': 'vera-components/popover',
  '@vera-components/avatar-group': 'vera-components/avatar-group',
  '@vera-components/nav': 'vera-components/nav',
  '@vera-components/inline-edit': 'vera-components/inline-edit',
  '@vera-components/image': 'vera-components/image',
  '@vera-components/toc': 'vera-components/toc',
  '@vera-components/carousel': 'vera-components/carousel',
  '@vera-components/signature-pad': 'vera-components/signature-pad',
  '@vera-components/menubar': 'vera-components/menubar',
  '@vera-components/repeater': 'vera-components/repeater',
  '@vera-components/tour': 'vera-components/tour',
  '@vera-components/image-cropper': 'vera-components/image-cropper',
  '@vera-components/color-picker': 'vera-components/color-picker',
  '@vera-components/gradient-editor': 'vera-components/gradient-editor',
  '@vera-components/markdown-editor': 'vera-components/markdown-editor',
  '@vera-components/rich-text-editor': 'vera-components/rich-text-editor',
  '@vera-components/rich-text-editor/list-view': 'vera-components/rich-text-editor/list-view',
  '@vera-components/rich-text-editor/outline': 'vera-components/rich-text-editor/outline',
  '@vera-components/rich-text-editor/shortcuts': 'vera-components/rich-text-editor/shortcuts',
  '@vera-components/rich-text-editor/typing': 'vera-components/rich-text-editor/typing',
  '@vera-components/code-editor': 'vera-components/code-editor',
  '@vera-components/radio-group': 'vera-components/radio-group',
  '@vera-components/rating': 'vera-components/rating',
  '@vera-components/disclosure': 'vera-components/disclosure',
  '@vera-components/breadcrumb': 'vera-components/breadcrumb',
  '@vera-components/pagination': 'vera-components/pagination',
  '@vera-components/steps': 'vera-components/steps',
  '@vera-components/progress': 'vera-components/progress',
  '@vera-components/avatar': 'vera-components/avatar',
  '@vera-components/range': 'vera-components/range',
  '@vera-components/relative-time': 'vera-components/relative-time',
  '@vera-components/local-time': 'vera-components/local-time',
  '@vera-components/format-number': 'vera-components/format-number',
  '@vera-components/error-summary': 'vera-components/error-summary',
  '@vera-components/chip': 'vera-components/chip',
  '@vera-components/timeline': 'vera-components/timeline',
  '@vera-components/color-swatch': 'vera-components/color-swatch',
  '@vera-components/table': 'vera-components/table',
  '@vera-components/sortable-list': 'vera-components/sortable-list',
  '@vera-components/file-input': 'vera-components/file-input',
  '@vera-components/tag-input': 'vera-components/tag-input',
  '@vera-components/calendar': 'vera-components/calendar',
  '@vera-components/listbox': 'vera-components/listbox',
  '@vera-components/date-picker': 'vera-components/date-picker',
  '@vera-components/combobox': 'vera-components/combobox',
  '@vera-components/otp-input': 'vera-components/otp-input',
  '@vera-components/time-picker': 'vera-components/time-picker',
  '@vera-components/notification-center': 'vera-components/notification-center',
  '@vera-components/command-palette': 'vera-components/command-palette',
  '@vera-components/transfer-list': 'vera-components/transfer-list',
  '@vera-components/mention-input': 'vera-components/mention-input',
  '@verajs/hooks/virtual-range': 'hooks/virtual-range',
  '@vera-components/virtual-list': 'vera-components/virtual-list',
  '@verajs/hooks/sortable': 'hooks/sortable',
  '@vera-components/kanban': 'vera-components/kanban',
  '@vera-components/data-grid': 'vera-components/data-grid',
  '@vera-components/resizer': 'vera-components/resizer',
  '@vera-components/split-view': 'vera-components/split-view',
  '@vera-components/file-browser': 'vera-components/file-browser',
  '@vera-components/scheduler': 'vera-components/scheduler',
  '@vera-components/scheduler/days-of': 'vera-components/scheduler/days-of',
  '@vera-components/scheduler/views': 'vera-components/scheduler/views',
  '@vera-components/scheduler/week': 'vera-components/scheduler/week',
  '@vera-components/chip-group': 'vera-components/chip-group',
  '@vera-components/lightbox': 'vera-components/lightbox',
  '@vera-components/badge': 'vera-components/badge',
  '@vera-components/separator': 'vera-components/separator',
  '@vera-components/skeleton': 'vera-components/skeleton',
  '@vera-components/meter': 'vera-components/meter',
  '@vera-components/code': 'vera-components/code',
  '@vera-components/card': 'vera-components/card',
  '@vera-components/stat': 'vera-components/stat',
  '@vera-components/empty-state': 'vera-components/empty-state',
  '@verajs/core': 'core',
  '@verajs/lite': 'lite',
  '@verajs/static': 'static',
  '@verajs/renderer': 'renderer',
  '@verajs/renderer/keyed': 'renderer/keyed',
  '@verajs/renderer/native-elements': 'renderer/native-elements',
  '@verajs/renderer/multi-window': 'renderer/multi-window',
  '@verajs/renderer/until': 'renderer/until',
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
  '@verajs/hot': 'hot',
  '@verajs/hot/vite': 'hot/vite',
  '@vera-components/select': 'vera-components/select',
  '@vera-components/select/elements': 'vera-components/select/elements',
  '@vera-components/select/fonts': 'vera-components/select/fonts',
  '@vera-components/select/window': 'vera-components/select/window',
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
