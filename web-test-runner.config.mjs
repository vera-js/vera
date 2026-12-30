import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultReporter } from '@web/test-runner';
import { playwrightLauncher } from '@web/test-runner-playwright';
import { demoMarkups } from './tests/demo-markups.mjs';
import { versions } from './tests/pattern-rules.mjs';
import { extendSeeds } from './tests/fuzz-seeds.mjs';
import { posix } from './scripts/fs-path.mjs';

/**
 * Browser-truth test layer.
 *
 * Only a real engine can say a feature works, because jsdom cannot stand in for one where it
 * matters: jsdom has no `adoptedStyleSheets`, no `CSSStyleSheet.replaceSync`, no
 * `CSSScopeRule`, does not parse declarative shadow DOM, and runs no layout engine. So
 * `@verajs/styles` had never once executed its real code path, and hydration could not be tested
 * end to end. Those are not gaps in the suites — they are gaps in the environment.
 *
 * These suites hold what only a real browser can prove. Everything else stays under `node --test`,
 * which is faster and runs against both build conditions.
 *
 *   npm run test:browser              # chromium
 *   npm run test:browser:all          # chromium, firefox, webkit (each also runs the production pass)
 *   VERA_DIST=production npm run test:browser   # the production pass alone: its declared files on the .min bundles
 *   VERA_BROWSERS=webkit npm run test:browser
 *
 * Selected by environment variable rather than a CLI flag, matching `VERA_DIST`. `--browsers` is
 * not usable here: `@web/test-runner` rejects it whenever the config defines launchers itself, so
 * the invocation this comment used to suggest could never have worked.
 *
 * `nodeResolve` is required: the development bundles import `@verajs/inserts` as a bare specifier
 * (that is the point — the consumer's bundler dedupes it), and a browser cannot resolve that alone.
 */
/**
 * **A module that fails once, then loads**: `…/fixtures/autoloader/once/<token>/<tag>.js` answers 404 the first time
 * that exact path is asked for and a module defining `<tag>` every time after, the dropped connection that comes back
 * which the autoloader's `retry` exists for. The token is the asking row's, so each row on each engine gets its own
 * first failure from this one server. The paths already failed live in the route's own closure, one per server.
 * `?also=<tag>` defines a second tag in the same module (one module, two tags), `?then=throw` throws after defining,
 * and every run counts itself in `globalThis.veraOnceRuns[<tag>]`, so a row can assert a module ran exactly once.
 */
const failOnce = () => {
  const failed = new Set();
  const tagName = /^[a-z][a-z0-9]*-[a-z0-9-]*$/;
  return async (ctx, next) => {
    const match = /^\/tests\/browser\/fixtures\/autoloader\/once\/[a-z0-9]+\/([a-z][a-z0-9]*-[a-z0-9-]*)\.js$/.exec(ctx.path);
    if (match === null) return next();
    ctx.set('cache-control', 'no-store');
    if (!failed.has(ctx.path)) {
      failed.add(ctx.path);
      ctx.status = 404;
      return;
    }
    const tags = [match[1]];
    if (typeof ctx.query.also === 'string' && tagName.test(ctx.query.also)) tags.push(ctx.query.also);
    ctx.type = 'text/javascript';
    ctx.body =
      `(globalThis.veraOnceRuns ??= {})['${match[1]}'] = (globalThis.veraOnceRuns['${match[1]}'] ?? 0) + 1;\n` +
      tags.map((tag) => `customElements.define('${tag}', class extends HTMLElement {});\n`).join('') +
      (ctx.query.then === 'throw' ? `throw new Error('${match[1]} threw after defining');\n` : '');
  };
};

/**
 * **The seeds a browser fuzz walks**: `/fuzz-seeds?base=1,2` answers `extendSeeds(base)` as JSON, so a suite running in a
 * page keeps the node suites' one contract (`tests/fuzz-seeds.mjs`): the standing seeds locally, rotated extras in CI,
 * `VERA_FUZZ_SEEDS` to replay, the banner printed once by this process. A page cannot read the environment itself.
 */
