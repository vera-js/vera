import type { AddRoutes, RouteEvent, RouteEventHandler, RouteOptions, RouterMethods, RouterOptions } from './types.js';
import { diagnostic, misuse } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { INIT_ROUTER } from './options.js';
import { on, off } from './events.js';
import { elements, elementsData, pageWindow, routerSettings } from './state.js';
import { enterWindow, navigate, stripBase } from './services.js';
import { addRoutes, deleteRouter, removeRoute } from './methods.js';

/**
 * Inits a router instance and connects it to the lifecycle of an element
 *
 * @param element Element router is being connected to
 * @param routerOptions Initialization options for the router
 * @return Methods used to interacte with the router
 */
export const initRouter = (
  element: HTMLElement,
  routerOptions: RouterOptions
): RouterMethods => {
  const { view, focusView = true, handleInitial = true } = routerOptions;
  /**
   * Thrown rather than warned: without a view there is no outlet, so every navigation would return
   * false and the router would look inert with nothing to explain it.
   */
  /** Production: the bare code (the byte rule — see events.ts). */
  if (!element || !view) throw new Error(__DEV__ ? misuse('initRouter', 'router-no-view', __DEV__ && PROSE['router-no-view']()) : 'initRouter: router-no-view');

  /**
   * **An option this router does not have is a mistake, and silence about it is the bug.**
   *
   * `routes` is the one that matters: `createRouter({ routes })` is how Vue Router is initialized
   * and it is the first thing anyone tries here. Ignored quietly, the router comes up with no routes
   * at all, every navigation matches nothing, and the page renders an empty outlet with no
   * diagnostic anywhere — the failure looks like a broken router rather than a misplaced option.
   * A TypeScript caller is told by the compiler; the buildless caller this framework treats as
   * first-class is told by nobody.
   *
   * `__DEV__`-only, so a production bundle carries neither the list nor the text.
   */
  if (__DEV__) {
    const known = Object.keys(INIT_ROUTER.keys);
    for (const option of Object.keys(routerOptions))
      if (!known.includes(option))
        console.warn(diagnostic('router', 'initRouter', 'router-init-option', __DEV__ && PROSE['router-init-option'](option, ...(option === 'routes' ? [] : [known.join(', ')]))));
  }

  const elementWeakRef = new WeakRef(element);
  if (!elementsData.has(element)) {
    elementsData.set(element, { view, focusView, weakRef: elementWeakRef });
    elements.add(elementWeakRef);
  }
  /** Here and not at import, so importing the router stays side-effect-free (and Node-safe). */
  enterWindow();

  /**
   * Only options the caller actually passed touch the shared settings. Destructuring defaults
   * wrote `pushHash: true` on every init, so the last router silently clobbered the others'.
   */
  if (routerOptions.pushHash !== undefined) routerSettings.pushHash = routerOptions.pushHash;
  if (routerOptions.hashChangeFunction !== undefined)
    routerSettings.hashChangeFunction = routerOptions.hashChangeFunction;
  if (routerOptions.scrollBehavior !== undefined) routerSettings.scrollBehavior = routerOptions.scrollBehavior;

  if (handleInitial)
    /**
     * **The promise is returned, not dropped.** `navigate` is async, and a frame callback that
     * discards its result gives nobody anything to wait for — which is why a server-rendered routed
     * component shipped an empty outlet: the render finished while this navigation was still
     * resolving. `@verajs/ssr`'s asynchronous render awaits what a frame callback returns, so
     * handing it back is what puts the first view in the first response.
     *
     * The frame is one of the routers' own window: the one that opened it may be hidden, and a hidden window has no frames.
     */
    (pageWindow() === window ? globalThis : pageWindow()).requestAnimationFrame(() => {
      /** Connected by now, where it may not have been at the call above. */
      enterWindow();
      /**
       * `navigate` routes every connected router and dedupes on `currentPath`, so with several
       * routers the first rAF handles the whole page and the rest return immediately. No history
       * entry is written for `'init'` — the landing entry already exists.
       *
       * **`search` is part of the URL the page was opened with.** Leaving it out meant a route
       * landed on directly — a deep link, a refresh, a URL someone shared — saw an empty `query` on
       * its snapshot, while *clicking a link* to the very same URL saw the real one, because link
       * handling passes `pathname + search + hash`. `?page=2`, `?q=…` and every filter in a
       * bookmarked URL were invisible on exactly the load that had them.
       */
      return navigate(stripBase(pageWindow().location.pathname) + pageWindow().location.search + pageWindow().location.hash, 'init');
    });

  return {
    /**
     * The generic lives on the returned method, not on `addRoutes` itself — that internal one also
     * recurses for `children` with a parent pattern, and typed params are a public-surface concern.
     */
    addRoutes: ((routes: RouteOptions[]) => addRoutes(element, routes)) as AddRoutes,
    removeRoute: (name: string) => removeRoute(element, name),
    /**
     * Where this router is now, with the params and query already parsed. Reading
     * `location.pathname` gives you the string back but not the match, and the snapshot was
     * otherwise reachable only from inside a route callback.
     */
    get currentRoute() {
      return elementsData.get(element)?.currentRoute;
    },
    deleteRouter: () => deleteRouter(element),
    on: (event: RouteEvent, handler: RouteEventHandler) => on(element, event, handler),
    off: (event: RouteEvent, handler: RouteEventHandler) => off(element, event, handler),
  };
};
