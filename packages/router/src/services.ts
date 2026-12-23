import type { ElementsData, MatchFunction, ParamData, Route, RouteParams, RouterModuleOptions, RouteTarget, RouteTrigger } from './types.js';
/** Type-only: erased at build, so this package still imports nothing at runtime. */
import type { Inserts } from '@verajs/inserts';

import { elements, elementsData, names, pageWindow, routers, routerSettings, state } from './state.js';
import { emitEvent, focusView, pageOf, removeHashFragment } from './utils.js';
import { warnStringVerdict } from './events.js';
import { diagnostic, hasWarned, misuse, stripTrailingSlash, warnOnce, warnUnknownOptions } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { ROUTER } from './options.js';
import type { Renderer } from '@verajs/shared-types';

/**
 * How this package finds a renderer, and the reason it now imports nothing.
 *
 * Reading a shared registry meant carrying `@verajs/inserts`, and a production bundle inlines it —
 * so a CDN page had one registry here and another in core, an app registered into whichever one it
 * happened to import, and the mismatch was silent. `connectInserts` was the repair, and repairing
 * it afterwards was the wrong shape: it was load-bearing on a CDN page and ceremonial everywhere
 * else, so the failure it guarded only ever appeared in production.
 *
 * Nothing is imported now. Either the app hands this package the registry — `wire([renderer,
 * router])` — or it hands `setRouterRenderer` a renderer directly, which is what lets the router
 * run with no core at all. The hazard is gone by construction rather than reconciled.
 */
let registry: Inserts | null = null;
let direct: Renderer[] = [];


/**
 * The outlets this router has rendered into, so a stale level can be emptied without touching an
 * element a component owns and happens to have marked `[view]`.
 */
const painted = new WeakSet<HTMLElement>();
const renderers = () => (registry ? ((registry.get('render') as Renderer[] | undefined) ?? direct) : direct);

/** Navigations wrap their DOM update in a view transition when the app opts in — see `router`. */
let animateNavigations = false;

/**
 * A **connector**, and since 0.3 a DUAL: `wire([router])` hands it the registry bare, and
 * `wire([router({ animate: true })])` configures it first — the optional-options shape the module
 * grammar prescribes. The discriminator is THE REGISTRY ITSELF (a Map, so `.get` is a function;
 * an options object has no callable members) — this is the core-registry flavor of the dual
 * pattern, where the directives packs test their sigiled seams instead: copy the pattern, never
 * the check.
 *
 * Named for the thing rather than the act, because `wire` is already the verb — it sits in a list
 * beside `renderer`, `collections` and `autoloader(…)`, and which of them is a descriptor and
 * which is a connector is not something an app should have to know.
 *
 * **Typed as its two calls**: with one signature the configured form may return nothing, which `wire`'s list refuses.
 */
export const router = ((given: Inserts | RouterModuleOptions): void | ((registry: Inserts) => void) => {
  if (typeof (given as Inserts)?.get === 'function') {
    registry = given as Inserts;
    return;
  }
  const options = (given ?? {}) as RouterModuleOptions;
  if (__DEV__) warnUnknownOptions('router', 'router()', options, ROUTER);
  /** Applied immediately, not in the returned connector: the no-core path (`setRouterRenderer`)
   *  never wires the connector and must still be able to opt in. */
  if (options.animate === true) animateNavigations = true;
  /** The one config door (docs teach this form); `setBasePath` remains as the no-core path's
   *  imperative sibling, exactly as `setRouterRenderer` pairs with wiring. */
  if (typeof options.base === 'string') setBasePath(options.base);
  return (given_: Inserts) => {
    registry = given_;
  };
}) as { (registry: Inserts): void; (options: RouterModuleOptions): (registry: Inserts) => void };

/**
 * THE NAVIGATION GUARDS — whether a routed render animates, as a named-guard fold (the flip
 * door's shape, and the same first two rows by design: the conventions' establishment law and
 * the opt-in). Local rather than shared because this package imports nothing at runtime —
 * copy the pattern, never the coupling.
 */
type NavGuard = readonly [name: string, refuses: (trigger: RouteTrigger) => string | null];
type StartViewTransition = (cb: () => Promise<void>) =>
  { updateCallbackDone: Promise<void>; finished: Promise<void>; skipTransition?: () => void };
const navStart = (): StartViewTransition | undefined =>
  (pageWindow().document as Document & { startViewTransition?: StartViewTransition }).startViewTransition;
const NAV_GUARDS: readonly NavGuard[] = [
  ['opted-in', () => animateNavigations ? null : 'animate is not on'],
  ['not-establishment', (trigger) =>
    trigger === 'init' ? 'the landing render settles the page — it answers no one' : null],
  ['platform', () => navStart() ? null : 'no startViewTransition'],
  ['motion-ok', () =>
    pageWindow().matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
      ? 'prefers-reduced-motion: reduce' : null],
];
const navRefusal = (trigger: RouteTrigger): string | null => {
  for (const [name, refuses] of NAV_GUARDS) {
    const reason = refuses(trigger);
    if (reason !== null) return `${name}: ${reason}`;
  }
  return null;
};

/** The no-core path: hand the router its renderer and it needs no registry at all. */
export const setRouterRenderer = (renderer: Renderer) => {
  /**
   * **Silent and total.** The router renders every view through this, so a non-function means every
   * route resolves, every guard runs, the URL changes — and the outlet stays empty. Nothing throws,
   * because the value is only ever spread into the render chain and called from there.
   *
   * The cause is almost always an import that resolved to `undefined`. `@verajs/renderer`'s draw is
   * `renderInto` as of 0.2.0, and an app still importing `render` from it passes exactly this.
   *
   * `__DEV__`-only: production carries neither the check nor the text.
   */
  if (__DEV__ && typeof renderer !== 'function')
    throw new Error(misuse('setRouterRenderer', 'router-renderer-not-function', __DEV__ && PROSE['router-renderer-not-function'](String(renderer))));
  direct = [renderer];
};

/**
 * Aliases
 */
export const ariaCurrent = 'aria-current';
export const page = 'page';

/**
 * Allows user to set a match function other than the default (intended to connect to path-to-regexp)
 *
 * @param matchFunction Match function to use when analyzing routes
 */
export const setMatchFunction = (matchFunction: <P extends ParamData>(routePattern: string) => MatchFunction<P>) => {
  /** Throws at the next `addRoutes` otherwise — *"routerSettings.match is not a function"*, which
   *  names an internal and not the call that broke it. `__DEV__`-only. */
  if (__DEV__ && typeof matchFunction !== 'function')
    throw new Error(misuse('setMatchFunction', 'router-match-not-function', __DEV__ && PROSE['router-match-not-function'](String(matchFunction))));
  routerSettings.match = matchFunction;
};

/**
 * **Mounting the app somewhere other than the origin's root.**
 *
 * A site served at `/app/` has routes written `/users`, not `/app/users` — the base is a deployment
 * fact, not part of the route table. So the router works entirely in ROUTE SPACE and the base is
 * added or stripped only where a path crosses to or from the browser. That boundary is small and
 * known: four reads (initial route, `popstate`, `resolve`, link clicks), one write (`updateHistory`)
 * and one comparison (`updateActiveLink`, which matches an `href` carrying the base against a path
 * that does not). Keeping every other line base-unaware is what stops this from leaking everywhere.
 *
 * The default comes from `<base href>`, read through `document.baseURI` — the platform's own answer
 * to "what do relative URLs resolve against", already written by every deployment tool that serves
 * an app from a subdirectory, and already what the BROWSER uses. Deriving it costs no API at all for
 * the common case.
 *
 * `setBasePath` exists because `<base>` is not free: it rebases every relative URL on the page,
 * assets and form actions included. An app that wants its routes scoped without that side effect
 * has no way to express it otherwise, so it gets an explicit override that wins over the document.
 */
let explicitBase: string | null = null;

/**
 * Set the path prefix the app is mounted under — `setBasePath('/app')`. Overrides `<base href>`.
 * `null` returns to deriving it from the document.
 */