const fuzzSeeds = async (ctx, next) => {
  if (ctx.path !== '/fuzz-seeds') return next();
  const base = String(ctx.query.base ?? '').split(',').filter(Boolean).map(Number).filter(Number.isInteger);
  ctx.set('cache-control', 'no-store');
  ctx.type = 'application/json';
  ctx.body = JSON.stringify(extendSeeds(base));
};

/** **Every component's demo markup** (`tests/demo-markups.mjs`), as JSON: a page reads no files, and a new component is in it by itself. */
const demos = async (ctx, next) => {
  if (ctx.path !== '/demo-markups') return next();
  ctx.type = 'application/json';
  const all = await demoMarkups(`${ROOT}/`);
  /** A page imports these by a path it reads here, which `resolveImport` never sees: each pass is given its own bundles. */
  const served = (path) => minified(path, 'a demo');
  ctx.body = JSON.stringify(production ? all.map((demo) => ({ ...demo, modules: demo.modules.map(served), wires: demo.wires.map((wire) => ({ ...wire, from: served(wire.from) })) })) : all);
  return undefined;
};

/** **The pattern versions to run**, as `features/1`: all of them, or those `VERA_PATTERNS` names (`scripts/patterns-gate.mjs`: the changed ones). */
const patterns = async (ctx, next) => {
  if (ctx.path !== '/pattern-versions') return next();
  const all = versions();
  const asked = process.env.VERA_PATTERNS?.split(',') ?? all;
  const unknown = asked.filter((id) => !all.includes(id));
  if (unknown.length > 0) throw new Error(`VERA_PATTERNS names no pattern here: ${unknown.join(', ')}`);
  ctx.type = 'application/json';
  ctx.body = JSON.stringify(asked);
  return undefined;
};

/**
 * **What the engine gives a screen reader**, for `executeServerCommand('ax-tree')`: each node of the page's accessibility tree that is not ignored, as its
 * role and its name. Chromium alone, by its DevTools protocol; `null` in Firefox and WebKit, where Playwright gives no engine tree.
 */
const axTree = {
  name: 'ax-tree',
  async executeCommand({ command, session }) {
    if (command !== 'ax-tree') return undefined;
    const page = session.browser.getPage(session.id);
    if (page.context().browser()?.browserType().name() !== 'chromium') return { nodes: null };
    const cdp = await page.context().newCDPSession(page);
    try {
      const { nodes } = await cdp.send('Accessibility.getFullAXTree');
      return { nodes: nodes.filter((node) => !node.ignored).map((node) => ({ role: node.role?.value ?? '', name: node.name?.value ?? '' })) };
    } finally {
      await cdp.detach();
    }
  },
};

/** The redirect hops that carried an id, for `/wtr-hops`. */
const hops = [];

/**
 * **The engines' own history limits, for the suites under `tests/browser/limits/`** (2026-11-27). Playwright launches
 * Chromium with `--disable-ipc-flooding-protection` and sets Firefox's `dom.navigation.navigationRateLimit.count` to 0,
 * which turns off the cap a real browser puts on history writes (200 per 10 s in both; WebKit's 100 is left on), so a
 * suite about what happens past the cap read nothing under the default launch. `VERA_DEFAULT_LIMITS=1` runs those suites
 * alone, with both restored; a normal run leaves them out. `scripts/browser-all.mjs` runs both passes on every engine.
 */
const defaultLimits = process.env.VERA_DEFAULT_LIMITS === '1';
/**
 * **A select's long-list window held back, for the suites under `tests/browser/held/`** (2026-12-12). Their rows act in a
 * select's first frames before `@vera-components/select/window` arrives, as a slow network gives it, so the runner holds
 * that bundle while a row asks it to (`/wtr-hold-window?on`, until `?off`). The hold cannot be scoped to the page that asked
 * (the select's own bare import carries no page), so it lives only in a pass of its own: `VERA_HELD_WINDOW=1` runs those
 * suites alone, one file at a time, and only that pass has the route; a normal run leaves them out, and no other file's
 * window can wait on it. A hold left on (a row that failed before its release) lets go by itself after `releaseAfter` ms.
 * `scripts/browser-all.mjs` runs the pass on every engine.
 */
