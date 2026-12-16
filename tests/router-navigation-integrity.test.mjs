/**
 * The five defects the router audit found, each pinned so it cannot come back.
 *
 * Tests BUILT artifacts, development AND production (see ./dist.mjs). Plain pass/fail script under
 * node --test: a nonzero exit marks the file failed.
 */
import { load } from './dist.mjs';
import { JSDOM, VirtualConsole } from 'jsdom';

/** jsdom has no scrollTo and reports the miss as an uncaught error; the router's use of it is fine. */
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', () => {});
const dom = new JSDOM('<div></div>', { url: 'http://localhost/start', virtualConsole });
const { window } = dom;
window.scrollTo = () => {};
for (const k of ['HTMLElement', 'CustomEvent', 'PopStateEvent', 'Event', 'MouseEvent', 'Element'])
  globalThis[k] = window[k];
globalThis.window = window;
globalThis.document = window.document;
globalThis.requestAnimationFrame = () => {};

const { initRouter, navigate, setRouterRenderer } = await load('router');
setRouterRenderer((template, view) => { view.textContent = String(template); });

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => (cond ? pass++ : (fail++, console.log('FAIL:', name, extra)));
/**
 * A race is arranged with promises the test holds, never with timers: under a loaded suite a timer
 * can stretch past the margin an arrangement has, and the race it set up does not happen.
 */
const deferred = () => {
  let release;
  const promise = new Promise((resolve) => { release = resolve; });
  return { promise, release };
};
const turn = () => new Promise((r) => setTimeout(r, 0));
/** Macrotask turns until `ready()`, bounded: a router that never gets there fails the control after it. */
const until = async (ready) => {
  for (let i = 0; i < 50 && !ready(); i++) await turn();
};

const app = (routes, options = {}) => {
  const element = window.document.createElement('div');
  const view = window.document.createElement('main');
  view.setAttribute('view', 'main');
  element.appendChild(view);
  window.document.body.appendChild(element);
  const router = initRouter(element, { view: 'main', focusView: false, handleInitial: false, ...options });
  router.addRoutes(routes);
  return { element, router, view };
};

// ── a newer navigation supersedes an older one ────────────────────────────────────────────────
/**
 * The user clicks a route whose component fetches, changes their mind, and clicks a fast one.
 * Without supersession the slow pass finishes last and wins: the app lands on the route the user
 * abandoned, in both the view and the URL, with no error anywhere.
 */
{
  const slow = deferred();
  let reachedSlow = false;
  const { view } = app([
    { path: '/slow', component: () => { reachedSlow = true; return slow.promise.then(() => 'SLOW'); } },
    { path: '/fast', component: () => 'FAST' },
  ]);
  const first = navigate('/slow', 'navigate');
  await until(() => reachedSlow);
  check('the slow component is in flight when the fast click comes', reachedSlow);
  await navigate('/fast', 'navigate');
  slow.release();
  await first;
  await turn();
  check('the last click wins the view', view.textContent === 'FAST', view.textContent);
  check('the last click wins the URL', window.location.pathname === '/fast', window.location.pathname);
}

/** A guard is an await too, so the same race runs through `before-route`. */
{
  const { view, router } = app([
    { path: '/guarded', component: () => 'GUARDED' },
    { path: '/plain', component: () => 'PLAIN' },
  ]);
  const slowGuard = deferred();
  let reachedGuard = false;
  router.on('before-route', async (to) => {
    if (to.path === '/guarded') { reachedGuard = true; await slowGuard.promise; }
    return true;
  });
  const first = navigate('/guarded', 'navigate');
  await until(() => reachedGuard);
  check('the slow guard is in flight when the plain click comes', reachedGuard);
  await navigate('/plain', 'navigate');
  slowGuard.release();
  await first;
  await turn();
  check('a slow guard cannot resurrect its navigation', view.textContent === 'PLAIN', view.textContent);
}

/**
 * The race that enters through the SAME-PATH early return: the user is on a page, clicks a slow
 * route, changes their mind and clicks back to the page they are on (or presses Back to it). That
 * arrival used to answer "already there" without superseding, so the abandoned navigation landed
 * later — view AND URL — on a page the user had chosen to stay on. The fix bumps the ticket only
 * when the newest navigation has NOT committed, which is what keeps `applyHash`'s synchronous
 * popstate re-entry (a same-path arrival by design) from canceling its own navigation's scroll
 * and focus work — router-hash and router-scroll hold that side of the line.
 */
{
  const finished = [];
  const lazy = deferred();
  let reachedLazy = false;
  const { view } = app([
    { path: '/home', component: () => { finished.push('home'); return 'HOME'; } },
    { path: '/lazy', component: () => { reachedLazy = true; return lazy.promise.then(() => { finished.push('lazy'); return 'LAZY'; }); } },
  ]);
  await navigate('/home', 'navigate');
  const inFlight = navigate('/lazy', 'navigate');
  await until(() => reachedLazy);
  check('the slow component is in flight when the user stays', reachedLazy);
  await navigate('/home', 'navigate');   // "no, stay here" — the same-path arrival
  lazy.release();
  await inFlight;
  await turn();
  check('the race was real — the slow component still finished last',
    finished[finished.length - 1] === 'lazy', finished.join(','));
  check('a same-path arrival supersedes the in-flight navigation: the view', view.textContent === 'HOME', view.textContent);
  check('and the URL', window.location.pathname === '/home', window.location.pathname);
}