export const setBasePath = (path: string | null) => {
  if (__DEV__ && path !== null && typeof path !== 'string')
    throw new Error(misuse('setBasePath', 'router-base-not-string', __DEV__ && PROSE['router-base-not-string'](String(path))));
  explicitBase = path === null ? null : normalizeBase(path);
};

/**
 * A base is stored with a leading slash and no trailing one, so `/app` + `/users` concatenates and
 * `path === base` means the app's own root. The empty string is the root mount and makes both
 * helpers below no-ops, which is the case almost every app is in.
 */
const normalizeBase = (path: string): string => {
  const trimmed = path.replace(/\/+$/, '');
  if (trimmed === '') return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
};

/**
 * **The `<base>` ELEMENT, not `document.baseURI`.** They are the same thing only when a `<base>`
 * exists; with none, `baseURI` is the document's own URL, whose pathname is the CURRENT ROUTE. Read
 * as a mount point that is catastrophic and quietly so — deriving it that way, a navigation from
 * `/start` to `/fast` wrote `/start/fast` to the address bar, and every route still matched, because
 * route space was correct the whole time and only the URL was wrong. The suite caught it; reasoning
 * about it had not.
 *
 * (`document.baseURI` remains exactly right where the browser's own resolution is being reproduced —
 * see the link-click handler in `methods.ts`. This is a different question with a similar name.)
 *
 * Read per navigation rather than cached, because `<base>` can be rewritten at runtime and a stale
 * mount point is the same class of bug. One `querySelector` per navigation, which is user-paced.
 */
export const currentBase = (view?: Window): string => {
  if (explicitBase !== null) return explicitBase;
  /**
   * **No document, no base** — and, more to the point, no thrown `ReferenceError`. `resolve()` was
   * pure string work before it started consulting this, and the router is documented as safe to
   * IMPORT under Node with routing browser-only; reaching for `document` from a function an SSR
   * pass might reasonably call to build an `href` would quietly narrow that. An explicit
   * `setBasePath` still applies, since it needs nothing from the DOM.
   *
   * `base[href]`, not `base` — `<base target="_blank">` is valid and carries no URL, and the
   * platform ignores it when computing `baseURI`, so matching a bare `<base>` would read the
   * document's own URL as a mount point. That is the same mistake that made the first version of
   * this wrong, arriving by a different door.
   *
   * With the element confirmed, `document.baseURI` IS its resolved value — the browser has already
   * done the work, including for a relative `href="app/"` — so nothing is re-resolved here and no
   * `window` is touched.
   */
  if (typeof document === 'undefined') return '';
  /**
   * **The tempting one-liner here is wrong, so it is written down.** Every no-base shape — no
   * element, `target` only, `href=""` — happens to satisfy `document.baseURI === document.URL`,
   * which reads like the whole rule in one comparison. Its false negative is the most common URL an
   * app has: landing exactly on `<base href="/app/">`'s own `/app/`, where the two are equal and a
   * REAL base would be read as none — every URL written from then on missing its mount. The gate
   * has to be the element and its value, with `baseURI` used only for the resolved answer.
   *
   * Placement is deliberately not checked: engines honor the first `base[href]` in tree order
   * wherever it sits, `<body>` included — measured in all three, `tests/browser/
   * base-element-matrix.test.js` — so `querySelector` and `baseURI` cannot disagree about WHICH
   * element governs.
   */
  const page = (view ?? pageWindow()).document;
  const element = page.querySelector('base[href]');
  /**
   * A base has to actually NAME somewhere. `<base target="_blank">` carries no URL and
   * `<base href="">` carries an empty one, and the platform resolves against the document itself in
   * both cases — so either one, taken as a mount point, yields the CURRENT ROUTE and the address bar
   * grows a segment per navigation. That is one bug with three doors; it arrived first through no
   * element at all, then through a bare `<base>`, and the matrix found the third before it shipped.
   */
  if (element === null || element.getAttribute('href') === '') return '';
  const url = new URL(page.baseURI);
  /**
   * A cross-origin base — `<base href="https://cdn.example/x/">`, which pages do use to point asset
   * URLs elsewhere — resolves to a pathname on ANOTHER origin. Stripping `/x` from this origin's
   * paths would be nonsense, and the router cannot route somewhere it is not served from.
   */
  return url.origin === new URL(page.URL).origin ? normalizeBase(url.pathname) : '';
};

/**
 * Browser path → route path. A path outside the base is returned UNCHANGED rather than mangled:
 * it is not ours, no route should match it, and quietly rewriting it would invent a match.
 */
/**
 * `base` is a parameter with the obvious default so that a LOOP can pay for it once. The active-link
 * walk strips per link, and reading the base means a `querySelector` and two `URL` constructions —
 * fine per navigation, absurd forty times per navigation. Every other caller omits it.
 */
export const stripBase = (path: string, base = currentBase()): string => {
  if (base === '' || !path.startsWith(base)) return path;
  const rest = path.slice(base.length);
  if (rest === '') return '/';
  return rest.startsWith('/') || rest.startsWith('?') || rest.startsWith('#') ? rest : path;
};

/** The mount point, for the diagnostic in `methods.ts`. Empty means the origin root. */
/** Route path → browser path, for the one place the router writes to history. */
export const addBase = (path: string, base = currentBase()): string => {
  return base === '' ? path : `${base}${path === '/' ? '' : path}`;
};

/**
 * **Where the page is, readable from anywhere** — `{ path, params }`, with `params` merged across
 * every router that matched (they all describe one URL; on a nested page the inner router's params
 * arrive last). This is the primitive that puts every navigation gesture within reach of plain
 * string work: a child is `currentRoute().path + '/edit'`, "same place, new tab param" is a spread,
 * and a deeply nested component reads `:id` without anyone threading it down. `resolve()` uses the
 * same state to fill missing params, so the common gestures never need this directly.
 *
 * A copy, deliberately — handing out live state would let any caller corrupt every later fill. And
 * no DOM is touched, so a server pass may call it (it answers `{ path: '', params: {} }` before
 * anything commits, which is also the honest answer).
 */
export const currentRoute = (): { path: string; query: URLSearchParams; hash: string; params: RouteParams } => {
  /**
   * Decomposed, because `state.currentPath` is the INTERNAL encoding — pathname, search and hash
   * in one string — and handing that out as "path" made the documented child recipe,
   * `currentRoute().path + '/edit'`, build `/users/5?tab=x#top/edit` the moment a query was
   * present. Every probe that shaped the first version fed it clean pathnames, so the leak looked
   * like a design. The fields match the per-element snapshot's types (`query` a `URLSearchParams`,
   * `hash` with its `#`), so the two views of "where am I" never teach different habits.
   */
  const raw = state.currentPath;
  const [withoutHash, hashIndex] = removeHashFragment(raw);
  const queryIndex = withoutHash.indexOf('?');
  return {
    path: queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex),
    query: new URLSearchParams(queryIndex === -1 ? '' : withoutHash.slice(queryIndex)),
    hash: hashIndex > 0 ? raw.slice(hashIndex) : '',
    params: { ...state.params },
  };
};

/**
 * The history stack, by the names the other routers use. `go(-1)` and `back()` are the same call;
 * both are here because a component that already imports `navigate` should not have to reach for
 * `window.history` to undo it.
 */
export const go = (delta: number) => {
  followWindow();
  pageWindow().history.go(delta);
};
export const back = () => go(-1);
export const forward = () => go(1);

/**
 * `resolve`, given the base: `navigate({ name })` has already read it once for the whole navigation (see there), and
 * reading it again here was one more walk of the document on a page with no `<base>`.
 */
const resolveIn = (name: string, params: RouteParams = {}, base: string): string => {
  const pattern = names.get(name);
  if (pattern === undefined) {
    if (__DEV__) console.warn(diagnostic('router', 'resolve()', 'router-unknown-name', __DEV__ && PROSE['router-unknown-name'](name)));
    return '';
  }
  return addBase(pattern.replace(/\/?[:*]([^/:|?]+)\??/g, (token, key: string) => {
    /**
     * **A missing param fills from the CURRENT route, so "the same place, different view" is one
     * call.** `navigate({ name: 'user-settings' })` from `/users/5/profile` should not force a
     * component to know or thread the `5` — the page already knows it. Explicit params always win,
     * and `key in params` rather than `??` so that an EXPLICIT `undefined` still means "omit this
     * optional segment" instead of silently refilling it. With no committed navigation (a server
     * pass, a fresh page) the fill finds nothing and behavior is exactly what it always was.
     */
    const value = key in params ? params[key] : state.params[key];
    /** An absent optional param takes its segment with it; an absent required one is left visible. */
    if (value === undefined) return token.endsWith('?') ? '' : token;
    return `/${(Array.isArray(value) ? value : [value]).map(encodeURIComponent).join('/')}`;
  }), base);
};