const heldWindow = process.env.VERA_HELD_WINDOW === '1';
export const createHoldWindow = ({ releaseAfter }) => {
  let held = null;
  let release = () => {};
  let timer;
  const off = () => {
    clearTimeout(timer);
    release();
    held = null;
  };
  return async (ctx, next) => {
    if (ctx.path === '/wtr-hold-window') {
      if ('on' in ctx.query && held === null) {
        held = new Promise((done) => (release = done));
        timer = setTimeout(off, releaseAfter);
      } else if (!('on' in ctx.query)) off();
      ctx.body = 'ok';
      return;
    }
    if (held !== null && /\/vera-select-window\.(min\.)?js$/.test(ctx.path)) await held;
    return next();
  };
};
const launchOptionsFor = (product) => {
  const chromiumArgs = { args: ['--js-flags=--expose-gc'] };
  if (!defaultLimits) return product === 'chromium' ? chromiumArgs : undefined;
  if (product === 'chromium') return { ...chromiumArgs, ignoreDefaultArgs: ['--disable-ipc-flooding-protection'] };
  if (product === 'firefox') return { firefoxUserPrefs: { 'dom.navigation.navigationRateLimit.count': 200 } };
  return undefined;
};

/**
 * **The production pass** (`VERA_DIST=production`, the node suites' switch): the same rows against the `.min` bundles,
 * where `__DEV__` is baked false and the minifier has run, so a difference between the two builds in what the DOM does
 * shows here and not only on a user's page. A bare specifier resolves through `default` (a condition no package
 * declares replaces the runner's `development`), a test's own `dist/development/<name>.js` import is rewritten to
 * `dist/<name>.min.js` (an error where there is none), and any request that still reaches a development bundle is
 * refused with a 404, so nothing falls back to it. It runs a
 * declared list of files, `tests/browser/production/` first, whose control reads that each module loaded is the
 * minified one, core's included; a normal run leaves that folder out.
 */
const production = process.env.VERA_DIST === 'production';
/**
 * **The rows the production pass leaves out, by name**: each asserts what only the development build does, by design.
 * Served at `/production-skips` (the titles in this pass, none in any other) to `tests/browser/production-skips.js`,
 * which the row's file imports first and which declares each listed row without its function, so mocha reports it
 * pending (skipped). Not mocha's `grep`: the
 * runner counts a row grep leaves unrun as failed. `tests/browser-production-skips.test.mjs` holds this list's count and
 * finds each title once in its file, which imports the helper, so a renamed row fails there instead of dropping out.
 */
