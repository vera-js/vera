import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { playwrightLauncher } from '@web/test-runner-playwright';
import { extendSeeds } from './tests/fuzz-seeds.mjs';

/**
 * Browser-truth test layer.
 *
 * `VIABILITY.md` calls this the binding constraint on trust, and the 2026-08-22 testing audit
 * measured why: jsdom has no `adoptedStyleSheets`, no `CSSStyleSheet.replaceSync`, no
 * `CSSScopeRule`, does not parse declarative shadow DOM, and runs no layout engine. So
 * `@verajs/styles` had never once executed its real code path, and hydration could not be tested
 * end to end. Those are not gaps in the suites — they are gaps in the environment.
 *
 * These suites hold what only a real browser can prove. Everything else stays under `node --test`,
 * which is faster and runs against both build conditions.
 *
 *   npm run test:browser              # chromium
 *   npm run test:browser:all          # chromium, firefox, webkit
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
const launchOptionsFor = (product) => {
  const chromiumArgs = { args: ['--js-flags=--expose-gc'] };
  if (!defaultLimits) return product === 'chromium' ? chromiumArgs : undefined;
  if (product === 'chromium') return { ...chromiumArgs, ignoreDefaultArgs: ['--disable-ipc-flooding-protection'] };
  if (product === 'firefox') return { firefoxUserPrefs: { 'dom.navigation.navigationRateLimit.count': 200 } };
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
  rootDir: realpathSync.native(fileURLToPath(new URL('.', import.meta.url))),
  files: defaultLimits ? 'tests/browser/limits/**/*.test.js' : ['tests/browser/**/*.test.js', '!tests/browser/limits/**'],
  nodeResolve: true,
  /**
   * A real SSE wire for the stream suite: the runner's own server pushes one JSON patch and one
   * named markup event per connection, then holds until the client closes — a real EventSource
   * against real server bytes, on every engine. (WebSocket stays stub-covered in the node
   * suite: wtr's server exposes no upgrade seam, and the socket half's logic — pump, queue,
   * reconnect — is transport-independent.)
   */
  middleware: [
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
  concurrency: Number(process.env.VERA_WTR_CONCURRENCY ?? 3),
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