/**
 * Builds the path for a named route.
 *
 * ```js
 * navigate(resolve('user', { id: 5 }));      //  /users/5
 * link.href = resolve('user', { id: 5 });
 * ```
 *
 * A name is a handle on a URL, so renaming `/users/:id` to `/people/:id` leaves every caller alone
 * — which is the whole reason both Vue Router and React Router have this. Values are encoded, so a
 * param round-trips through the decoding that happens on the way back in. An optional param left
 * out drops its whole segment, slash included; a wildcard takes an array of segments.
 *
 * @param name The route's `name`
 * @param params Values for the pattern's `:params` and `*wildcards`
 * @return The path, or `''` if no route carries that name
 */
/**
 * **Returns a URL you can put in an `href`, not a route path.**
 *
 * Under a base those are two different strings for one destination, and this returning the route
 * path made it a trap: `href=${resolve('user', { id })}` produced `/users/5` on an app mounted at
 * `/app`, which the router re-bases when the link is CLICKED and which is simply a wrong URL
 * everywhere the router is not involved — a new tab, a copied link, a crawler, a page with JS off.
 * The failure is invisible in the one case anybody tests.
 *
 * Returning the mounted path costs no new API because `navigate` already accepts either spelling:
 * every string it is given is resolved and stripped, so `navigate(resolve(…))` works unchanged and
 * `navigate({ name, params })` — which calls straight through here — still routes. With no base the
 * two are the same string, so this changes nothing for an app at the origin root.
 */
export const resolve = (name: string, params: RouteParams = {}) => resolveIn(name, params, currentBase());

/**
 * Writes a history entry **only for user navigation**. `popstate` means the browser already moved
 * through existing entries — pushing there duplicated the current entry and destroyed the forward
 * stack (Forward died, Back needed two presses). `init` means the entry for the landing URL
 * already exists. Both were confirmed in jsdom before this guard existed. `replace` swaps the
 * current entry — redirects should not leave the abandoned path in history.
 */
const updateHistory = (path: string, trigger: RouteTrigger, base: string, x: number, y: number) => {
  if (trigger === 'navigate') {
    /**
     * Stamp the scroll position onto the entry being **left**, so traversing back to it can
     * restore where the user was. The browser's own restoration can't do this — it fires before
     * the routed content exists — which is why `scrollRestoration` is set to `'manual'`.
     *
     * Each entry the router pushes is BORN stamped at the top, as the state `0` (which `popstate` reads as `[0, 0]`),
     * so leaving one the user never scrolled needs no second call. Back reads `[0, 0]` there exactly as it did when
     * every leave was stamped; any other entry (the landing one, a fragment's, one scrolled) is stamped as before. One
     * history call per navigation from the top instead of two, against engines that cap them (WebKit 100 per 10 s):
     * a third less time per navigation there in Chromium. The scroll is tested first and the born state is a
     * primitive because a scrolled leave must cost what it did: reading `history.state` (a deserialize) and pushing an
     * object (a serialize) on every navigation cost ~3% in Chromium and WebKit when every leave was scrolled.
     *
     * `x` and `y` are where the entry was left, read by `navigate` before the new route rendered (see there).
     */
    if (x !== 0 || y !== 0 || pageWindow().history.state !== 0)
      pageWindow().history.replaceState({ scroll: [x, y] }, '', pageWindow().location.href);
    pageWindow().history.pushState(0, '', addBase(path, base));
  } else if (trigger === 'replace') pageWindow().history.replaceState(null, '', addBase(path, base));
};

/**
 * **Development only: did the browser keep the write?** (2026-11-27). Browsers cap history writes (Chromium 159 and
 * Firefox 159 200 per 10 s, dropped silently; WebKit 27.2 100, refused with a `SecurityError`), so past the cap the view
 * routes while the URL stays behind, and Back, a reload or a shared link lands on a page already left. Holding the URL
 * in step costs every navigation in production (+2 to +4% in the races), so production does not check; this reads back
 * what the platform KEPT, not how many calls the router made, because another writer (the query directive) counts
 * against the same cap. Called in place of `updateHistory` and `applyHash` behind `__DEV__`, so a production bundle
 * carries none of it. Said once per page.
 */
const throttled = (error?: unknown): void => {
  if (error !== undefined && (error as { name?: unknown } | null)?.name !== 'SecurityError') return;
  warnOnce('router', 'navigate()', 'router-history-throttled', __DEV__ && (() => PROSE['router-history-throttled'](state.currentPath, pageWindow().location.href)));
};
/**
 * The written URL as the browser's parser keeps it, resolved against the document's base as `pushState` resolves it.
 * `navigate` already rewrites every target through `new URL` before it gets here, so comparing the raw string would
 * read the same today; the parse stays so this check does not depend on that rewrite staying where it is.
 */
const keptHistory = (path: string, trigger: RouteTrigger, base: string, x: number, y: number): void => {
  const written = new URL(addBase(path, base), pageWindow().document.baseURI).href;
  try {
    updateHistory(path, trigger, base, x, y);
  } catch (error) {
    throttled(error);
    throw error;
  }
  if ((trigger === 'navigate' || trigger === 'replace') && pageWindow().location.href !== written) throttled();
};
const keptHash = (hash: string, trigger: RouteTrigger): void => {
  try {
    applyHash(hash, trigger);
  } catch (error) {
    throttled(error);
    throw error;
  }
  /** Compared as the browser's parser keeps it: an empty fragment reads back as '', a non-ASCII one percent-encoded. */
  if (routerSettings.pushHash && trigger !== 'init' && pageWindow().location.hash !== new URL(hash, pageWindow().location.href).hash) throttled();
};

/** Scroll position carried by the entry a `popstate` traversal landed on, applied after routing. */
let pendingScroll: [number, number] | undefined;

/**
 * A navigation is superseded the moment a newer one starts.
 *
 * Every `await` in a route change — a guard, an `action`, a `component` that fetches — is a point
 * where the user can click something else. Without this, the slower earlier navigation finishes
 * last and overwrites the newer one's rendered view, history entry and `currentPath`: click a slow
 * route, change your mind, and the app lands on the route you abandoned. Each pass takes a ticket
 * and stops at the next checkpoint once a newer one exists, so nothing it does is committed.
 */
let navigationId = 0;

/**
 * The ticket of the navigation that last COMMITTED (`state.currentPath` flipped to it). What it
 * distinguishes: a navigation that is FINISHING — committed, now applying its hash and scroll,
 * whose own synchronous `popstate` re-entry must not cancel it — from one still in flight, which
 * a same-path arrival must supersede. The early return below is the only reader.
 */
let committedId = 0;

/**
 * Applies the fragment of a full path+hash navigation, after the path's own history write.
 *
 * For user navigation under `pushHash`, `location.replace('#…')` is the trick: a same-document
 * fragment replace **swaps** the current entry rather than adding one — so the whole navigation
 * costs a single entry — while still delivering native anchor behavior (scroll and `:target`).
 * The `hashchange` event it fires is what invokes `hashChangeFunction`, via the window listener.
 *
 * On `init` the fragment is already in the URL but the browser's own anchor scroll fired before
 * the routed content existed — so scroll explicitly now that it does, and call the function
 * directly (no event will fire).
 */
