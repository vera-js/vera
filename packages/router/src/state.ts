import type { ElementsData, Route, RouteEventHandler, RouteParams, RouterSettings } from './types.js';

import { getMatch } from './utils.js';

/**
 * State
 */
/** Most-specific first — the order `getRoute` walks, so registration order does not decide a match. */
export const routers = new WeakMap<HTMLElement, Route[]>();
/**
 *  Set with WeakRefs is an iterable fake WeakSet
 */
export const elements = new Set<WeakRef<HTMLElement>>();
export const elementsData = new WeakMap<HTMLElement, ElementsData>();
export const handlers = new WeakMap<HTMLElement | Document, Map<string, Set<RouteEventHandler>>>();
/**
 * `params` is the page-wide view of the committed navigation's parameters — every router that
 * matched merged its own in, which is coherent because they all describe ONE url. It stages in
 * `pendingParams` while routers run and commits in the same breath as `currentPath`, because the
 * two must never describe different navigations — and because routing precedes the path commit, a
 * clear AT the commit wiped every merge that had just happened, which read as "the fill never
 * works" while every piece looked right alone. A canceled navigation discards its staging and the
 * committed pair is untouched, exactly as `currentPath` behaves. `resolve()` fills missing tokens
 * from here; `currentRoute()` hands it to components.
 */
export const state: {
  currentPath: string;
  params: RouteParams;
  pendingParams: RouteParams;
  window: (Window & typeof globalThis) | undefined;
  /** The router element `window` was read from, so a navigation can ask it alone (`navigate`). */
  settledBy: HTMLElement | undefined;
} = {
  currentPath: '',
  params: {},
  pendingParams: {},
  window: undefined,
  settledBy: undefined,
};

/**
 * **The window the page's routers live in**, read by every line that asks for a location, a history or a document. It is the
 * window of the router `followWindow` settled on, so a router in an iframe or a popped-out window reads and writes that
 * window's URL and not the one this module was loaded in; with no router connected, and on a server, it is the global one.
 */
export const pageWindow = (): Window & typeof globalThis => state.window ?? window;

/**
 * `name` → the route's complete pattern. Page-wide rather than per-router, because a name is a
 * handle on a URL and every router on the page shares one URL.
 */
export const names = new Map<string, string>();

export const routerSettings: RouterSettings = {
  match: getMatch,
  pushHash: true,
};

/**
 * `map.get(key)`, creating the entry when it is missing.
 *
 * This replaced `get` from `@verajs/shared-utils`, whose chaining shape (`get(map).get(k, d).value`)
 * also carries Array support, an `instanceof` helper and a throwing fallback — none of which the
 * router reaches, and all of which its standalone bundle inlined.
 */
export const getOrCreate = <K, V>(map: { get(k: K): V | undefined; set(k: K, v: V): unknown }, key: K, make: () => V): V => {
  let value = map.get(key);
  if (value === undefined) map.set(key, (value = make()));
  return value;
};