export const PRODUCTION_SKIPS = [
  { file: 'tests/browser/motion-host.test.js', title: 'reduced motion shows the played state; enableMotion() (development) lets the author see the animation', why: "the host's enableMotion() forces roots only under __DEV__" },
  { file: 'tests/browser/motion-host.test.js', title: 'a shadow root created after enableMotion() is forced too', why: "the host's enableMotion() forces roots only under __DEV__" },
  { file: 'tests/browser/motion-host.test.js', title: 'every reduced-motion rule carries the force exclusion, and the no-script rules do not', why: "the host writes the force exclusion only under __DEV__: in production a reduced rule is its bare selector, so nothing can unset it (host/deliver.ts unforced)" },
  { file: 'tests/browser/motion-host.test.js', title: 'development names a keyframe value the engine cannot read, bare or positioned, and none it can', why: 'motion-invalid-css is said only under __DEV__ (motion/src/host/compile.ts)' },
  { file: 'tests/browser/motion-starter.test.js', title: 'one kernel on the page: no kernel-twice said', why: 'kernel-twice is said only under __DEV__ (directives/src/kernel.ts reportTwice): in production nothing is said either way' },
  { file: 'tests/browser/motion-starter.test.js', title: 'CONTROL: directives-core loaded beside the starter is a second kernel, and says kernel-twice', why: 'kernel-twice is said only under __DEV__ (directives/src/kernel.ts reportTwice): in production the second kernel is silent' },
  { file: 'tests/browser/motion-scroll-css.test.js', title: 'development names an ease the engine cannot read, and the element still plays (its ease falls to the engine default)', why: 'motion-setting-easing is said only under __DEV__ (motion/src/host/compile.ts): in production the element plays unsaid, which the row reads as named in development' },
  { file: 'tests/browser/motion-scroll-css.test.js', title: 'development names the key kinetics would play, once, and the plain scrub beside it says nothing', why: 'motion-needs-kinetics is said only under __DEV__ (motion/src/diagnostics.ts): in production the element scrubs without the key unsaid, which the row before it reads in both builds' },
  { file: 'tests/browser/alert.test.js', title: 'an English severity in a page of another language is warned about, inside a shadow root too', why: 'the warning is said only under __DEV__ (alert/src/element.ts): in production nothing is said' },
  { file: 'tests/browser/alert.test.js', title: 'development names a close button nobody can name, read as every component reads a name (CONTROL: a named one is not)', why: 'the warning is said only under __DEV__ (alert/src/element.ts): in production nothing is said' },
  { file: 'tests/browser/copy-button.test.js', title: 'warns for a submit button in a form, and not for a plain one', why: 'copy-button-submits is said only under __DEV__ (copy-button/src): in production nothing is' },
  { file: 'tests/browser/copy-button.test.js', title: 'with nothing to copy it fails and warns', why: 'copy-button-nothing is said only under __DEV__ (copy-button/src): in production nothing is' },
  { file: 'tests/browser/dialog.test.js', title: 'dismiss="none" with no button in it: development says so once it opens (CONTROL: not with one)', why: 'dialog-stays-no-button is said only under __DEV__ (dialog/src/element.ts): in production nothing is said' },
  { file: 'tests/browser/inline-edit.test.js', title: 'says that a save button would submit the form, and nothing about one that does not', why: 'inline-edit-submits is said only under __DEV__ (inline-edit/src): in production nothing is said' },
  { file: 'tests/browser/markdown-editor.test.js', title: 'development says it once where there is no textarea, and for a command there is none of (CONTROL: both named by code)', why: 'both are said only under __DEV__ (markdown-editor/src/element.ts): in production nothing is said' },
  { file: 'tests/browser/menubar.test.js', title: 'development warns of a bar that holds links only, and not of one with a button too', why: 'menubar-navigation is said only under __DEV__ (menubar/src/element.ts): in production nothing is said' },
  { file: 'tests/browser/rich-text-editor.test.js', title: 'a toolbar the page made a popover stays as the page has it, and development says so (CONTROL: without floating it says nothing)', why: 'the note is said only under __DEV__ (rich-text-editor/src/element.ts): in production nothing is said' },
  { file: 'tests/browser/tabs.test.js', title: 'a page reset hiding [hidden] with display: none blocks find-in-page, and development says so once (tabs-until-found-blocked; CONTROL: without the reset, nothing)', why: 'tabs-until-found-blocked is said only under __DEV__ (tabs/src/element.ts): in production nothing is said' },
  { file: 'tests/browser/tree-form.test.js', title: 'two items of one value in a named tree warn once, tree-value-twice (CONTROL: unique values warn nothing)', why: 'tree-value-twice is said only under __DEV__ (tree/src): in production nothing is said' },
  { file: 'tests/browser/tree-form-late.test.js', title: 'the form entry after the plain one says tree-form-too-late, once', why: 'tree-form-too-late is said only under __DEV__ (tree/src): in production nothing is said' },
  { file: 'tests/browser/virtual-list.test.js', title: 'development says once, a second after it connects, what keeps it from working, and nothing where all is well', why: 'the warnings are said only under __DEV__ (virtual-list/src/element.ts): in production nothing is said' },
];
const productionSkips = async (ctx, next) => {
  if (ctx.path !== '/production-skips') return next();
  ctx.set('cache-control', 'no-store');
  ctx.type = 'application/json';
  ctx.body = JSON.stringify(production ? PRODUCTION_SKIPS.map(({ title }) => title) : []);
  return undefined;
};
/** The components whose rows run in it too: the `.min` bundles are what people install. All of a component's files, none left out. */
export const PRODUCTION_COMPONENTS = ['alert', 'avatar', 'chip-group', 'combobox', 'copy-button', 'dialog', 'disclosure', 'field', 'hidden-parts', 'inline-edit', 'kbd', 'listbox', 'look-layer-app-css', 'look-layer-demos', 'markdown-editor', 'mention-input', 'menu', 'menubar', 'plain-memory', 'progress', 'resizer', 'rich-text-editor', 'tabs', 'toc', 'tree', 'virtual-list'];
export const PRODUCTION_FILES = ['tests/browser/production/**/*.test.js', 'tests/browser/motion-*.test.js', 'tests/browser/select.test.js', 'tests/browser/check-draws.test.js', 'tests/browser/directive*.test.js', ...PRODUCTION_COMPONENTS.flatMap((name) => [`tests/browser/${name}.test.js`, `tests/browser/${name}-*.test.js`])];
const ROOT = realpathSync.native(fileURLToPath(new URL('.', import.meta.url)));
/** The `.min` bundle of a development one. */
const minified = (path, asker) => {
  const min = path.replace('/dist/development/', '/dist/').replace(/\.js$/, '.min.js');
  if (!existsSync(join(ROOT, decodeURIComponent(min)))) throw new Error(`[vera] production pass: ${asker} has no minified bundle at ${min}`);
  return min;
};
/**
 * Rewritten where the import is resolved, not where the file is served, so a page that reaches one bundle both by its
 * bare specifier and by its `dist/development/` path still loads one module: two URLs would be two copies, and a
 * component's second copy throws at `define`.
 */
