/**
 * The documented code, executed.
 *
 * Both README quick-starts were broken for days: they called `setHtml` but never `setRenderer`, so
 * they rendered `<button @click="">Clicked 0 times</button>` and clicking did nothing. Nothing
 * caught it because nothing ran them. This does.
 *
 * The code blocks are extracted from README.md and executed as written — not copied here, which
 * would drift the moment someone edits the docs. Bare `@verajs/*` specifiers are rewritten to the
 * built artifacts under test, which is the only transformation applied.
 *
 * Two layers. The named tests below cover the root README's quick-starts, where the assertions are
 * specific — the button increments, the effect fires. Beneath them, every README in the repo is
 * scanned for blocks marked `<!-- recipe -->`, each of which is executed and must complete without
 * throwing and without a console warning or error.
 *
 * The marked pass exists because the root README is the one file that **does not ship**: tarballs
 * carry `packages/*​/README.md`, so the documentation users actually receive was the part with no
 * coverage at all. Marking is opt-in rather than "run every js block" because a README legitimately
 * contains code that must not run — `@verajs/eslint-config` documents both the wrong and the right
 * way to write a class field, and executing the wrong one proves nothing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { distUrl, ENTRY, isProduction } from './dist.mjs';
import { fsPath } from '../scripts/fs-path.mjs';

const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

/** Every fenced block, with its language. */
const blocks = [...README.matchAll(/```(\w+)\n([\s\S]*?)```/g)].map(([, lang, body]) => ({ lang, body }));