const applyHash = (hash: string, trigger: RouteTrigger) => {
  if (routerSettings.pushHash) {
    if (trigger !== 'init' && pageWindow().location.hash !== hash) {
      /**
       * **Absolute, not `'#…'`** (2026-11-27): a relative URL resolves against the document's base, so under a `<base>`
       * on another path the replace left the page (to `/other/#…`; under the common `<base href="/">`, to `/#…`), and on
       * another origin it failed or was dropped (Chromium 159, Firefox 159, WebKit 27.2). The page's own URL up to its
       * fragment, plus this one, is the same-document fragment replace it was meant to be: one entry, `hashchange` once,
       * `:target` set, on every engine with or without a base. Built by string because `hash` is already the parser's
       * (`navigate` takes it from `new URL`) and `location.href`'s first `#` starts its fragment: a `new URL` here cost a
       * fragment navigation ~2%.
       */
      const href = pageWindow().location.href;
      const at = href.indexOf('#');
      pageWindow().location.replace((at === -1 ? href : href.slice(0, at)) + hash);
      return;
    }
    /**
     * Back or Forward to a fragment entry returns to where the entry was left, as every engine does across documents
     * (Chromium 159, Firefox 159, WebKit 27.2, 2026-11-27), not to its anchor. Only an entry stamped on the way out
     * (`{ scroll }`) knows where that was; one still in its birth state `0`, or null (the engine's own fragment entry,
     * or Chromium's and Firefox's after the `location.replace` above), was never left by a navigation, so its anchor is
     * the best answer. `history.state` is read only on this traversal-to-a-fragment branch, never on a navigation.
     */
    const left = trigger === 'popstate' && pageWindow().history.state !== 0 ? pendingScroll : undefined;
    if (left) pageWindow().scrollTo?.(left[0], left[1]);
    else pageWindow().document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }
  routerSettings.hashChangeFunction?.(hash);
};

/**
 * Attached lazily, by the first `initRouter` in a window, rather than at import time. Import-time listeners made
 * `import '@verajs/router'` throw in Node (`window` is not defined) — un-importable under SSR —
 * and were an unshakeable module-scope side effect.
 */
const listened = new WeakSet<Window>();
/**
 * The window a router's element is in, or undefined: it is not connected, or its window is a blank one (`window.open('')`, a
 * `srcdoc` iframe) or a `blob:` one, which has no URL to move, so its router keeps the page's.
 */
const windowOf = (element: HTMLElement | undefined): Window | undefined => {
  const view = element?.isConnected ? element.ownerDocument.defaultView : null;
  return view && (view === globalThis.window || !/^(about|blob):/.test(view.location.protocol)) ? view : undefined;
};
/** Development only: says once that routers are in two windows. It settles nothing, so both builds follow the same one. */
const sayTwoWindows = (): void => {
  for (const elementWeakRef of elements) {
    const view = windowOf(elementWeakRef.deref());
    if (view && view !== state.window) warnOnce('router', 'initRouter', 'router-two-windows', __DEV__ && (() => PROSE['router-two-windows']()));
  }
};
/**
 * **The routers' window, settled**: the one their first connected element is in now, asked at each `initRouter`, `deleteRouter`
 * and `go`, and at a navigation once the element it settled on has left, so an element moved into another window takes the
 * router with it. With none connected it is the global one again, so a removed iframe or a closed window is let go. There is
 * one URL, so one window at a time: a window left behind keeps its listeners and they do nothing, and in the new one nothing
 * has been routed yet.
 *
 * Its Back is heard from here, where the window changes, and not asked about at each navigation: the answer is the same until
 * then, and a navigation to the page it is on was 700 instructions dearer for settling its window (`listened` is a hash lookup).
 *
 * **The element is held strongly, one at most**, as its window is: a removed one goes at the next call of this, and
 * `deleteRouter` lets it go at once. A `WeakRef` read at every navigation was half of what settling the window cost.
 */
export const followWindow = (): void => {
  const was = state.window;
  let found: Window | undefined;
  state.settledBy = undefined;
  for (const elementWeakRef of elements) {
    const element = elementWeakRef.deref();
    found = windowOf(element);
    if (!found) continue;
    state.settledBy = element;
    break;
  }
  state.window = found as (Window & typeof globalThis) | undefined;
  if (__DEV__) sayTwoWindows();
  if (found === was) return;
  if (found) attachWindowListeners(found);
  if ((found ?? globalThis.window) === (was ?? globalThis.window)) return;
  state.currentPath = '';
  state.params = {};
  /** A navigation still waiting on a route belongs to the window left behind: it would commit its URL to this one. */
  navigationId++;
};
/** The window settled for a new router, and its Back heard even while no router is connected yet. */
export const enterWindow = (): void => {
  followWindow();
  attachWindowListeners(pageWindow());
};
const attachWindowListeners = (view: Window) => {
  if (listened.has(view)) return;
  listened.add(view);

  view.addEventListener('popstate', (e) => {
    if (view !== pageWindow()) return;
    /** `0` is an entry born at the top and never scrolled (see updateHistory). */
    pendingScroll = e.state === 0 ? [0, 0] : (e.state as { scroll?: [number, number] } | null)?.scroll;
    /**
     * The fragment has to travel with the path here, for two reasons that look unrelated and are
     * the same one.
     *
     * A fragment navigation fires `popstate` **as well as** `hashchange` — verified in Chromium,
     * Firefox and WebKit, and jsdom agrees. Routing to `location.pathname` alone therefore looked
     * like a move away from `/docs#install` to `/docs`, and every anchor click cost a second, full
     * route change: the component ran twice, guards re-ran under a `'popstate'` trigger, and since
     * `popstate` focuses every routed view, clicking an in-page link stole focus. Passing the
     * whole URL makes `navigate` recognize it as where the page already is, and it returns at once.
     *
     * The same line is what makes traversing back to `/docs#install` restore the fragment rather
     * than dropping it.
     */
    /** `search` included for the same reason `init` includes it — a traversal restores a whole URL. */
    navigate(stripBase(pageWindow().location.pathname) + pageWindow().location.search + pageWindow().location.hash, 'popstate');
  });

  view.addEventListener('hashchange', () => {
    if (view !== pageWindow()) return;
    hashChange(pageWindow().location.hash);
  });

  /** The router restores scroll itself, after content renders — see `updateHistory`. */
  if ('scrollRestoration' in view.history) view.history.scrollRestoration = 'manual';
};

/**
 * Routes the whole page to a path: every connected router follows, since they share one URL.
 *
 * This is the single entry for all triggers — link clicks, `popstate`, initial load, and
 * programmatic navigation. Owning the loop here is what makes multi-router pages coherent: the
 * old shape had each router guard on `state.currentPath` individually, so whether siblings routed
 * depended on async timing, and a link click updated the URL while routing only its own router.
 * Routers run **sequentially** so event order is deterministic.
 *
 * Focus moves in the router that initiated the navigation (`origin`), or in every routed view on
 * `popstate` — back/forward is a route change too, and focus should follow it.
 *
 * @param path Destination path (may include a hash fragment)
 * @param trigger What caused the navigation
 * @param origin The router element that initiated it, when one did (link clicks)
 * @return true if the page routed (or the change was hash-only)
 */

