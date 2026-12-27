/**
 * Which entry points can be imported where there is no DOM.
 *
 * SSR is a first-class consumption mode, so a shared module that both halves of an app import is an
 * ordinary thing to write — and `@verajs/renderer` captures `document` at module scope, so importing
 * it on a server throws `ReferenceError: document is not defined` before a line of app code runs.
 *
 * That behavior is defensible: a DOM renderer needs a DOM, and there is nothing useful it could do
 * server-side. What was not defensible was the silence. `@verajs/router` documents this property
 * *for itself*, in both its README and `llms.txt` — "importing the router is side-effect-free… so
 * `import '@verajs/router'` is safe in Node" — and nothing said the renderer is the other way, which
 * invites exactly the wrong inference.
 *
 * So the answer is written down, and this is what keeps it true. **Each side of the table is
 * load-bearing**: a package moving from safe to throwing breaks a consumer's server, and one moving
 * from throwing to safe means the docs now understate what works.
 *
 * Child processes with no globals installed, because this file's siblings set up jsdom and a package
 * that reads `document` at import time would find one.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { isProduction } from './dist.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const condition = isProduction ? 'production' : 'development';

/** Imports one specifier in a bare Node process and answers what happened. */
const importInNode = (specifier) => {
  try {
    execFileSync(
      process.execPath,
      ['--conditions', condition, '--input-type=module', '-e', `await import(${JSON.stringify(specifier)});`],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    return null;
  } catch (error) {
    const text = String(error.stderr ?? error.message);
    /** The line that IS the diagnostic, not any line containing 'Error': a one-line minified
     *  bundle's source excerpt (which node prints above the error) can itself contain the word
     *  — `class S extends Error` did, and the picker returned the whole bundle. */
    return text.split('\n').find((line) => /^\s*[A-Za-z]*Error[:\s]/.test(line))?.trim() ?? text.slice(0, 120);
  }
};

/**
 * Node-safe: importing does not touch the DOM. `@verajs/ssr` is here by necessity, and
 * `@verajs/jsx` because it is a build-time transform — but `keyed`, `spread`, `slots` and `tag` are
 * here too, which is not obvious from the fact that their parent entry is not.
 *
 * `slots` is the one that has to stay this way for a reason beyond tidiness: `@verajs/ssr` renders
 * light-DOM slots by reaching the module through the insert registry, in Node, with no DOM. It
 * imports nothing and derives every document from the nodes it is handed, which is what keeps it
 * importable there — and this list is what keeps that true.
 */
const SAFE = [
  '@verajs/core',
  '@verajs/lite',
  '@verajs/static',
  '@verajs/inserts',
  '@verajs/store',
  '@verajs/store/collections',
  '@verajs/store/resource',
  '@verajs/renderer/keyed',
  '@verajs/renderer/slots',
  '@verajs/renderer/hydration',
  '@verajs/renderer/hydrate-slots',
  '@verajs/renderer/namespaces',
  '@verajs/renderer/elements',
  '@verajs/renderer/portal',
  '@verajs/renderer/native-elements',
  '@verajs/renderer/multi-window',
  '@verajs/renderer/until',
  '@verajs/renderer/allow-refresh',
  '@verajs/renderer/spread',
  '@verajs/renderer/tag',
  '@verajs/router',
  '@verajs/styles',
  '@verajs/styles/css',
  '@verajs/styles/css-served',
  '@verajs/autoloader',
  '@verajs/jsx',
  '@verajs/ssr',
  /** The named-reference table: a string and a Map, no DOM at all. */
  '@verajs/ssr/named-references',
  /** The hooks read the document of the element they are handed, at each call; typeahead and virtual-range read none. */
  '@verajs/hooks/anchor',
  '@verajs/hooks/announce',
  '@verajs/hooks/labeled',
  '@verajs/hooks/focus-handoff',
  '@verajs/hooks/light-dismiss',
  '@verajs/hooks/selectable',
  '@verajs/hooks/roving-focus',
  '@verajs/hooks/sortable',
  '@verajs/hooks/typeahead',
  '@verajs/hooks/virtual-range',
  /** Its previews are built when `fontOptions` is called, in the page's own document; on a server it returns the options unchanged. */
  '@vera-components/select/fonts',
  /** Select's long list: it reads the list it is handed, and asks for a frame, only when a long select draws. */
  '@vera-components/select/window',
  '@verajs/directives',
  '@verajs/directives/reactivity',
  '@verajs/directives/core',
  '@verajs/directives/standalone',
  '@verajs/directives/interactions',
  '@verajs/directives/allow-refresh',
  '@verajs/directives/poll',
  '@verajs/directives/compile',
  '@verajs/directives/each',
  '@verajs/directives/expressions',
  '@verajs/directives/untrusted',
  '@verajs/directives/remote',
  '@verajs/directives/query',
  '@verajs/directives/sensors',
  /** Motion reads the page when it is wired, not when it is imported: a server hands one array to `renderMotion` and the page the same. */
  '@verajs/motion',
  '@verajs/motion/ssr',
  '@verajs/motion/host',
  '@verajs/motion/host-ssr',
  '@verajs/motion/internal',
  '@verajs/motion/intersection',
  '@verajs/motion/kinetics',
  '@verajs/motion/scroll',
  '@verajs/motion/pointer',
  '@verajs/motion/tilt',
  '@verajs/motion/paint',
  '@verajs/motion/path',
  '@verajs/motion/sequence',
  '@verajs/motion/split',
  '@verajs/motion/stagger',
  '@verajs/motion/keyframes',
  '@verajs/motion/playback',
  '@verajs/motion/tween',
  '@verajs/motion/presets',
  '@verajs/motion/springs',
  '@verajs/motion/starter',
  '@verajs/motion/starter-lite',
];

/**
 * Needs a DOM at import time. The renderer captures `document` and builds two `TreeWalker`s at
 * module scope — deliberately, since sharing them saves an allocation per instance — and the three
 * entries that contain a renderer inherit it. A component's class extends `HTMLElement` at module scope, so a component
 * needs that global first; `@verajs/ssr` provides it (`tests/fixtures/ssr/select-ssr.js` imports select under it).
 *
 * Each entry names the global it misses, so an entry that starts failing for another reason is red.
 */
const NEEDS_A_DOM = {
  '@verajs/renderer': 'document',
  '@verajs/renderer/profiler': 'document',
  '@verajs/jsx/standalone': 'document',
  '@vera-components/select': 'HTMLElement',
  '@vera-components/select/elements': 'HTMLElement',
};

test('every Node-safe entry point imports where there is no DOM', () => {
  const broken = SAFE.map((specifier) => [specifier, importInNode(specifier)]).filter(([, error]) => error);
  assert.deepEqual(
    broken.map(([specifier, error]) => `${specifier}: ${error}`),
    [],
    'an entry point documented as Node-safe now throws on import'
  );
});

test('the entries that need a DOM still say so, rather than failing later', () => {
  const quiet = Object.keys(NEEDS_A_DOM).filter((specifier) => importInNode(specifier) === null);
  assert.deepEqual(
    quiet,
    [],
    'an entry point that needed a DOM now imports cleanly — the docs understate what works, and the table above should move'
  );
  /** And the failure names the missing global rather than something internal. */
  for (const [specifier, missing] of Object.entries(NEEDS_A_DOM))
    assert.match(
      importInNode(specifier),
      new RegExp(`\\b${missing} is not defined`),
      `${specifier} fails for a reason other than the missing DOM`
    );
});

/**
 * **Import-safety is the weak half of the router's promise — `resolve()` has to be CALLABLE too.**
 *
 * Building an `href` for server-rendered markup is what a named-route resolver is for, so an SSR
 * pass calls `resolve()` where there is no DOM. It was pure string work until the base-path feature
 * routed it through the `<base>` lookup, at which point a function the docs implicitly bless for
 * the server reached for `document.querySelector` — a regression no import test can see, because
 * the module still imports cleanly and only the CALL throws. Caught by re-review the same day, and
 * pinned here so it stays a property rather than an accident.
 *
 * `setBasePath` is exercised in the same breath deliberately: it is the documented way to give a
 * server-side pass a mount point, since there is no document to carry a `<base>` there.
 */
test('resolve() and setBasePath() run where there is no DOM', () => {
  const script = `
    const { setBasePath, resolve, currentRoute } = await import('@verajs/router');
    setBasePath('/app');
    /** No routes are registered in a bare process, so '' is the contract — the point is no throw. */
    if (resolve('missing', {}) !== '') throw new Error('unexpected resolve result');
    /** Nothing has committed, so the honest empty answer — and no DOM reach on the way to it. */
    const here = currentRoute();
    if (here.path !== '' || Object.keys(here.params).length !== 0) throw new Error('unexpected currentRoute');
    setBasePath(null);
  `;
  const result = (() => {
    try {
      execFileSync(
        process.execPath,
        ['--conditions', condition, '--input-type=module', '-e', script],
        { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
      );
      return null;
    } catch (error) {
      return String(error.stderr ?? error.message).slice(0, 300);
    }
  })();
  assert.equal(result, null, `calling the router's URL builder without a DOM threw:\n${result}`);
});