const minifiedImports = {
  name: 'vera-production-imports',
  resolveImport({ source, context }) {
    if (!production || !source.includes('/dist/development/')) return undefined;
    const { pathname: path, search } = new URL(source, `http://pass${context.path}`);
    if (!path.endsWith('.js')) return undefined;
    /** With its query, by which a test asks for a second copy. */
    return minified(path, source) + search;
  },
};
/**
 * **How many of the control's rows passed**, written to `VERA_PRODUCTION_REPORT` when the production pass ends, so the
 * gate (`scripts/browser-all.mjs`) refuses a pass whose control ran nothing: a pass that loaded no production bundle
 * would otherwise read green on every row it skipped or never found.
 */
const CONTROL = 'tests/browser/production/resolved.test.js';
const controlReport = process.env.VERA_PRODUCTION_REPORT;
const passedIn = (suite) => (suite === undefined ? 0 : suite.tests.filter((row) => row.passed && !row.skipped).length + suite.suites.reduce((sum, inner) => sum + passedIn(inner), 0));
const controlReporter = (file) => ({
  onTestRunFinished({ sessions }) {
    const control = sessions.filter((session) => posix(session.testFile).endsWith(CONTROL));
    writeFileSync(file, JSON.stringify({ files: control.length, passed: control.reduce((sum, session) => sum + passedIn(session.testResults), 0) }));
  },
});
/** Whatever still asks for a development file in the production pass is refused, so nothing falls back to it unseen. */
const refuseDevelopment = async (ctx, next) => {
  if (!production || !ctx.path.includes('/dist/development/') || !ctx.path.endsWith('.js')) return next();
  ctx.status = 404;
  ctx.body = `[vera] production pass: ${ctx.path} is a development bundle`;
  return undefined;
};