const PACKAGES = {
  '@vera-components/select': 'vera-components/select',
  '@vera-components/select/fonts': 'vera-components/select/fonts',
  '@vera-components/select/window': 'vera-components/select/window',
  '@vera-components/select/elements': 'vera-components/select/elements',
  '@verajs/hooks/focus-handoff': 'hooks/focus-handoff',
  '@verajs/hooks/light-dismiss': 'hooks/light-dismiss',
  '@verajs/hooks/selectable': 'hooks/selectable',
  '@verajs/hooks/labeled': 'hooks/labeled',
  '@verajs/hooks/roving-focus': 'hooks/roving-focus',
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
  '@vera-components/textarea': 'vera-components/textarea',
  '@vera-components/tooltip': 'vera-components/tooltip',
  '@vera-components/button': 'vera-components/button',
  '@vera-components/button/plain': 'vera-components/button/plain',
  '@vera-components/dialog/plain': 'vera-components/dialog/plain',
  '@vera-components/local-time/plain': 'vera-components/local-time/plain',
  '@vera-components/format-number/plain': 'vera-components/format-number/plain',
  '@vera-components/relative-time/plain': 'vera-components/relative-time/plain',
  '@vera-components/kbd/plain': 'vera-components/kbd/plain',
  '@vera-components/rating/plain': 'vera-components/rating/plain',
  '@vera-components/avatar/plain': 'vera-components/avatar/plain',
  '@vera-components/range/plain': 'vera-components/range/plain',
  '@vera-components/input/plain': 'vera-components/input/plain',
  '@vera-components/input/plain-stepper': 'vera-components/input/plain-stepper',
  '@vera-components/otp-input/plain': 'vera-components/otp-input/plain',
  '@vera-components/inline-edit/plain': 'vera-components/inline-edit/plain',
  '@vera-components/menu/plain': 'vera-components/menu/plain',
  '@vera-components/menubar/plain': 'vera-components/menubar/plain',
  '@vera-components/radio-group/plain': 'vera-components/radio-group/plain',
  '@vera-components/chip-group/plain': 'vera-components/chip-group/plain',
  '@vera-components/toc/plain': 'vera-components/toc/plain',
  '@vera-components/sortable-list/plain': 'vera-components/sortable-list/plain',
  '@vera-components/tag-input/plain': 'vera-components/tag-input/plain',
  '@vera-components/rich-text-editor/plain': 'vera-components/rich-text-editor/plain',
  '@vera-components/markdown-editor/plain': 'vera-components/markdown-editor/plain',
  '@vera-components/code-editor/plain': 'vera-components/code-editor/plain',
  '@vera-components/combobox/plain': 'vera-components/combobox/plain',
  '@vera-components/gradient-editor/plain': 'vera-components/gradient-editor/plain',
  '@vera-components/color-picker/plain': 'vera-components/color-picker/plain',
  '@vera-components/mention-input/plain': 'vera-components/mention-input/plain',
  '@vera-components/time-picker/plain': 'vera-components/time-picker/plain',
  '@vera-components/date-picker/plain': 'vera-components/date-picker/plain',
  '@vera-components/file-input/plain': 'vera-components/file-input/plain',
  '@vera-components/data-grid/plain': 'vera-components/data-grid/plain',
  '@vera-components/virtual-list/plain': 'vera-components/virtual-list/plain',
  '@vera-components/listbox/plain': 'vera-components/listbox/plain',
  '@vera-components/tree/plain': 'vera-components/tree/plain',
  '@vera-components/icon/plain': 'vera-components/icon/plain',
  '@vera-components/alert/plain': 'vera-components/alert/plain',
  '@vera-components/progress/plain': 'vera-components/progress/plain',
  '@vera-components/spinner/plain': 'vera-components/spinner/plain',
  '@vera-components/switch/plain': 'vera-components/switch/plain',
  '@vera-components/checkbox/plain': 'vera-components/checkbox/plain',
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
  '@vera-components/table/resize': 'vera-components/table/resize',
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
  '@verajs/router': 'router',
  '@verajs/autoloader': 'autoloader',
  '@verajs/inserts': 'inserts',
  '@verajs/store': 'store',
  '@verajs/store/resource': 'store/resource',
  '@verajs/store/collections': 'store/collections',
  '@verajs/renderer/spread': 'renderer/spread',
  '@verajs/renderer/keyed': 'renderer/keyed',
  '@verajs/renderer/native-elements': 'renderer/native-elements',
  '@verajs/renderer/multi-window': 'renderer/multi-window',
  '@verajs/renderer/until': 'renderer/until',
  '@verajs/renderer/allow-refresh': 'renderer/allow-refresh',
  '@verajs/renderer/slots': 'renderer/slots',
  '@verajs/renderer/hydration': 'renderer/hydration',
  '@verajs/renderer/hydrate-slots': 'renderer/hydrate-slots',
  '@verajs/renderer/namespaces': 'renderer/namespaces',
  '@verajs/renderer/elements': 'renderer/elements',
  '@verajs/renderer/portal': 'renderer/portal',
  '@verajs/renderer/tag': 'renderer/tag',
  '@verajs/styles': 'styles',
  '@verajs/styles/css': 'styles/css',
  '@verajs/styles/css-served': 'styles/css-served',
  '@verajs/jsx': 'jsx',
  /** Every published entry, so a recipe can be written for any of them. `renderer/profiler` was
   * missing, and the suite's own error said so — "add it to PACKAGES to run a recipe that imports
   * it" — which is a message nobody sees until they try to mark a profiler recipe. */
  '@verajs/renderer/profiler': 'renderer/profiler',
  '@verajs/ssr': 'ssr',
  '@verajs/ssr/named-references': 'ssr/named-references',
  '@verajs/directives': 'directives',
  '@verajs/directives/reactivity': 'directives/reactivity',
  '@verajs/directives/core': 'directives/core',
  '@verajs/directives/standalone': 'directives/standalone',
  '@verajs/directives/sensors': 'directives/sensors',
  '@verajs/directives/interactions': 'directives/interactions',
  '@verajs/directives/allow-refresh': 'directives/allow-refresh',
  '@verajs/directives/poll': 'directives/poll',
  '@verajs/directives/compile': 'directives/compile',
  '@verajs/directives/each': 'directives/each',
  '@verajs/directives/expressions': 'directives/expressions',
  '@verajs/directives/untrusted': 'directives/untrusted',
  '@verajs/directives/query': 'directives/query',
  '@verajs/directives/remote': 'directives/remote',
  '@verajs/motion': 'motion',
  '@verajs/motion/ssr': 'motion/ssr',
  '@verajs/motion/host': 'motion/host',
  '@verajs/motion/host-ssr': 'motion/host-ssr',
  '@verajs/motion/intersection': 'motion/intersection',
  '@verajs/motion/kinetics': 'motion/kinetics',
  '@verajs/motion/scroll': 'motion/scroll',
  '@verajs/motion/pointer': 'motion/pointer',
  '@verajs/motion/tilt': 'motion/tilt',
  '@verajs/motion/paint': 'motion/paint',
  '@verajs/motion/path': 'motion/path',
  '@verajs/motion/sequence': 'motion/sequence',
  '@verajs/motion/split': 'motion/split',
  '@verajs/motion/stagger': 'motion/stagger',
  '@verajs/motion/keyframes': 'motion/keyframes',
  '@verajs/motion/playback': 'motion/playback',
  '@verajs/motion/tween': 'motion/tween',
  '@verajs/motion/presets': 'motion/presets',
  '@verajs/motion/springs': 'motion/springs',
  '@verajs/motion/starter': 'motion/starter',
  '@verajs/motion/starter-lite': 'motion/starter-lite',
};
/** Every other entry of a component, under the name `dist.mjs` builds it by: a recipe may import any of them. */
for (const key of Object.keys(ENTRY)) if (key.startsWith('vera-components/')) PACKAGES[`@${key}`] ??= key;

