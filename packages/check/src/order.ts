import type { Found, Module } from './checks.js';
import type { Bundle } from './known.js';
import type { Source } from './source.js';

/** What a page loads, one module or bundle each, with the static imports it runs after. `at` and `by`: the first import that reached it. */
export type Loaded = { module?: Module; bundle?: Bundle; needs: Loaded[]; by?: Loaded; at?: number; isUnread?: boolean };

/** Our packages known to wire no renderer and to load nothing by a name of the page's, as the autoloader does. */
export const NO_RENDERER = /^@verajs\/(?:core|inserts|store|router|styles|directives|hooks)$/;
/** Those that wire nothing by being loaded: the renderer waits for `wire` too. */
const WIRES_NOTHING = /^(?:@verajs\/(?:core|inserts|store|router|styles|directives|hooks|renderer|motion)$|@vera-components\/)/;
/** Whether a module takes this name from core, or all of core. */
export const takes = (source: Source, name: string): boolean =>
  source.imports.some(({ from, names }) => /^@verajs\/(?:core|inserts)$/.test(from) && names.some(({ imported }) => imported === name || imported === '*'));
/** `@verajs/directives/remote` is of `@verajs/directives`. */
const packageOf = (from: string): string => from.split('/').slice(0, 2).join('/');
/**
 * Whether a module that takes `wire` could give it a renderer. It could not where it only calls it, each time with an array of names
 * imported from packages of ours that hold none, or of calls of them with options written there (`router({ animate: true })`): no
 * option makes a renderer of one. A name of the app's own may be a renderer the app wrote.
 */
export const couldWire = (source: Source): boolean =>
  takes(source, 'wire') &&
  !(source.imports.every(({ from, names }) => names.every(({ imported, onlyCalled }) => !(imported === '*' || imported === 'wire') || (from === '@verajs/core' && imported === 'wire' && onlyCalled) || !/^@verajs\/(?:core|inserts)$/.test(from))) &&
    source.calls.every(({ from, name, list }) => from !== '@verajs/core' || name !== 'wire' || list?.every((each) => NO_RENDERER.test(packageOf(each.from)))));
/** Where a module sets up a component whose template is core's `html`, which only a renderer puts on the page. */
export const drawsAt = (source: Source): number | undefined =>
  takes(source, 'html') ? source.calls.find(({ from, name }) => from === '@verajs/core' && (name === 'init' || name === 'define'))?.at : undefined;

/** In the order the browser runs them: a module after everything it imports, each once. */
const inOrder = (roots: Loaded[]): Loaded[] => {
  const order = new Set<Loaded>();
  const entered = new Set<Loaded>();
  const visit = (each: Loaded): void => {
    if (entered.has(each)) return;
    entered.add(each);
    each.needs.forEach(visit);
    order.add(each);
  };
  roots.forEach(visit);
  return [...order];
};

/**
 * **A component defined before the first `wire`, whose tag is written in the page**: the browser upgrades that tag at once, no
 * renderer is there, and it is empty until a store it reads is written (Chromium 159, Firefox 159, WebKit 27.2, 2026-12-23). A
 * tag added after `wire` draws at once. A static `import` runs before every line of its module, so one above
 * `wire([renderer])` does this. The walk ends at the first module that could wire, or that was
 * not read: past it nothing is certain. `tags`: those written in the page, outside a `<template>`.
 */
export const wireOrder = (page: string, roots: Loaded[], tags: Set<string>): Found[] => {
  const early: { tag: string; loaded: Loaded }[] = [];
  for (const loaded of inOrder(roots)) {
    const { module, bundle } = loaded;
    if (module && takes(module.source, 'wire'))
      return early.map(({ tag, loaded: own }) => {
        let asked = own;
        /** The import the app wrote: calendar comes with date-picker. */
        while (asked.by && !asked.by.module) asked = asked.by;
        const by = asked.by?.module ?? own.module!;
        return { code: 'check-wire-order', level: 'warning', file: by.file, at: asked.by ? asked.at! : by.source.imports[0]!.at, subject: tag, args: [tag, page] };
      });
    if (loaded.isUnread || (bundle && !WIRES_NOTHING.test(bundle.package))) return [];
    if (module && (module.source.open || module.source.imports.some(({ dynamic }) => dynamic))) return [];
    const defined = module ? (drawsAt(module.source) === undefined ? [] : module.source.tags) : bundle?.draws ? [bundle.draws] : [];
    for (const tag of defined) if (tags.has(tag)) early.push({ tag, loaded });
  }
  return [];
};