/**
 * **A bundle built from other sources than the checkout's is not built** (2026-12-10): a rebase or checkout rewrites the
 * source files it changes, and a pass that then serves the bundles built before it reads the old code as if it were the
 * new, red rows that are not the code's (a stale motion bundle read as a production-only bug once, by this pass, and was
 * disproved by a clean build). So in the production pass a bundle is served only when every file its own source map
 * names still holds the text the map recorded: the map's `sources` and `sourcesContent` are exactly what the build
 * read, its own package's and every package it inlines (core's lists inserts; a component's, components-utils and
 * shared-utils), so no list here can drift from the rollup configs. Text, not file times: CI builds in one job and
 * tests in another, its fresh checkout newer than the unpacked bundles, and an age check refused every bundle there
 * (all three engines red at import, 2026-12-10); a source restored to its old text is equal again, not newer. A source
 * the map names that is gone or recorded no text is stale too, and a bundle with no map is refused: a production build
 * always writes one, with every source's text. The request fails naming the file, and the package to rebuild. The gate
 * builds first, so there it never refuses.
 */
/** The package a served path belongs to (`components/menu`, `hooks`, `core`), for the message; or null. */
export const packageOf = (path) => /^\/packages\/(components\/[^/]+|[^/]+)\/dist\//.exec(path)?.[1] ?? null;
/** What a bundle was not built from, by its map: a source whose text changed, one that is gone or has no recorded text, or the map itself missing; null when built. */
export const staleAgainst = (bundle) => {
  const map = `${bundle}.map`;
  if (!existsSync(map)) return `${posix(relative(ROOT, map))} (missing: a production build writes one)`;
  const { sources, sourcesContent = [] } = JSON.parse(readFileSync(map, 'utf8'));
  for (let i = 0; i < sources.length; i++) {
    const path = resolve(dirname(map), sources[i]);
    const name = posix(relative(ROOT, path));
    if (!existsSync(path)) return `${name} (gone)`;
    if (typeof sourcesContent[i] !== 'string') return `${name} (no text in the map)`;
    if (readFileSync(path, 'utf8') !== sourcesContent[i]) return `${name} (changed)`;
  }
  return null;
};
/**
 * Each bundle's answer, once a run: its map can be large, and a page asks for the same bundle many times. So a long
 * `--watch` session keeps its first answer across a rebuild in the middle of it: restart the runner after a build.
 */
const staleness = new Map();
const refuseStale = async (ctx, next) => {
  const pkg = production && ctx.path.endsWith('.js') ? packageOf(ctx.path) : null;
  const file = pkg === null ? null : join(ROOT, decodeURIComponent(ctx.path));
  if (file === null || !existsSync(file)) return next();
  if (!staleness.has(file)) staleness.set(file, staleAgainst(file));
  const source = staleness.get(file);
  if (source === null) return next();
  ctx.status = 409;
  ctx.body = `[vera] production pass: ${ctx.path} was built from other sources than ${source}: not built at this checkout; rebuild ${pkg}`;
  console.error(ctx.body);
  return undefined;
};