// ── params are percent-decoded ────────────────────────────────────────────────────────────────
{
  let name, rest;
  app([
    { path: '/u/:name', component: (p) => { name = p.name; return ''; } },
    { path: '/w/*rest', component: (p) => { rest = p.rest; return ''; } },
  ]);
  await navigate('/u/John%20Doe', 'navigate');
  check('a space in a param', name === 'John Doe', name);
  await navigate('/u/caf%C3%A9', 'navigate');
  check('utf-8 in a param', name === 'café', name);
  await navigate('/w/a%20b/c', 'navigate');
  check('wildcard segments decode individually', JSON.stringify(rest) === '["a b","c"]', JSON.stringify(rest));

  /** A URL a person can type by hand must not throw out of routing. */
  await navigate('/u/100%', 'navigate');
  check('a malformed escape yields the raw text', name === '100%', name);
}

// ── route events reach the router element, and can cancel ─────────────────────────────────────
{
  let onElement = 0, onDocument = 0;
  const { element } = app([{ path: '/ev', component: () => '' }]);
  element.addEventListener('vera:before-route', () => onElement++);
  window.document.addEventListener('vera:before-route', () => onDocument++);
  await navigate('/ev', 'navigate');
  check('a listener on the router element fires', onElement === 1, `${onElement}`);
  check('and it still bubbles to document', onDocument === 1, `${onDocument}`);
}

{
  let ran = 0;
  const { element } = app([{ path: '/ev2', component: () => { ran++; return ''; } }]);
  element.addEventListener('vera:before-route', (e) => e.preventDefault());
  await navigate('/ev2', 'navigate');
  check('preventDefault() cancels the navigation', ran === 0, `component ran ${ran}x`);
}

/** The handler API is the other half of the same contract and must be unaffected. */
{
  let ran = 0;
  const { router } = app([{ path: '/g', component: () => { ran++; return ''; } }]);
  router.on('before-route', () => false);
  await navigate('/g', 'navigate');
  check('a handler returning false still cancels', ran === 0, `component ran ${ran}x`);
}

// ── navigate() defaults to a real navigation ──────────────────────────────────────────────────
/**
 * TypeScript required the trigger; plain JS — a first-class consumption mode — did not, and
 * omitting it routed the view while silently leaving the URL behind.
 */
{
  app([{ path: '/no-trigger', component: () => '' }]);
  await navigate('/no-trigger');
  check('navigate(path) moves the URL', window.location.pathname === '/no-trigger', window.location.pathname);
}

// ── a route is matched once per navigation, not twice ─────────────────────────────────────────
/**
 * `getRoute` ran in the redirect scan and again while routing, discarding the first result. For a
 * `path` function that meant calling it — and recompiling its pattern — twice on every navigation.
 */
{
  let compiles = 0;
  app([{ path: () => { compiles++; return '/fn'; }, component: () => '' }]);
  await navigate('/fn', 'navigate');
  await navigate('/elsewhere', 'navigate');
  await navigate('/fn-again', 'navigate');
  check('a path function is called once per navigation', compiles === 3, `${compiles} calls for 3`);
}

/**
 * **Three overlapping navigations, not two.**
 *
 * The two-navigation race above is the one that gets written, and a router can pass it with a single
 * "is this still the latest?" flag while a third in flight still slips through — the middle one
 * resolves after the last and there is nothing left holding it back. Each route component returns a
 * promise the test holds, so all three are provably in flight and they finish in the order the test
 * chooses, under any load: the last fired finishes first, then both losers after the winner has
 * rendered, in each of their two orders. Timers here once raced the scheduler: under a loaded full
 * suite the 5 ms waits between firings stretched past the 40 ms the arrangement had to spare.
 */
