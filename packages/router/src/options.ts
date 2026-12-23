/**
 * **The router's options, call by call — DEVELOPMENT ONLY** (read behind `__DEV__`; production drops it). The unknown-option
 * warnings list these names, and `scripts/sync-schemas.mjs` publishes the tables as `packages/router/schema.json`. Every
 * export is a table.
 */
import type { OptionTable } from '@verajs/shared-types';
import type { RouteOptions, RouterModuleOptions, RouterOptions } from './types.js';

export const INIT_ROUTER = {
  call: 'initRouter',
  argument: 1,
  keys: {
    view: { kind: ['element', 'shadow-root', 'string'], required: true, description: "Where to render: a root, or a [view] outlet's name." },
    focusView: { kind: ['boolean'], default: true, description: 'Move focus into the new view after routing.' },
    handleInitial: { kind: ['boolean'], default: true, description: 'Route the URL the page loaded with.' },
    hashChangeFunction: { kind: ['function'], description: 'Called with each fragment, # included.' },
    pushHash: { kind: ['boolean'], default: true, description: 'Let fragments reach the URL. Page-wide.' },
    scrollBehavior: { kind: ['function'], description: 'Replaces where the page scrolls to. Page-wide.' },
  },
} as const satisfies OptionTable<RouterOptions>;

export const ROUTER = {
  call: 'router',
  argument: 0,
  keys: {
    animate: { kind: ['boolean'], default: false, description: 'Wrap each navigation in a view transition.' },
    base: { kind: ['string'], description: 'The path prefix the app is served under.' },
  },
} as const satisfies OptionTable<RouterModuleOptions>;

export const ADD_ROUTES = {
  call: 'addRoutes',
  on: 'initRouter',
  argument: 0,
  each: true,
  keys: {
    path: { kind: ['string', 'function'], required: true, description: 'The pattern, relative to the parent route.' },
    name: { kind: ['string'], description: 'A stable handle for resolve(name, params).' },
    title: { kind: ['string', 'function'], description: 'The document title.' },
    meta: { kind: ['object'], description: 'Your own data, handed to guards on the snapshot.' },
    beforeEnter: { kind: ['function'], description: 'A guard for this route; false cancels.' },
    alias: { kind: ['string', 'array'], description: 'Other paths that reach this route.' },
    children: { kind: ['array'], of: 'addRoutes', description: 'Nested routes.' },
    component: { kind: ['function'], description: 'Returns what to render.' },
    action: { kind: ['function'], description: 'Runs when the route is entered.' },
    redirect: { kind: ['string', 'function'], description: 'Send this route somewhere else.' },
    view: { kind: ['function', 'string', 'element', 'shadow-root'], description: 'The outlet for this route.' },
    load: { kind: ['function'], description: "Fetch the route's chunk, after its guards, before it renders." },
  },
} as const satisfies OptionTable<RouteOptions>;