export default {
  /**
   * **The root in its canonical spelling, not the launching shell's.** On Windows the drive letter's case follows how the
   * shell got its cwd (VS Code starts one in `c:\…`, Git Bash's `/c/…` gives `C:\…`), while node-resolve's realpath
   * through a workspace link always answers `C:\…`. The runner compares the two by case, so from a lowercase cwd every
   * module reached through a link failed with "could not be converted to a browser path" (65 Chromium rows red).
   * `realpathSync.native` answers the file system's own spelling, whichever shell launched the run, and the config's own
   * directory, not the cwd, is the checkout, so a run with `--config` from another directory roots here too.
   */
  rootDir: ROOT,
  files: heldWindow ? 'tests/browser/held/**/*.test.js'
    : defaultLimits ? 'tests/browser/limits/**/*.test.js'
    : production ? PRODUCTION_FILES
    : ['tests/browser/**/*.test.js', '!tests/browser/limits/**', '!tests/browser/production/**', '!tests/browser/held/**'],
  nodeResolve: production ? { exportConditions: ['production'] } : true,
  plugins: [minifiedImports, axTree],
  ...(production && controlReport !== undefined ? { reporters: [defaultReporter(), controlReporter(controlReport)] } : {}),
  /**
   * A real SSE wire for the stream suite: the runner's own server pushes one JSON patch and one
   * named markup event per connection, then holds until the client closes — a real EventSource
   * against real server bytes, on every engine. (WebSocket stays stub-covered in the node
   * suite: wtr's server exposes no upgrade seam, and the socket half's logic — pump, queue,
   * reconnect — is transport-independent.)
   */
  middleware: [
    refuseDevelopment,
    refuseStale,
    productionSkips,
    ...(heldWindow ? [createHoldWindow({ releaseAfter: 3000 })] : []),
    async (ctx, next) => {
      if (ctx.path !== '/wtr-sse') return next();
      ctx.respond = false;
      const res = ctx.res;
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write('data: {"streamed": 21}\n\n');
      setTimeout(() => res.write('event: story\ndata: <em id="sse-pushed">pushed</em>\n\n'), 60);
      ctx.req.on('close', () => res.end());
    },
    /**
     * A redirect out of this origin, for the remote pack's redirect rows. The runner's one server answers as two origins,
     * `localhost` and `127.0.0.1`, which is what a browser calls cross-origin. `/wtr-hop?to=…` redirects there; every
     * `/wtr-open/…` address allows each request, as a site that wants the answer does. `/wtr-hops` lists the hops taken, as
     * `METHOD host id`, so a row can show which origin was asked.
     */
    async (ctx, next) => {
      /**
       * A service worker of its own for the remote rows, whose scope is `/wtr-sw/` so it controls no other file's page. It
       * answers `/wtr-sw/made` itself and `/wtr-sw/pass` with the other origin's answer, as a worker that proxies does.
       */
      if (ctx.path === '/wtr-sw/worker.js') {
        ctx.type = 'text/javascript';
        ctx.body = `const other = location.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  const { pathname, search } = new URL(e.request.url);
  if (pathname === '/wtr-sw/made') e.respondWith(new Response('<b id="made">x</b>', { headers: { 'content-type': 'text/html' } }));
  if (pathname === '/wtr-sw/pass') e.respondWith(fetch('http://' + other + ':' + location.port + '/wtr-open/a' + search));
});`;
        return;
      }
      if (ctx.path === '/wtr-sw/page') {
        ctx.type = 'text/html';
        ctx.body = `<!doctype html><body><script type="module">import * as d from '/packages/directives/dist/development/vera-directives.js'; window.d = d;</script></body>`;
        return;
      }
      /**
       * A page of its own for one `remote(options)` (the pack's config is per page): `/wtr-remote-page?o=<JSON>` wires the
       * development bundle with those options, so the redirect-mode rows each get the setting they test.
       */
      if (ctx.path === '/wtr-remote-page') {
        ctx.type = 'text/html';
        ctx.body = `<!doctype html><body><script type="module">import * as d from '/packages/directives/dist/development/vera-directives.js'; d.wireDirectives([d.expressions, d.interactions, d.remote(JSON.parse(new URLSearchParams(location.search).get('o')))]); window.d = d;</script></body>`;
        return;
      }
      if (ctx.path === '/wtr-hops') { ctx.body = hops; return; }
      /** One body, served as the type asked for: whether its image's handler ran says whether it was put in the page. */
      if (ctx.path === '/wtr-typed') {
        ctx.type = ctx.query.type;
        ctx.body = '<img id="typed" src="data:," onerror="window.typedRan = (window.typedRan ?? 0) + 1">';
        return;
      }
      const open = ctx.path.startsWith('/wtr-open/');
      if (ctx.path !== '/wtr-hop' && !open) return next();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      ctx.set(cors);
      if (ctx.query.id) hops.push(`${ctx.method} ${ctx.host} ${ctx.query.id}`);
      if (ctx.method === 'OPTIONS') { ctx.status = 204; return; }
      if (!open) { ctx.redirect(ctx.query.to); return; }
      if (ctx.path === '/wtr-open/sse') {
        ctx.respond = false;
        ctx.res.writeHead(200, { ...cors, 'content-type': 'text/event-stream' });
        ctx.res.write('data: <b id="foreign">x</b>\n\n');
        ctx.req.on('close', () => ctx.res.end());
        return;
      }
      ctx.type = ctx.path.endsWith('json') ? 'application/json' : 'text/html';
      ctx.body = ctx.path.endsWith('json') ? '{"total":666}' : '<b id="foreign">x</b>';
    },
    failOnce(),
    fuzzSeeds,
    demos,
    patterns,
  ],
  /**
   * WebKit is the one that matters most and the one nothing else would catch: `@scope` and
   * `adoptedStyleSheets` have their shakiest support there, and both are load-bearing for
   * `@verajs/styles`. Firefox covers a second engine's custom-element and focus semantics.
   *
   * CI installs chromium only by default; `VERA_BROWSERS` selects more.
   */
  browsers: (process.env.VERA_BROWSERS ?? 'chromium')
    .split(',')
    .map((product) => product.trim())
    .filter(Boolean)
    .map((product) =>
      playwrightLauncher({
        product,
        /**
         * Chromium only, and only useful to the memory suites: `window.gc` lets a test prove a node
         * is collectable rather than assume it. jsdom cannot answer this — it reports an observed
         * node as retained even after `disconnect()`, which is its own bookkeeping. Ignored by the
         * other engines, whose suites skip those checks.
         */
        launchOptions: launchOptionsFor(product),
        /**
         * The second half of the load-tolerance pair with `browserStartTimeout` below: raising
         * that knob alone moved the same WebKit failure one step later, into Playwright's OWN 30s
         * default on the session's first `page.goto`. Both waits are infrastructure — nothing in
         * them is content — so both get the same generous ceiling, and the per-TEST timeout stays
         * tight.
         */
        createPage: async ({ context }) => {
          const page = await context.newPage();
          page.setDefaultNavigationTimeout(120000);
          return page;
        },
      })
    ),
  /**
   * WebKit under FULL-GATE load fails to CREATE a test page inside the default 30s — three
   * startup timeouts per run, with every test that did run green on all three engines (recorded
   * as the known infra flake before this was raised). A startup timeout is pure machine-load
   * tolerance: nothing it waits on is content, so waiting longer cannot mask a failure the way a
   * lengthened TEST timeout could — which stays at 5s for exactly that reason.
   */
  browserStartTimeout: 120000,
  /**
   * The other half of the same load story: with three engines x cores/2 files in flight, WebKit
   * intermittently fails to CREATE a page at all — with every test that did run green (456/0 at
   * the last occurrence), so the failure is the harness's own concurrency, not content. Halving
   * in-flight files keeps WebKit reliably able to open pages; the wall-clock cost on the full
   * suite measured under a second per engine.
   */
  concurrency: heldWindow ? 1 : Number(process.env.VERA_WTR_CONCURRENCY ?? 3),
  /**
   * **2026-09-18: the same symptom appeared again and is NOT load, and not concurrency.** Measured,
   * because the two paragraphs above would have sent the next person the wrong way:
   *
   * - it reproduces on an IDLE machine (load average 3, nothing else running);
   * - `VERA_WTR_CONCURRENCY=1` does not help — the count is identical;
   * - killing 22 leaked Playwright processes first does not help;
   * - Playwright launches WebKit and renders a page in 1.4 s, so the browser is healthy;
   * - it reproduces with the working tree's changes REVERTED and rebuilt, so it is not content;
   * - and `413 passed` is now DETERMINISTIC across runs, where a load flake varied (420, 456).
   *
   * What it actually is: WebKit stops being able to open a page after roughly 59 of the 79 files in
   * ONE browser instance. `tests/browser/shadow-modes.test.js` is where it lands, and that file
   * passes in 2.3 s when run alone — so the boundary is cumulative pages opened, not any one file.
   * Chromium and Firefox complete the same run.
   *
   * Left unfixed rather than papered over: raising the timeout again would only wait longer for a
   * browser that has stopped answering. The fix is to make the runner recycle the WebKit instance
   * partway through, or to move past the Playwright version that does this.
   */
  testFramework: {
    config: { timeout: 5000 },
  },
};