for (const order of [['C', 'B', 'A'], ['C', 'A', 'B']]) {
  const key = order.join('').toLowerCase();
  const host = window.document.createElement('div');
  window.document.body.appendChild(host);
  host.innerHTML = '<main view="main"></main>';
  const finished = [];
  const held = {};
  const instance = initRouter(host, { view: 'main' });
  const heldRoute = (name) => () => new Promise((resolve) => {
    held[name] = () => { finished.push(name); resolve(name); };
  });
  instance.addRoutes([
    { path: `/three-${key}-start`, component: () => 'START' },
    { path: `/three-${key}-a`, component: heldRoute('A') },
    { path: `/three-${key}-b`, component: heldRoute('B') },
    { path: `/three-${key}-c`, component: heldRoute('C') },
  ]);
  await navigate(`/three-${key}-start`);

  const caught = [];
  const fire = (path) => navigate(path).catch((error) => caught.push(error.message));
  fire(`/three-${key}-a`);
  await until(() => held.A);
  fire(`/three-${key}-b`);
  await until(() => held.B);
  const last = fire(`/three-${key}-c`);
  await until(() => held.C);
  /** The control: all three in flight at once, or the order below proves nothing. */
  check(`all three route components are in flight (${order})`, Boolean(held.A && held.B && held.C) && finished.length === 0, Object.keys(held).join(','));
  for (const name of order) {
    held[name]?.();
    await turn();
  }
  await last;
  await turn();

  const view = host.querySelector('[view="main"]');
  check(`they finished in the chosen order (${order})`, finished.join(',') === order.join(','), finished.join(','));
  check(`the last navigation wins the view (${order})`, view.textContent === 'C', view.textContent);
  check(`the last navigation wins the URL (${order})`, window.location.pathname === `/three-${key}-c`, window.location.pathname);
}

/**
 * A route that navigates from inside its own component — the render-time redirect. The view and the
 * URL have to end up describing the same route; the failure worth catching is the URL moving on
 * while the outlet keeps the route that asked to leave.
 */
{
  const host = window.document.createElement('div');
  window.document.body.appendChild(host);
  host.innerHTML = '<main view="main"></main>';
  const instance = initRouter(host, { view: 'main' });
  let hop;
  instance.addRoutes([
    { path: '/hop-start', component: () => 'START' },
    { path: '/hop-from', component: () => { hop = navigate('/hop-to').catch(() => {}); return 'FROM'; } },
    { path: '/hop-to', component: () => 'TO' },
  ]);
  await navigate('/hop-start');
  await navigate('/hop-from').catch(() => {});
  check('the component asked to leave', hop !== undefined);
  await hop;
  await turn();
  const view = host.querySelector('[view="main"]');
  check('a render-time redirect lands on the target', view.textContent === 'TO', view.textContent);
  check('and the URL agrees with the view', window.location.pathname === '/hop-to', window.location.pathname);
}

// ── navigate() accepts what a routed link accepts ─────────────────────────────────────────────
/**
 * **`navigate()` and `<a route href>` have to resolve a path the same way.**
 *
 * `methods.ts` puts a clicked `href` through `new URL(href, location.href)` and takes `.pathname`, so
 * a click has always been fully normalized. `navigate()` only did that for paths that *looked*
 * absolute — `//host` or a scheme — so every other shape a URL can take reached the matcher raw and
 * silently matched nothing. Measured from `/shop/items`, seven of eight inputs dead-ended where the
 * equivalent link worked, and the README's own example for the feature —
 * `navigate(params.get('next'))` honoring a `?next=` redirect — is a direct route to it.
 *
 * Each case is asserted against the **route reached**, not the resulting URL, because a path that
 * normalizes to the wrong thing still produces a plausible-looking URL.
 */
{
  const hits = [];
  const { router } = app([
    { path: '/shop/items', component: () => (hits.push('items'), 'items') },
    { path: '/shop/edit', component: () => (hits.push('edit'), 'edit') },
    { path: '/a/b', component: () => (hits.push('a/b'), 'a/b') },
  ]);
  void router;

  const from = async (input) => {
    await navigate('/shop/items');
    hits.length = 0;
    await navigate(input);
    return hits[hits.length - 1];
  };

  for (const [input, expected] of [
    ['edit', 'edit'],
    ['./edit', 'edit'],
    ['../a/b', 'a/b'],
    ['/a/./b', 'a/b'],
    ['/a/c/../b', 'a/b'],
    ['?q=1', 'items'],
  ]) {
    const reached = await from(input);
    check(`navigate(${JSON.stringify(input)}) resolves like a link`, reached === expected, `reached ${reached}`);
  }

  /** The origin guard has to survive the widening — it is the reason this code path exists. */
  const refused = await navigate('//elsewhere.test/a/b');
  check('a cross-origin path is still refused', refused === false, String(refused));

  /** A same-origin absolute URL still normalizes to its path, as the README shows. */
  const same = await from(`${window.location.origin}/a/b`);
  check('a same-origin absolute URL still resolves', same === 'a/b', String(same));
}

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