/**
 * Point bare specifiers at the artifacts this run is testing, with a per-recipe cache-buster.
 *
 * The query matters more than it looks. Core's insert registry is module-level state, so without a
 * fresh instance a recipe inherits whatever earlier recipes registered — and a recipe that forgot
 * `setRenderer` would then pass, carried by a renderer someone else wired. That is precisely the
 * defect this file was written for, so the harness must not be able to hide it. Verified: dropping
 * `setRenderer` from a recipe fails the run.
 */
const resolveImports = (code, generation) =>
  /**
   * `[a-z/-]`, not `[a-z]`: subpath entries like `@verajs/renderer/spread` are specifiers too — and hyphenated ones
   * (`native-elements`, `hydrate-slots`): `[a-z/]` left the first recipe importing one bare (2026-10-21).
   */
  /**
   * The two scopes, and the bare `import '…'` form too: a component's recipe imports its registering entry for its
   * side effect, and left bare it resolved nothing from the recipe's temporary directory (2026-11-21).
   */
  code.replace(/\b(from|import) ['"](@(?:verajs|vera-components)\/[a-z0-9/-]+)['"]/g, (whole, keyword, spec) => {
    /**
     * An unmapped specifier used to be left bare, which a `data:` module cannot resolve — so a new
     * entry appearing in a recipe failed with `ERR_UNSUPPORTED_RESOLVE_REQUEST` and a base64 blob,
     * naming neither the file nor the missing map entry. Saying it plainly costs one line.
     */
    if (!PACKAGES[spec]) throw new Error(`tests/docs-recipes: add "${spec}" to PACKAGES to run a recipe that imports it`);
    return `${keyword} '${distUrl(PACKAGES[spec], generation === null ? '' : `?recipe=${generation}`)}'`;
  });

let generation = 0;
const runModule = async (code) => {
  const resolved = resolveImports(code, generation++);
  await import('data:text/javascript;base64,' + Buffer.from(resolved).toString('base64'));
};