export const navigate = async (
  target: RouteTarget,
  trigger: RouteTrigger = 'navigate',
  origin?: HTMLElement,
  redirectDepth = 0
): Promise<boolean> => {
  /**
   * `navigate(routes[i])` with a bad index, or a name that resolved to nothing, reached `target.name`
   * on `undefined` and failed with `Cannot read properties of undefined (reading 'name')` — inside an
   * async function, so it surfaced as an unhandled rejection with no mention of `navigate` at all.
   * The two shapes it does accept are worth naming, since the object form is the less obvious one.
   */
  if (__DEV__ && (target === null || (typeof target !== 'string' && typeof target !== 'object')))
    throw new TypeError(misuse('navigate', 'router-navigate-target', __DEV__ && PROSE['router-navigate-target'](String(target))));
  /**
   * The mount point, read once per navigation and passed to every use: a named target's `resolve`, the target's
   * strip, the active links and the history write. Each read is a `querySelector('base[href]')`, and on a page with
   * no `<base>` that walks the whole document: per read, 14 µs at 5,000 nodes and 146 µs at 50,000 in Chromium 159,
   * 18 and 208 µs in WebKit 27.2 (Firefox 159 answers in under 0.1 µs at any size), and a navigation made three to
   * five (a link click and a named target each added one). One navigation, one base: a
   * `<base>` a guard or a component rewrites applies from the next navigation, where the strip and the write could
   * otherwise disagree within one.
   */
  /**
   * **Still in the settled window: nothing to ask.** Written here and not in a function: with the call, and the window read
   * once more for each use below, a navigation to the page it is on cost 6.9% more instructions than before the router
   * followed windows, and as it stands none.
   */
  const settledBy = state.settledBy;
  if (!settledBy?.isConnected || settledBy.ownerDocument.defaultView !== state.window) followWindow();
  else if (__DEV__) sayTwoWindows();
  const view = pageWindow();
  const base = currentBase(view);
  /** `navigate({ name, params })` is the same call through `resolve` — Vue Router's shape. */
  let path = typeof target === 'string' ? target : resolveIn(target.name, target.params, base);
  /**
   * **An unknown name must not claim success.** `resolve` answers `''` for a name it does not know
   * (a real pattern is always at least `/`), and an empty string then resolves to the CURRENT page —
   * which met the same-path early return and came back `true`. So a typo'd name reported a
   * successful navigation to the very code the README tells people to trust: "await navigate() and
   * handle the failure". `resolve` has already said which name is unknown in development; this is
   * the behavioral half, and it holds in production too.
   */
  if (typeof target !== 'string' && path === '') return false;

  /**
   * **A path that names an origin is checked against this one**, exactly as a routed link is.
   *
   * Clicking `<a route href="//evil.test/x">` has always been left to the browser, because
   * `methods.ts` compares origins before hijacking it. The programmatic call had no such check, and
   * `navigate(params.get('next'))` is the ordinary way an app honors a `?next=` redirect — so a
   * protocol-relative path went straight to `pushState`, which the browser refuses with a
   * `SecurityError` that nothing caught. An open-redirect payload therefore took the page down
   * rather than being declined.
   *
   * **Every string is resolved, not only the ones that look absolute.** This condition used to be
   * `path.startsWith('//') || /^scheme:/`, which meant `navigate()` and a routed link disagreed about
   * every other shape a URL can take. `methods.ts` resolves a clicked `href` through this same
   * `new URL(…)` and takes `.pathname`, so a click was always fully normalized while the programmatic
   * call was not. Measured from a page at `/shop/items`:
   *
   * | input | as a link | via `navigate()`, before |
   * | --- | --- | --- |
   * | `edit`, `./edit` | `/shop/edit` | nothing |
   * | `../a/b` | `/a/b` | nothing |
   * | `/a/./b`, `/a/c/../b` | `/a/b` | nothing |
   * | `#top`, `?q=1` | the current route | nothing |
   *
   * Seven of eight silently dead-ended, and the README's own motivating example —
   * `navigate(params.get('next'))` for a `?next=` redirect — is a direct route to it.
   *
   * The cost is named rather than hidden: `navigate('login')` used to dead-end and warn, which
   * surfaced a typo, and now resolves against the current page like any relative URL. A loud failure
   * becomes a quiet redirection. That is the same trade `<a route href="login">` has always made, and
   * relative resolution against the current document is the oldest rule on the web — a developer
   * writing `navigate('login')` means the relative URL.
   */
  if (typeof path === 'string') {
    /**
     * **A base the URL parser rejects leaves the path alone.**
     *
     * `new URL('/never', 'about:blank')` throws `Invalid URL` — an opaque base has no origin to
     * resolve against, and the same is true of a `srcdoc` iframe or a freshly-`window.open`ed blank
     * window. Before this function resolved every string, an absolute path skipped the parser
     * entirely and worked there; widening it turned that into a synchronous throw inside an `async`
     * function, which surfaces as an unhandled rejection naming neither `navigate` nor the URL.
     *
     * Found by the gate rather than by reasoning — `tests/module-api.test.mjs` runs under a jsdom
     * whose document is `about:blank`, and it failed in both builds the moment the condition widened.
     *
     * Falling back to the raw path restores exactly the old behavior for the only case that can
     * reach it: there is no base, so there is nothing to normalize against, and an absolute path is
     * already the form the matcher wants.
     */
    let resolved;
    try {
      resolved = new URL(path, view.document.baseURI);
    } catch {
      resolved = null;
    }
    /**
     * **The fallback accepts any string, and the origin check is below it.**
     *
     * An opaque base makes the parser throw for every *relative* form — `/a`, `../x` and
     * `//evil.test/x` alike — while an absolute URL parses fine and is checked normally. So the one
     * shape that names another origin without being absolute is the one shape that skips the check.
     *
     * The justification written for the fallback is that "an absolute path is already the form the
     * matcher wants", which is true of `/a` and not true of `//evil.test/x`: that is a *host*, and
     * without a base there is nothing to resolve it against and no origin to compare. Passing it on
     * lands it in `pushState`, which refuses it with the same uncaught `SecurityError` this whole
     * block exists to prevent — so the open-redirect payload still takes the page down, in exactly
     * the context the fallback carved out.
     *
     * `about:blank` and `about:srcdoc` are real: a sandboxed iframe, an embedded widget, a
     * freshly-`window.open`ed window.
     */
    if (!resolved && path.startsWith('//')) {
      if (__DEV__)
        console.warn(
          diagnostic('router', 'navigate()', 'router-cross-origin',
            __DEV__ && PROSE['router-cross-origin'](path, `it names an origin, and this document's base (${pageWindow().location.href}) cannot resolve one`))
        );
      return false;
    }
    if (resolved && resolved.origin !== view.location.origin) {
      if (__DEV__)
        console.warn(
          diagnostic('router', 'navigate()', 'router-cross-origin',
            __DEV__ && PROSE['router-cross-origin'](path, `it resolves to ${resolved.origin}, and this router only moves within ${pageWindow().location.origin}`))
        );
      return false;
    }
    if (resolved) path = stripBase(resolved.pathname, base) + resolved.search + resolved.hash;
    /**
     * **A relative word that swallowed a param gets named, because it is the one URL rule that
     * reads as a router bug.** `navigate('edit')` from `/users/5` resolves to `/users/edit` — a
     * SIBLING, replacing the last segment, exactly as `<a href="edit">` would — but when that
     * segment was a `:param`, the author almost always meant the child `/users/5/edit`. The
     * semantics stay the platform's (one resolution rule for links and calls alike); this warning
     * exists so the surprise costs one console read instead of a debugging session, and it names
     * both correct spellings. Development only, once per input.
     */
    /** Once per distinct relative input (development only, bounded by what the app's code passes; no cap, 2026-10-09:
     *  decided, not overlooked). `hasWarned` first: the comparison below is skipped for an input already said. */
    if (__DEV__ && typeof target === 'string' && !/^[/?#]/.test(target) && !hasWarned('router-relative-param', target)) {
      const prior = state.currentPath.split(/[?#]/)[0];
      const cut = prior.lastIndexOf('/') + 1;
      const last = prior.slice(cut);
      const bare = path.split(/[?#]/)[0];
      if (
        last !== '' &&
        bare !== prior &&
        bare.startsWith(prior.slice(0, cut)) &&
        !bare.slice(cut).includes('/') &&
        Object.values(state.params).some((value) => value === last)
      ) {
        warnOnce('router', 'navigate()', 'router-relative-param', __DEV__ && (() => PROSE['router-relative-param'](target, prior, bare, last)), target);
      }
    }
  }
  /**
   * "Already there" has two cases, and they used to be one. With nothing in flight, arriving at
   * the committed path is a no-op — and the synchronous `popstate` re-entry that `applyHash`
   * fires DEPENDS on that no-op staying silent, or the navigation still applying its scroll and
   * focus would cancel itself (its ticket is already committed, so it passes the test below).
   * But with a DIFFERENT navigation in flight, "already there" is a decision: the user clicked
   * back to the page they are on while a slower route was still loading, and returning quietly
   * left that navigation un-superseded — it landed later, view and URL, on a page the user had
   * chosen to leave. Same defect the ticket system exists for, entered through its own early
   * return. Bumping the ticket supersedes the in-flight pass at its next checkpoint; nothing
   * here is committed, so there is nothing else to undo.
   */
  if (path === state.currentPath) {
    if (navigationId !== committedId) navigationId++;
    return true;
  }
  const id = ++navigationId;
  /** A fresh staging area per navigation — routers merge params in as they commit, and the pair
   *  `currentPath`/`params` flips to it only at the commit below, so a canceled navigation
   *  leaves the committed pair exactly as it was. */
  state.pendingParams = {};

  const hashIndex = path.indexOf('#');
  const page = pageOf(path);

  /**
   * The query rides along in the URL but never reaches pattern matching — `/users?page=2` must
   * match the `/users` route (it previously matched nothing, silently dead-ending the link).
   * The parsed query is handed to routes on the snapshot. **Only the path loses a trailing slash**
   * (2026-11-27): it is stripped after the fragment and the query are split off, since a slash at the
   * end of either is the author's. Stripping the whole URL first took `/p#!/x/`'s fragment slash, and
   * left `/p/#top/` and `/p/?q=a/` with their path slash, so they matched no route at all.
   */
  const queryIndex = page.indexOf('?');
  const matchPath = queryIndex === -1 ? page : page.slice(0, queryIndex);
  const query = new URLSearchParams(queryIndex === -1 ? '' : page.slice(queryIndex));
  const hash = hashIndex > 0 ? path.substring(hashIndex) : hashIndex === 0 ? path : '';

  /** If the path is the same but the hash is the source of the change */
  if ((hashIndex > -1 && page === pageOf(state.currentPath)) || hashIndex === 0) {
    hashChange(hash);
    /** The native hash assignment (under `pushHash`) already created the entry — record only. */
    state.currentPath = path;
    /**
     * The route did not change, so nothing re-renders and no guard runs — the browser has already
     * moved the fragment and there is nothing left to cancel. What every router still owes its
     * components is an up-to-date snapshot and a way to hear about it, so each one's `currentRoute`
     * takes the new fragment and `after-route` fires with the `'hashchange'` trigger.
     */
    for (const elementWeakRef of elements) {
      const element = elementWeakRef.deref();
      const elementData = element && elementsData.get(element);
      const previousRoute = elementData?.currentRoute;
      if (!previousRoute) continue;
      elementData.currentRoute = { ...previousRoute, hash, trigger: 'hashchange' };
      emitEvent(element, 'after-route', elementData.currentRoute, previousRoute);
    }
    return true;
  }

  /**
   * One matching pass, whose results the routing pass below reuses. Matching twice meant every
   * route's `RegExp` ran twice per navigation, and a `path` **function** was called — and its
   * pattern recompiled — twice as well.
   *
   * Redirects resolve here, **before** any router renders or history is written — they are
   * URL-level, so the first matching route that declares one wins for the page, and the abandoned
   * path never costs an entry. A redirected `navigate` stays a push (the target is the real
   * destination); `popstate`/`init` become `replace`, rewriting the traversed or landing entry.
   */
  const matches: [HTMLElement, NonNullable<ReturnType<typeof getRoute>>][] = [];
  for (const elementWeakRef of elements) {
    const element = elementWeakRef.deref();
    if (!element?.isConnected) {
      elements.delete(elementWeakRef);
      continue;
    }
    const match = getRoute(element, matchPath);
    const redirect = match?.route.redirect;
    if (redirect) {
      if (redirectDepth >= 10) {
        if (__DEV__) console.error(diagnostic('router', `"${path}"`, 'router-redirect-loop', __DEV__ && PROSE['router-redirect-loop'](path)));
        /** Production: the bare code (the byte rule — see events.ts). */
        else console.error(`[vera] router-redirect-loop: ${path}`);
        return false;
      }
      const target =
        typeof redirect === 'function'
          ? redirect(match.params ?? {}, { path: matchPath, params: match.params, query, trigger })
          : redirect;
      return navigate(target, trigger === 'navigate' ? 'navigate' : 'replace', origin, redirectDepth + 1);
    }
    if (match) matches.push([element, match]);
  }

  /**
   * GUARDS FIRST — for every router, before `load` fetches anything and before the transition
   * wraps anything: a refused route's chunk never executes for the refused visitor, and the
   * guards themselves run while the old view is live rather than frozen. A refusal drops the
   * element here; an all-refused navigation is a deliberate cancellation with nothing to report.
   */
  const prepared: [HTMLElement, NonNullable<Awaited<ReturnType<typeof guardPass>>>][] = [];
  for (const [element, match] of matches) {
    const pass = await guardPass(element, matchPath, trigger, query, hash, id, match);
    if (id !== navigationId) return false;
    if (pass) prepared.push([element, pass]);
  }

  /**
   * PRE-RESOLUTION, for SURVIVORS ONLY: every admitted level's `load` settles before the guard
   * fold below can wrap anything in a transition. See the option's doc in types.ts; the failure
   * modes prevented are a lazy chunk awaited inside the transition callback (a frozen page for
   * the whole fetch) and a guarded chunk executing for a visitor the guard just refused.
   */
  await Promise.all(prepared.map(async ([, pass]) => {
    for (const link of pass.chain) {
      if (link.load) await link.load(pass.params);
    }
  }));
  if (id !== navigationId) return false;

  /**
   * Where the page is being left, read before the new route renders: read after, a shorter route has already clamped
   * it to its own end, and Back came back short (a page scrolled to 5028 left for a short one was stamped 4458 in
   * Chromium 159). Before the swap the layout is clean, so the read forces none. Read here, after the guards and every
   * `load`, so a scroll made while a route loads is kept; one made while an async `component` or `action` is pending
   * is not (reading at the first paint would need a store on every navigation to cover that wait).
   */
  const leftX = pageWindow().scrollX;
  const leftY = pageWindow().scrollY;
  let routed = false;
  const routeAll = async (): Promise<void> => {
    for (const [element, pass] of prepared) {
      const shouldFocusView = element === origin || trigger === 'popstate';
      if (await routeChange(element, matchPath, shouldFocusView, id, pass, base)) routed = true;
      if (id !== navigationId) return;
    }
  };
  /**
   * The routed renders, through the platform's view transition when the guards cede — the SPA
   * half of the page-transition story (the MPA half is pure CSS and never touches this package).
   * `updateCallbackDone` is awaited, not `finished`: history and scroll below need the DOM
   * committed, never the animation over. A navigation landing mid-transition starts its own and
   * the platform skips the old one; `finished` is caught because a skipped transition rejects it
   * and an animation's end has no one to answer to.
   */
  if (navRefusal(trigger) === null) {
    const transition = navStart()!.call(pageWindow().document, routeAll);
    transition.finished.catch(() => {});
    /** NOT caught: a guard or component that throws must reject `navigate` exactly as it does
     *  on the instant path — the transition changes the theater, never the contract. */
    await transition.updateCallbackDone;
  } else {
    await routeAll();
  }
  if (id !== navigationId) return false;
  /**
   * **Nothing matched, and the click is already canceled.** `addLinkListener` calls
   * `preventDefault` before it gets here, so a `route` link pointing at a path no pattern covers
   * swallows the click whole: no navigation, no URL change, no error — the same symptom as a
   * broken listener, and the one thing the page cannot tell you is that it is the *path* that is
   * wrong. The router already refuses to hijack a cross-origin link for exactly this reason;
   * this is the same dead end one step further in.
   *
   * Only when **no router matched at all**. A guard that returns `false` also lands here, and that
   * is a deliberate cancellation with nothing to report.
   *
   * `__DEV__`-only, so a production bundle carries neither the check nor the text.
   */
  if (__DEV__ && matches.length === 0)
    console.warn(diagnostic('router', 'navigate()', 'router-no-match', __DEV__ && PROSE['router-no-match'](matchPath)));
  if (!routed) return false;

  /**
   * Recorded **before** the URL is touched, because touching it re-enters here.
   *
   * `applyHash`'s `location.replace('#…')` fires `popstate` synchronously, and the listener routes
   * to wherever the URL now points. With this assignment left until the end, that re-entry saw the
   * *old* `currentPath`, decided the page had moved, and ran the whole route a second time under a
   * `'popstate'` trigger — which also focuses every routed view, so an anchor click stole focus.
   * Setting it first makes the re-entry recognize where it already is and return at once.
   */
  state.currentPath = path;
  /** The staged params commit in the same breath — the synchronous `popstate` re-entry described
   *  above must see the new path WITH its params, never one navigation's path and another's ids. */
  state.params = state.pendingParams;
  /** This ticket is now the committed one, which is what lets the re-entry's same-path early
   *  return stay a no-op instead of canceling the scroll and focus work still to come. */
  committedId = id;

  /**
   * History first (the page, `pageOf`: its path's trailing slash stripped, its query as written), fragment second:
   * `applyHash` needs the routed content in the DOM to scroll to, and its `location.replace` swaps the entry just
   * written, so the whole navigation costs exactly one entry. Under `pushHash: false` the fragment never reaches the
   * URL — it is handed to `hashChangeFunction` alone.
   */
  if (__DEV__) keptHistory(page, trigger, base, leftX, leftY);
  else updateHistory(page, trigger, base, leftX, leftY);
  if (hashIndex > 0) {
    if (__DEV__) keptHash(hash, trigger);
    else applyHash(hash, trigger);
  } else {
    /**
     * Back/forward restores the position stamped on the entry; a fresh navigation lands at the
     * top, like a page load. `scrollBehavior` replaces both — for a list that should keep its
     * offset, a view that scrolls its own container rather than the window, or smooth scrolling.
     */
    const saved = trigger === 'popstate' ? pendingScroll : undefined;
    pendingScroll = undefined;
    const behavior = routerSettings.scrollBehavior;
    if (behavior) behavior({ path: matchPath, query, trigger }, saved);
    else pageWindow().scrollTo?.(saved?.[0] ?? 0, saved?.[1] ?? 0);
  }

  return true;
};

const getRoute = (element: HTMLElement, path: string) => {
  const routes = routers.get(element);
  if (!routes) return;

  for (const route of routes) {
    const matchFunction = route.matchFunction;
    const match = (typeof route.path === 'function' ? routerSettings.match(route.path()) : matchFunction)?.(path);

    if (match) {
      return { route, ...match };
    }
  }
  return;
};

/**
 * Routes a single router element to a path (no hash fragment, no history writes — `navigate`
 * owns both). Returns false when this router has no matching route or an event handler canceled;
 * true once the route has been applied. `after-route` is emitted for cleanup but cannot cancel —
 * the navigation has already happened.
 *
 * A **nested** route renders its ancestors too, outermost first, each into a view found inside the
 * one above it. That is what `children` means now: `/settings/profile` renders the `/settings`
 * component into the router's outlet, and the `/settings/profile` component into an outlet the
 * settings template itself rendered. Guards, `beforeEnter` and `action` run down the same chain, so
 * a parent can refuse before a child does any work.
 */
/**
 * THE GUARD PASS — every way a navigation can be REFUSED, run for all routers BEFORE anything
 * is fetched, wrapped, or painted (the load-before-guards hole: a guarded route's chunk used to
 * execute for visitors the guard would bounce, because `load` warmed pre-wrap while the guards
 * lived inside the wrapped render). Returns the prepared bundle the render pass consumes, or
 * null for a refusal/staleness — and `routeChange` below runs NO guards of its own any more.
 */
const guardPass = async (
  element: HTMLElement,
  path: string,
  trigger: RouteTrigger,
  query: URLSearchParams | undefined,
  hash: string,
  id: number,
  result: NonNullable<ReturnType<typeof getRoute>>
): Promise<null | {
  chain: Route[];
  params: RouteParams;
  route: Route;
  currentRoute: NonNullable<ElementsData['currentRoute']>;
  previousRoute: ElementsData['currentRoute'];
}> => {
  const elementData = elementsData.get(element);
  if (!elementData) return null;
  const { params = {}, route } = result;
  const chain: Route[] = [];
  for (let ancestor: Route | undefined = route; ancestor; ancestor = ancestor.parent) chain.unshift(ancestor);
  const previousRoute = elementData.currentRoute;
  const currentRoute = { path, params, query, trigger, meta: route.meta, hash };

  if ((await emitEvent(element, 'before-leave', currentRoute, previousRoute)) === false) return null;
  if (id !== navigationId) return null;
  if ((await emitEvent(element, 'before-route', currentRoute, previousRoute)) === false) return null;
  if (id !== navigationId) return null;
  for (const link of chain) {
    /** A guard belonging to this route alone, and the outer ones get to refuse first. */
    const verdict = await link.beforeEnter?.(params, currentRoute, previousRoute);
    /**
     * **Only `false` cancels**, which is the documented contract and is easy to write past. A guard
     * returning a *path* is the Vue Router habit — `beforeEnter: () => '/login'` redirects there —
     * and here it is truthy, so the route it was guarding renders anyway. Silently, and in an auth
     * guard that is the whole point of the guard defeated.
     *
     * This router redirects with the `redirect` route option instead, so the mistake has a fix worth
     * naming. Warned rather than obeyed: making a returned string redirect would be a second way to
     * do the same thing, and the two would disagree the moment `redirect` was also set.
     *
     * **The two fixes are not interchangeable, and this message used to offer them as if they were.**
     * Measured, from `/a`:
     *
     * | how | after `await navigate('/guarded')` |
     * | --- | --- |
     * | `redirect: '/b'` on the route | already at `/b` |
     * | guard calls `navigate('/b')`, returns `false` | still at `/a` — lands on `/b` a task later |
     *
     * `redirect` is handled inside this navigation, so the promise `navigate()` returns covers it. A
     * guard calling `navigate()` starts a **separate** navigation that this promise knows nothing
     * about; awaiting it tells you only that the guarded route was canceled. That distinction is
     * load-bearing because the README makes awaiting the supported way to handle an outcome —
     * "`navigate()` rejects, so a caller that awaits it can handle the failure itself".
     */
    if (__DEV__ && typeof verdict === 'string') warnStringVerdict('`beforeEnter`', link.path ?? currentRoute?.path, verdict, true);
    if (verdict === false) return null;
    if (id !== navigationId) return null;
  }

  return { chain, params, route, currentRoute, previousRoute };
};

const routeChange = async (
  element: HTMLElement,
  path: string,
  shouldFocusView: boolean,
  id: number,
  prepared: NonNullable<Awaited<ReturnType<typeof guardPass>>>,
  base: string
) => {
  /** No data means `deleteRouter` ran between the match and here; there is nothing to route. */
  const elementData = elementsData.get(element);
  if (!elementData) return false;

  const { chain, params, route, currentRoute, previousRoute } = prepared;


  /**
   * Each level renders into a view looked up **inside the level above it**, so a nested outlet may
   * carry the same `view` name as the one it sits in without the outer query claiming it first.
   */
  let searchRoot: HTMLElement | ShadowRoot = element.shadowRoot ?? element;
  let view!: HTMLElement;

  for (const link of chain) {
    /**
     * Optional route specific view.
     *
     * **A nested level does not inherit an element**, only a name. `elementData.view` is the
     * router's root outlet, and `initRouter(el, { view })` accepts an element for it — but an
     * element is a single node, so inheriting it made *every* level render into the same one and a
     * child silently overwrote its parent. `children` — the feature the whole nesting design exists
     * for — quietly behaved like a flat route, with no warning and correct-looking markup.
     *
     * A name inherits fine, because the search below narrows to the level above on each pass, so
     * `[view="main"]` inside the parent's output is a different element from the one that held the
     * parent. Only an element short-circuits that search, and only for a level that did not ask for
     * it by name.
     *
     * **An element is told by its node type, not by `instanceof HTMLElement`** (CODE-PRINCIPLES #2): an outlet from
     * another window (an iframe, a popped-out window) is an instance of THAT window's class, so the global one read it
     * as a name, and every level painted over the one above. A name, a function and `undefined` have no node type.
     */
    const rawView = link.view ?? (link.parent && (elementData.view as Node | undefined)?.nodeType === 1 ? undefined : elementData.view);

    /** If the view is a function, get the result. By `typeof`: a function from another window is not `instanceof` this one's `Function`. */
    const processedView = typeof rawView === 'function' ? rawView(params, currentRoute, previousRoute) : rawView;

    /**
     * Found by scanning `[view]` and comparing the attribute, rather than by building a selector
     * around the name.
     *
     * A `view` function's result can derive from URL params, so the name is attacker-influenced. It
     * used to be interpolated into `[view="…"]` with only `"` escaped, and escaping a quote is not
     * enough: `a\"` becomes `a\\"`, which CSS reads as a literal backslash and then a string
     * terminator, so the value escapes the selector it was quoted into. In practice a crafted URL
     * threw a `DOMException` out of `navigate` — an unhandled rejection that killed the navigation —
     * and a selector that parsed would have chosen an element the author never marked as an outlet.
     * Comparing strings has no grammar to escape into and costs 3 B.
     */
    /**
     * `undefined` means "the first outlet inside the level above", which is what a nested route
     * with no `view` of its own gets when the router's own outlet is an element it cannot inherit.
     * Matching it against a bare `<div view>` is the shape a parent template naturally writes.
     */
    const wanted = processedView === undefined ? '' : String(processedView);
    /** An element by its node type, for the reason above: from another window, it was searched for as `[view="[object HTMLElement]"]`. */
    let levelView = (processedView as Node | undefined)?.nodeType === 1 ? (processedView as HTMLElement) : (null as unknown as HTMLElement);
    if (!levelView)
      for (const candidate of searchRoot.querySelectorAll('[view]'))
        if (candidate.getAttribute('view') === wanted) {
          levelView = candidate as HTMLElement;
          break;
        }

    if (!levelView) {
      if (__DEV__ && link.parent)
        console.warn(
          diagnostic('router', 'navigate()', 'router-no-outlet',
            __DEV__ && PROSE['router-no-outlet'](String(link.path), ...(processedView === undefined ? [] : [String(processedView)])))
        );
      return false;
    }

    /** Execute action function */
    await link.action?.(params, currentRoute, previousRoute);
    if (id !== navigationId) return false;

    const template = await link.component?.(params, currentRoute, previousRoute);
    /** The last checkpoint before anything is painted: a superseded pass renders nothing. */
    if (id !== navigationId) return false;
    const chain = renderers();
    /**
     * **A router with no renderer is silently inert**, and that is exactly what it looked like:
     * every navigation matched, guards ran, the URL changed, and nothing was ever painted.
     *
     * The cause is one missing word — `wire([renderer])` instead of `wire([renderer, router])`. The
     * `router` connector is what hands this package core's registry; without it the chain is empty
     * and every render is a `forEach` over nothing. Core already warns for the same mistake at its
     * own end (`render() did nothing — no component is being set up`), and this end had no
     * equivalent. Found three separate times while writing probes for this framework, each time
     * costing several minutes to a symptom that says nothing.
     *
     * Once per page rather than per navigation: the answer cannot change without another `wire`.
     *
     * `__DEV__`-only, so a production bundle carries neither the check nor the text.
     */
    if (__DEV__ && chain.length === 0) warnOnce('router', 'navigate()', 'router-no-renderer', __DEV__ && (() => PROSE['router-no-renderer']()));
    chain.forEach((callback) => {
      callback?.(template, levelView);
    });
    painted.add(levelView);

    /** The next level down looks inside what this one just rendered. */
    searchRoot = levelView;
    view = levelView;
  }

  /**
   * **The level below the last one is emptied**, because nothing else will empty it.
   *
   * A parent's template holds its outlet, and template identity means re-rendering the parent
   * *reuses* that element rather than rebuilding it — which is the renderer working correctly. The
   * outlet's contents, though, were put there by this function on a previous navigation, not by the
   * template, so they survive. Navigating from `/settings/profile` back to `/settings` re-rendered
   * the parent and left the profile sitting inside it: the page showed a route that was no longer
   * routed, and only a detour through an unrelated route cleared it, because that tore the whole
   * subtree down.
   *
   * Only outlets this router has actually painted are cleared, so an element a component owns and
   * happens to have marked `[view]` is left alone. Cleared through the render chain rather than by
   * assigning `innerHTML`, so the renderer's own bookkeeping for that container stays consistent.
   */
  if (view) {
    for (const candidate of view.querySelectorAll('[view]'))
      if (painted.has(candidate as HTMLElement)) {
        renderers().forEach((callback) => {
          callback?.('', candidate as HTMLElement);
        });
        painted.delete(candidate as HTMLElement);
      }
  }

  /** Route has changed so we updated currentRoute */
  elementData.currentRoute = currentRoute;
  Object.assign(state.pendingParams, params);

  /** Change title to either the title string or the result of the title function if it's a function */
  const title = route.title;
  if (title)
    element.ownerDocument.title =
      typeof title === 'function' ? (title(params, currentRoute, previousRoute) as string) : title;

  /** Focus the innermost view if option is set */
  if (elementData.focusView && shouldFocusView) focusView(view);

  /** Update active link */
  updateActiveLink(element, path, base);

  /** Allow final cleanup — informational, never cancels (the route already changed) */
  await emitEvent(element, 'after-route', currentRoute, previousRoute);

  return true;
};

/** `base` is the navigation's own mount point (see `navigate`): read once for the walk, not once per link. */
const updateActiveLink = (element: HTMLElement, path: string, base: string) => {
  (element.shadowRoot ?? element).querySelectorAll('[route]').forEach((link) => {
    /**
     * Pathname only (a link may carry its own query or hash), stripped on both sides so
     * `href="/about/"` still matches the normalized path.
     *
     * **A RELATIVE href has to be resolved first**, or it is compared as written and never matches:
     * `href="hello"` against a path of `/hello` is a string comparison of two different things, so
     * a nav built with relative links simply never highlighted. That predates the base feature —
     * it was just invisible while every example wrote absolute hrefs.
     *
     * The resolution goes through `document.baseURI`, the same source the link-click handler uses,
     * so a link is judged active by exactly the URL clicking it would go to. An absolute path skips
     * the `URL` construction, which is what almost every href is — so with the base hoisted above
     * the loop, a forty-link nav bar of absolute hrefs costs zero URL constructions and zero
     * queries per navigation. (This sentence once said "allocation-free" while `stripBase` was
     * quietly re-deriving the base per link, two constructions and a query each — the claim
     * outlived the code it described by a day. Comments state costs; measurements set them.)
     */
    const raw = (link.getAttribute('href') ?? '').split(/[?#]/)[0];
    let resolved = raw;
    if (raw !== '' && !raw.startsWith('/')) {
      const url = new URL(raw, pageWindow().document.baseURI);
      /** Another origin is never the current route, and its pathname could collide with one. */
      resolved = url.origin === pageWindow().location.origin ? url.pathname : '';
    }
    const href = stripBase(stripTrailingSlash(resolved), base);

    const exact = href === path;
    /**
     * An ancestor of the current path — `/users` while at `/users/5`. The segment-boundary test is
     * what keeps `/user` from lighting up for `/users`. `aria-current="page"` stays exact-only per
     * the ARIA spec; style `.active-within` for section nav.
     */
    const within = !exact && !!href && href !== '/' && path.startsWith(href) && path[href.length] === '/';

    /**
     * `toggle(token, force)` writes only when the answer changed, and `removeAttribute` on an
     * absent attribute is a no-op — so a nav bar of 40 links costs the two writes that matter
     * rather than 80. The clear-then-re-add shape this replaced rewrote `class` on every link on
     * every navigation, because `classList.remove` runs its update steps whether or not the token
     * was there.
     */
    const classes = link.classList;
    classes.toggle('active', exact);
    classes.toggle('active-within', within);
    if (exact) link.setAttribute(ariaCurrent, page);
    else link.removeAttribute(ariaCurrent);
    /** A link whose only classes were ours should not be left carrying `class=""`. */
    if (classes.length === 0) link.removeAttribute('class');
  });
};

/**
 * Hash-only navigation. The native assignment is correct here — a fragment change *should* add a
 * history entry — and the `hashchange` event it fires is what calls `hashChangeFunction` (via the
 * window listener re-entering with an equal hash). Calling the function directly as well would
 * double-invoke it, which is exactly what the old shape did.
 */
export const hashChange = (hash: string) => {
  if (routerSettings.pushHash && pageWindow().location.hash !== hash) {
    pageWindow().location.hash = hash;
    return true;
  }
  routerSettings.hashChangeFunction?.(hash);
  return true;
};