const setupDom = (markup) => {
  const dom = new JSDOM(`<!doctype html><body>${markup}</body>`, { pretendToBeVisual: true });
  for (const k of ['document', 'HTMLElement', 'Node', 'customElements', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CSSStyleSheet']) {
    globalThis[k] = dom.window[k];
  }
  return dom;
};

const frame = () => new Promise((r) => setTimeout(r, 60));

test('README has the quick-start blocks this suite expects', () => {
  assert.ok(blocks.some((b) => b.lang === 'html' && b.body.includes('importmap')), 'the CDN recipe');
  assert.ok(blocks.some((b) => b.lang === 'ts' && b.body.includes('customElements.define')), 'the npm + TypeScript recipe');
});

test('the CDN quick-start actually renders and its button works', async () => {
  const block = blocks.find((b) => b.lang === 'html' && b.body.includes('importmap'));
  const script = block.body.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const tag = block.body.match(/<(\w[\w-]*)><\/\1>/)?.[1] ?? 'click-counter';

  const dom = setupDom(`<${tag}></${tag}>`);
  const warnings = [];
  const realWarn = console.warn;
  console.warn = (...a) => warnings.push(a.join(' '));
  try {
    await runModule(script);
    await frame();

    const el = dom.window.document.querySelector(tag);
    const root = el.shadowRoot ?? el;
    const button = root.querySelector('button');
    assert.ok(button, 'the recipe rendered a button');
    assert.match(button.textContent, /Clicked 0 times/);

    button.dispatchEvent(new dom.window.Event('click'));
    await frame();
    assert.match(
      root.querySelector('button').textContent,
      /Clicked 1 times/,
      'clicking it increments — this is exactly what was broken'
    );
    assert.doesNotMatch(root.innerHTML, /@click/, 'no sigil leaked into the DOM');
  } finally {
    console.warn = realWarn;
  }
  assert.deepEqual(warnings, [], 'the recipe produces no warnings');
});

test('the npm + TypeScript quick-start renders and its button works', async () => {
  const block = blocks.find((b) => b.lang === 'ts' && b.body.includes('customElements.define'));
  /** The only TypeScript in the block is the import list; it is valid JS as written. */
  const tag = block.body.match(/customElements\.define\('([\w-]+)'/)[1];

  const dom = setupDom(`<${tag}></${tag}>`);
  const logs = [];
  const realLog = console.log;
  console.log = (...a) => logs.push(a.join(' '));
  try {
    await runModule(block.body);
    await frame();

    const el = dom.window.document.querySelector(tag);
    const root = el.shadowRoot ?? el;
    const button = root.querySelector('button');
    assert.ok(button, 'the recipe rendered a button');

    button.dispatchEvent(new dom.window.Event('click'));
    await frame();
    assert.match(root.querySelector('button').textContent, /Clicked 1 times/);
    assert.ok(logs.some((l) => /count is now 1/.test(l)), 'the documented useEffect fired');
  } finally {
    console.log = realLog;
  }
});

test('the install line names the packages the recipes import', () => {
  const install = blocks.find((b) => b.lang === 'bash' && b.body.includes('npm install @verajs'));
  const ts = blocks.find((b) => b.lang === 'ts' && b.body.includes('customElements.define'));
  const imported = [...ts.body.matchAll(/from '(@verajs\/[a-z]+)'/g)].map((m) => m[1]);
  for (const pkg of imported) {
    assert.ok(install.body.includes(pkg), `\`npm install\` must include ${pkg}`);
  }
});

test('the multi-module CDN snippet hands the router core\u2019s registry', () => {
  /**
   * Standalone bundles each inline their dependencies, so a module carrying its own registry would
   * write to one core never reads — in production only. None carry one; the router is handed core's
   * through `wire`. This asserted `connectInserts` until that function was removed in 0.2.0, and it
   * is the one check that keeps the README from drifting back to a reconciliation step.
   */
  const block = blocks.find((b) => b.lang === 'js' && b.body.includes('router'));
  assert.ok(block, 'the multi-module snippet is present');
  assert.match(block.body, /wire\(\[/, 'it must install the modules through wire([\u2026])');
  assert.doesNotMatch(block.body, /connectInserts/, 'connectInserts no longer exists');
});

/* ── Marked recipes, every README in the repo ─────────────────────────────────────────────────────
 *
 * Opt in by putting `<!-- recipe -->` on the line before a fenced block. The block is then executed
 * as an ES module under a fresh jsdom and must finish without throwing and without writing to
 * `console.warn` or `console.error` — VeraJS reports real misuse through those, so a silent recipe
 * is the actual contract. A block without the marker is documentation only, which is what lets a
 * README show the wrong way to do something.
 *
 * A recipe must be self-contained, imports included. That is a docs property worth enforcing rather
 * than a limitation to work around: a reader copying one block should get working code, and a block
 * that only runs given something established earlier in the page cannot be copied.
 *
 * Each runs in its own process — see `tests/run-recipe.mjs` for why a cache-busting query is not
 * enough. Under the production condition the `__DEV__` guards that produce these warnings are
 * compiled out, so that run checks only that a recipe completes without throwing; the warning
 * assertions are meaningful in development, which is where a developer would see them.
 */
import { globSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { packageFiles } from '../scripts/packages.mjs';

const RECIPE = /<!--\s*recipe\s*-->\s*\n```(\w+)\n([\s\S]*?)```/g;

const repoRoot = fsPath(new URL('..', import.meta.url));
const readmes = ['README.md', ...packageFiles('README.md').sort()];
/**
 * **`llms.txt` is executed here too, and it was not.**
 *
 * The orphan guard below allows a marker there on the grounds that `tests/llms-recipes.test.mjs`
 * covers the file — but that suite runs only its `<script type="text/vera-jsx">` blocks. A
 * `<!-- recipe -->` block in `llms.txt` was therefore PERMITTED and RUN BY NOTHING: the precise
 * shape of the failure both suites exist to prevent, hiding in the seam between them. Adding it to
 * the source list is what makes the one rule — a marker anywhere in these files is executed,
 * anywhere else the gate refuses — actually true.
 */
const recipeSources = [...readmes, 'llms.txt'];
const recipes = recipeSources.flatMap((path) => {
  const text = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  return [...text.matchAll(RECIPE)].map(([, lang, body], i) => ({ path, lang, body, index: i + 1 }));
});

/**
 * The inventory, pinned exactly rather than as a floor.
 *
 * A recipe losing its marker is invisible otherwise — the suite would simply run one fewer test and
 * stay green, which is the same shape as the original problem this file exists for. An exact map
 * means both adding and removing a recipe is a deliberate edit here.
 */
const EXPECTED_RECIPES = {
  'packages/components/empty-state/README.md': 1,
  'packages/components/stat/README.md': 1,
  'packages/components/card/README.md': 1,
  'packages/components/code/README.md': 1,
  'packages/components/meter/README.md': 1,
  'packages/components/skeleton/README.md': 1,
  'packages/components/separator/README.md': 1,
  'packages/components/badge/README.md': 1,
  'packages/components/chip-group/README.md': 1,
  'packages/components/lightbox/README.md': 1,
  'packages/components/scheduler/README.md': 4,
  'packages/components/file-browser/README.md': 1,
  'packages/components/split-view/README.md': 1,
  'packages/components/data-grid/README.md': 1,
  'packages/components/code-editor/README.md': 1,
  'packages/components/markdown-editor/README.md': 1,
  'packages/components/rich-text-editor/README.md': 1,
  'packages/components/gradient-editor/README.md': 1,
  'packages/components/color-picker/README.md': 1,
  'packages/components/image-cropper/README.md': 1,
  'packages/components/tour/README.md': 1,
  'packages/components/repeater/README.md': 1,
  'packages/components/menubar/README.md': 1,
  'packages/components/signature-pad/README.md': 1,
  'packages/components/carousel/README.md': 1,
  'packages/components/toc/README.md': 1,
  'packages/components/image/README.md': 1,
  'packages/components/inline-edit/README.md': 1,
  'packages/components/nav/README.md': 1,
  'packages/components/avatar-group/README.md': 1,
  'packages/components/popover/README.md': 1,
  'packages/components/hover-card/README.md': 1,
  'packages/components/resizer/README.md': 1,
  'packages/components/button-group/README.md': 2,
  'packages/components/copy-button/README.md': 1,
  'packages/components/mention-input/README.md': 1,
  'packages/components/virtual-list/README.md': 1,
  'packages/components/kanban/README.md': 1,
  'packages/components/transfer-list/README.md': 1,
  'packages/components/alert/README.md': 1,
  'packages/components/toast/README.md': 1,
  'packages/components/rating/README.md': 1,
  'packages/components/radio-group/README.md': 1,
  'packages/components/steps/README.md': 1,
  'packages/components/pagination/README.md': 1,
  'packages/components/breadcrumb/README.md': 1,
  'packages/components/disclosure/README.md': 1,
  'packages/components/progress/README.md': 1,
  'packages/components/avatar/README.md': 1,
  'packages/components/range/README.md': 1,
  'packages/components/format-number/README.md': 1,
  'packages/components/local-time/README.md': 1,
  'packages/components/relative-time/README.md': 1,
  'packages/components/color-swatch/README.md': 1,
  'packages/components/timeline/README.md': 1,
  'packages/components/chip/README.md': 1,
  'packages/components/error-summary/README.md': 1,
  'packages/components/table/README.md': 2, // 1 -> 2 (2026-12-23): the resize entry
  'packages/components/sortable-list/README.md': 1,
  'packages/components/otp-input/README.md': 1,
  'packages/components/tag-input/README.md': 1,
  'packages/components/file-input/README.md': 1,
  'packages/components/listbox/README.md': 1,
  'packages/components/command-palette/README.md': 1,
  'packages/components/combobox/README.md': 3, // 2 -> 3 (2026-12-24): one save for a chosen value
  'packages/components/time-picker/README.md': 1,
  'packages/components/calendar/README.md': 2,
  'packages/components/date-picker/README.md': 1,
  'packages/components/notification-center/README.md': 1,
  'packages/components/tooltip/README.md': 1,
  'packages/components/textarea/README.md': 1,
  'packages/components/checkbox/README.md': 2,
  'packages/components/switch/README.md': 2,
  'packages/components/tree/README.md': 2, // 1 -> 2 (2026-12-02): a file browser
  'packages/components/toolbar/README.md': 1,
  'packages/components/dialog/README.md': 1,
  'packages/components/menu/README.md': 2, // 1 -> 2 (2026-12-24): a context menu on elements of the page's own
  'packages/components/tabs/README.md': 1,
  'packages/components/button/README.md': 1,
  'packages/components/spinner/README.md': 1,
  'packages/components/input/README.md': 2, // 1 -> 2 (2026-11-25): wiring the number stepper
  'packages/components/kbd/README.md': 2,
  'packages/components/field/README.md': 1,
  'packages/components/icon/README.md': 1,
  'packages/components/select/README.md': 2, // the move into packages/components (2026-11-21) gave select its first recipe; 1 → 2: a select of fonts (2026-12-02)
  'packages/hooks/README.md': 2, // light-dismiss's and selectable's, one each, in the one README since the hooks became one package (2026-12-12)
  /** Newly runnable: the runner had no `MutationObserver` and executed recipes as `data:` URLs, so
   * `import.meta.url` was a base64 blob and the autoloader refused it. Both fixed, so the package's
   * quick start is executed rather than merely printed. */
  'packages/autoloader/README.md': 1,
  'packages/core/README.md': 11, // 6 → 7: computed moved into core (2026-10-22); 7 → 8: snapshot (2026-11-10); 8 → 10: a store as a prototype's two workarounds (2026-11-11); 10 → 11: a subclass mutator's workaround (2026-11-11); 11 → 13: the small tiers, lite and static (2026-11-17); 13 → 11: lite's two moved to its own package's README (2026-11-17)
  'packages/directives/README.md': 3,
  'packages/inserts/README.md': 2,
  'packages/jsx/README.md': 2,
  'packages/lite/README.md': 3, // @verajs/lite, its own package (2026-11-17); 2 → 3: svg and mathml (2026-11-18)
  'packages/static/README.md': 2, // @verajs/static, its own package (2026-11-18)
  'packages/renderer/README.md': 9, // 8 → 7: the custom slot-strategy recipe retired with the contract (2026-10-02); 7 → 8: native-elements (2026-10-21); 8 → 9: portal (2026-10-22)
  'packages/motion/README.md': 2, // a loop's pause button; 1 → 2: the kernel wired beside the entries
  'packages/router/README.md': 2,
  'packages/styles/README.md': 2,
  /** The AI-facing spec, now executed like every other recipe surface — see `recipeSources`. */
  'llms.txt': 6, // 2 → 3: the lite tier (2026-11-17); 3 → 4: @verajs/motion/starter; 4 → 5: motion's entries on the kernel; 5 → 6: static dependencies
};

/**
 * **A marker outside the executed set would be a promise nothing keeps.**
 *
 * This suite reads `README.md` and `packages/*&#47;README.md`; `llms.txt` has its own
 * (`tests/llms-recipes.test.mjs`). Nothing reads `docs/`, `CLAUDE.md` or an example — and a
 * `<!-- recipe -->` there is not inert, it is a claim that the block below it runs, written by someone
 * who believed it would be executed.
 *
 * That is the failure this file already has a history of: `llms.txt` carried the buildless JSX recipe
 * and *"docs-recipes globs the READMEs and had never read this file at all"*. The input list was
 * corrected then; nothing stopped a third location appearing.
 *
 * The marker has to be **followed by a fence** to count. `docs/CODE-PRINCIPLES.md` and `CLAUDE.md`
 * both name the string in prose while describing this very practice, and a guard that flagged them
 * would be reporting its own documentation.
 */
test('no recipe marker sits outside the files that execute them', () => {
  const executed = new Set([...readmes, 'llms.txt']);
  const MARKED_BLOCK = /<!--\s*recipe\s*-->\s*\n```/;

  const candidates = [
    ...globSync('*.md', { cwd: repoRoot }),
    ...globSync('*.txt', { cwd: repoRoot }),
    ...globSync('docs/**/*.md', { cwd: repoRoot }),
    ...packageFiles('README.md'),
    ...globSync('examples/**/*.md', { cwd: repoRoot }),
  ];

  const orphans = [...new Set(candidates)]
    /** The documentation site has an install of its own, with other packages' READMEs in it. */
    .filter((file) => !executed.has(file) && !file.includes('node_modules'))
    .filter((file) => MARKED_BLOCK.test(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')));

  assert.ok(candidates.length > 10, `only ${candidates.length} documents were scanned`);
  assert.deepEqual(
    orphans,
    [],
    `these carry a <!-- recipe --> marker that nothing runs — either move the recipe into a README, ` +
      `or add the file to this suite:\n  ${orphans.join('\n  ')}`
  );
});

test('the marked recipes are exactly the ones we expect', () => {
  const byFile = {};
  for (const r of recipes) byFile[r.path] = (byFile[r.path] ?? 0) + 1;
  assert.deepEqual(byFile, EXPECTED_RECIPES);
  for (const r of recipes) {
    assert.ok(['js', 'ts'].includes(r.lang), `${r.path} recipe ${r.index}: only js/ts can be executed`);
  }
});

const RUNNER = fsPath(new URL('./run-recipe.mjs', import.meta.url));

for (const { path, body, index } of recipes) {
  /**
   * `@verajs/renderer/profiler` has **no production build** — its instrumentation sits behind a
   * `__DEV__` constant the build folds away, so there is nothing to ship and `exports` names no
   * `.min.js`. A recipe importing it can only run against the development artifacts.
   */
  const developmentOnly = isProduction && /@verajs\/renderer\/profiler/.test(body)
    ? 'the profiler has no production build'
    : false;
  test(`${path} — recipe ${index} runs clean`, { skip: developmentOnly }, () => {
    /**
     * **One core, as an app has** (2026-10-22): an entry that keeps `@verajs/core` external (`@verajs/renderer/portal`,
     * `@verajs/store`) imports it BARE, so the recipe's own core must be the very file that bare import resolves to. Two
     * things split them, and both are undone here: a `?recipe=` query makes the same file a second module instance (each
     * recipe has its own process already, so it isolates nothing), and a runner without `--conditions development`
     * resolves the bare import to `exports.default`, the minified core, while the recipe's mapping names the development
     * one. The first README recipe to import such an entry found it — `no-owner` from a portal registering in the other core.
     */
    const resolved = resolveImports(body, null);
    const result = spawnSync('node', [...(isProduction ? [] : ['--conditions', 'development']), RUNNER, Buffer.from(resolved).toString('base64')], {
      encoding: 'utf8',
      /** One that never ends is red, and does not hold every suite after it. */
      timeout: 60_000,
    });
    assert.equal(result.status, 0, `${path} recipe ${index} threw or did not end: ${result.error ?? ''}\n${result.stderr}`);
    assert.deepEqual(
      JSON.parse(result.stdout || '[]'),
      [],
      `${path} recipe ${index} wrote to the console`
    );
  });
}

/* ── A component's CDN page ───────────────────────────────────────────────────────────────────────
 *
 * Select's README shows a whole buildless page: an import map, the select in the page's own markup, and a module that
 * wires before it loads the component. Three things about it are decided here, offline, against this tree:
 *
 * 1. **The map is complete.** Every bare specifier a mapped bundle imports is itself mapped: an unmapped one is a page
 *    that throws on load in every browser, and the map is the only place a reader learns the five a select needs.
 * 2. **Each URL is the file the package resolves its specifier to** (`exports[subpath].default`), so the CDN page runs
 *    the same bundle an npm build does.
 * 3. **The page draws, warning-free; the wrong order draws nothing.** The markup is in the page before the select is
 *    defined, as a static page has it. CONTROL: the same page with the select imported statically (hoisted above
 *    `wire()`) prints core's `no-renderer` and draws an empty shadow root, so the run can tell the two apart.
 */

const SELECT_README = readFileSync(new URL('../packages/components/select/README.md', import.meta.url), 'utf8');
const selectPage = [...SELECT_README.matchAll(/```html\n([\s\S]*?)```/g)].map(([, body]) => body).find((body) => body.includes('importmap'));
const manifests = new Map(packageFiles('package.json').map((file) => {
  const json = JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
  return [json.name, { json, dir: file.replace(/package\.json$/, '') }];
}));
/** A bare specifier: a scoped name, imported statically, for its side effect, or dynamically. */
const BARE = /(?:\bfrom|\bimport)\s*\(?\s*["'](@[a-z0-9-]+\/[a-z0-9/-]+)["']/g;

/** Runs the page's module in its own process, the select's markup already in the body; says what it drew. */
const runPage = (script, markup) => {
  const tail = `
await new Promise((resolve) => setTimeout(resolve, 80));
const select = document.querySelector('vera-select');
if (!select.shadowRoot?.innerHTML) console.error('[docs-recipes] the select drew nothing');
else if (select.value !== 'vanilla') console.error('[docs-recipes] the select reads ' + select.value);`;
  /** The dynamic `import('…')` is resolved like a static one: the runner's file has no import map. */
  const source = `document.body.innerHTML = ${JSON.stringify(markup)};\n${script}\n${tail}`.replace(
    /\bimport\(\s*['"](@[a-z0-9-]+\/[a-z0-9/-]+)['"]\s*\)/g,
    (whole, spec) => `import('${distUrl(PACKAGES[spec])}')`
  );
  const result = spawnSync('node', [...(isProduction ? [] : ['--conditions', 'development']), RUNNER, Buffer.from(resolveImports(source, null)).toString('base64')], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, `select's CDN page threw:\n${result.stderr}`);
  return JSON.parse(result.stdout || '[]');
};

test("select's CDN page: its import map names every bare import, each at the file its package resolves", () => {
  assert.ok(selectPage, "select's README has a CDN page (an html block with an import map)");
  const map = JSON.parse(selectPage.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  const wrongFile = [];
  const keys = Object.keys(map);
  /** CONTROL: the page maps what it imports itself, and the scan below reads a known bare import. */
  assert.ok(keys.includes('@vera-components/select') && keys.includes('@verajs/core'), 'the map names the select and core');
  const missing = [];
  let read = 0;
  for (const key of keys) {
    const name = key.split('/').slice(0, 2).join('/');
    const subpath = `.${key.slice(name.length)}`;
    const url = map[key].match(/^https:\/\/cdn\.jsdelivr\.net\/npm\/(@[a-z0-9-]+\/[a-z0-9-]+)@[^/]+\/(.+)$/);
    const manifest = manifests.get(name);
    const target = manifest?.json.exports?.[subpath]?.default;
    if (!url || url[1] !== name || `./${url[2]}` !== target) { wrongFile.push(`${key}: ${map[key]} (resolves to ${target})`); continue; }
    /** The file the URL serves, the minified bundle, in both runs: the development build keeps workspace packages external. */
    for (const [, spec] of readFileSync(new URL(`../${manifest.dir}${target.slice(2)}`, import.meta.url), 'utf8').matchAll(BARE)) {
      read++;
      if (!keys.includes(spec)) missing.push(`${key} imports ${spec}`);
    }
  }
  assert.deepEqual(wrongFile, [], 'each URL is the file its package resolves the specifier to');
  assert.ok(read >= 7, `only ${read} bare imports read across the mapped bundles: select's five and selectable's two at least`);
  assert.deepEqual(missing, [], 'every bare import of a mapped bundle is mapped');
});

test("select's CDN page draws the select in its markup, warning-free; imported before wire() it draws nothing", () => {
  const script = selectPage.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const markup = selectPage.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '').trim();
  assert.match(markup, /^<form>[\s\S]*<vera-select name="flavor">[\s\S]*<\/form>$/, 'the page markup is the form alone');
  assert.deepEqual(runPage(script, markup), [], 'the page draws the select, reads vanilla, and says nothing');

  /** CONTROL: hoisted above wire(), the select is defined with no renderer: one no-renderer warning, nothing drawn. */
  const wrongOrder = `import '@vera-components/select';\n${script.replace(/^.*await import\('@vera-components\/select'\).*$/m, '')}`;
  assert.notEqual(wrongOrder, `import '@vera-components/select';\n${script}`, 'CONTROL: the dynamic import was taken out');
  const noise = runPage(wrongOrder, markup);
  assert.equal(noise.filter((line) => line.includes('no-renderer')).length, 1, `CONTROL: one no-renderer warning, got ${JSON.stringify(noise)}`);
  assert.ok(noise.includes('error: [docs-recipes] the select drew nothing'), `CONTROL: nothing drawn, got ${JSON.stringify(noise)}`);
});
