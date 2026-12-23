import type { Found, Module } from './checks.js';
import { joined, readImportMap, resolveIn, type ImportMap } from './import-map.js';
import { veraIn, type Bundle } from './known.js';
import { NO_RENDERER, couldWire, drawsAt, takes, wireOrder, type Loaded } from './order.js';

/** A page as the import-map check reads it. */
export type Page = {
  file: string;
  /** Each import map's text, and where it starts. */
  maps: { text: string; at: number }[];
  /** `<base href>`, as written. */
  base: string | undefined;
  /** Its module scripts in order: the address one loads, as written, or the module written in the page itself. */
  scripts: (string | Module)[];
  /** The custom tags written in it, outside a `<template>`. */
  tags: Set<string>;
  /** It holds what does not run in the page's order (an `async` module, a JSX block), or a shadow root the server drew. */
  unordered: boolean;
  /** It also holds what this did not follow: a script that is no module and may load one, or a module that could not be read. */
  open: boolean;
};
export type Site = {
  /** The folder a site's `/` is, as a path from the one checked, with its slash: `''` or `'public/'`. */
  root: string;
  /** The module at a path from the folder checked; undefined when there is none, or it could not be read. */
  module: (file: string) => Module | undefined;
  bundles: Map<string, Bundle>;
  notRead: (file: string, at: number, why: string) => void;
};

/** An address no page can hold, so a match is always a file of the folder. */
const ORIGIN = 'http://vera-check.invalid';
/** A server fills it in, so its text here is not what the browser gets. */
const TEMPLATED = /\{\{|\{%|<[%?]|\$\{/;

type Named = Bundle & { label: string; stale?: string };
/** A bundle of ours by its file name, wherever it is served from. `stale`: the address names a version this does not know. */
const bundleAt = (address: URL, bundles: Map<string, Bundle>): Named | undefined => {
  const file = address.pathname.slice(address.pathname.lastIndexOf('/') + 1);
  const bundle = bundles.get(file);
  if (!bundle) return undefined;
  const { package: name, version } = bundle;
  const asked = address.href.replace(/%5E/gi, '^').split(`${name}@`)[1]?.split('/')[0]?.replace(/^[~^]/, '');
  const isKnown = asked === undefined || asked === 'latest' || `${version}.`.startsWith(`${asked}.`);
  return { ...bundle, label: file, ...(isKnown ? {} : { stale: `${name}@${asked}, and this check knows ${version}` }) };
};

/** Where a page is on its site, and what its relative addresses are read against. */
const baseOf = ({ file, base }: Page, { root }: Site): URL => {
  const own = new URL((file.startsWith(root) ? file.slice(root.length) : file).split('/').map(encodeURIComponent).join('/'), `${ORIGIN}/`);
  return (base === undefined ? null : URL.parse(base, own)) ?? own;
};

/** The copies of core a map can load: each address is a module of its own, whatever version it holds. */
const coresIn = ({ imports, scopes }: ImportMap, bundles: Map<string, Bundle>): string[] => {
  const cores = new Set<string>();
  for (const names of [imports, ...scopes.map(([, each]) => each)])
    for (const address of names.values())
      if (address && (/\/@verajs\/core(?:@[^/]*)?(?:\/|$)/.test(address.pathname) ? !address.href.endsWith('/') : bundleAt(address, bundles)?.package === '@verajs/core')) cores.add(address.href.replace(`${ORIGIN}/`, '/'));
  return [...cores];
};

/**
 * Every name one page's modules import that its map gives no address for, a name each with the module that asked first; what its
 * scripts load, in order; and the modules among it, or undefined where one was not read, so what is missing cannot be said.
 */
const followed = (page: Page, map: ImportMap, site: Site, at: number): { unnamed: Found[]; roots: Loaded[]; modules: Module[] | undefined } => {
  const found = new Map<string, Found>();
  const base = baseOf(page, site);
  const seen = new Map<string, Loaded>();
  const modules: Module[] = [];
  let isWhole = !page.open;
  type Next = { loaded: Loaded; label: string; from: URL; names: { from: string; dynamic: boolean; at: number }[]; jsx: boolean };
  const rest: Next[] = [];
  const ofModule = (module: Module, from: URL): Loaded => {
    const loaded = { module, needs: [] };
    modules.push(module);
    rest.push({ loaded, label: module.file, from, names: module.source.imports, jsx: module.jsx });
    return loaded;
  };

  const load = (address: URL): Loaded => {
    const before = seen.get(address.href);
    if (before) return before;
    const isHere = address.origin === ORIGIN;
    let module: Module | undefined;
    try {
      module = isHere ? site.module(site.root + decodeURIComponent(address.pathname.slice(1))) : undefined;
    } catch {
      /** `100%.js`: a lone percent is no address of a file. */
    }
    const bundle = module ? undefined : bundleAt(address, site.bundles);
    if (bundle?.stale) site.notRead(page.file, at, `it loads ${bundle.stale}`);
    else if (!module && !bundle && isHere) site.notRead(page.file, at, `it loads ${address.pathname}, which was not found here or could not be read`);
    let loaded: Loaded = { needs: [], isUnread: true };
    if (module) loaded = ofModule(module, address);
    else if (bundle && !bundle.stale) {
      loaded = { bundle, needs: [] };
      rest.push({ loaded, label: bundle.label, from: address, names: bundle.needs.map((from) => ({ from, dynamic: false, at: 0 })), jsx: false });
    }
    if (loaded.isUnread || (bundle && !NO_RENDERER.test(bundle.package))) isWhole = false;
    seen.set(address.href, loaded);
    return loaded;
  };

  const roots: Loaded[] = page.scripts.flatMap((script) => {
    if (typeof script !== 'string') return ofModule(script, base);
    const address = URL.parse(script, base);
    return address ? load(address) : [];
  });
  for (let next = rest.shift(); next; next = rest.shift())
    for (const { from: name, dynamic, at: asked } of next.names) {
      const address = resolveIn(map, name, next.from);
      if (address) {
        const loaded = load(address);
        if (dynamic) continue;
        next.loaded.needs.push(loaded);
        if (loaded.by === undefined && !roots.includes(loaded)) Object.assign(loaded, { by: next.loaded, at: asked });
      }
      /** The JSX loader finds these beside the renderer the map names. */
      else if (!(next.jsx && name.startsWith('@verajs/renderer/')) && found.get(name)?.level !== 'error')
        found.set(name, { code: 'check-import-map', level: dynamic ? 'warning' : 'error', file: page.file, at, subject: name, args: [name, next.label] });
    }
  return { unnamed: [...found.values()], roots, modules: isWhole && found.size === 0 && !modules.some(({ source }) => source.open) ? modules : undefined };
};

/**
 * **Core puts nothing on a page until a renderer is wired**, and says so only in development. Here nothing the page loads could
 * wire one: none imports `wire`, or each that does gives it other modules alone, and none imports anything of a renderer's or of a
 * tier with its own.
 */
const noRenderer = (page: Page, modules: Module[]): Found[] => {
  if (modules.some(({ source }) => couldWire(source) || source.imports.some(({ from }) => /^@verajs\/(?:renderer|lite|static|jsx)(?:\/|$)/.test(from)))) return [];
  const missing = modules.some(({ source }) => takes(source, 'wire')) ? 'gives `wire` a renderer' : 'imports `wire`';
  for (const { file, source } of modules) {
    const at = drawsAt(source);
    if (at !== undefined) return [{ code: 'check-no-renderer', level: 'warning', file, at, subject: 'wire', args: [page.file, missing] }];
  }
  return [];
};

/** **A page's import map, read as the browser reads it, against every module the page loads.** Only a map that names a package of ours. */
export const importMaps = (pages: Page[], site: Site): Found[] =>
  pages.flatMap((page) => {
    if (!page.maps.some(({ text }) => veraIn(text, site.bundles).length > 0)) return [];
    const templated = page.maps.find(({ text }) => TEMPLATED.test(text));
    if (templated) {
      site.notRead(page.file, templated.at, 'a server fills in its import map');
      return [];
    }
    const base = baseOf(page, site);
    const maps: ImportMap[] = [];
    const ignored: Found[] = [];
    for (const { text, at } of page.maps)
      try {
        maps.push(readImportMap(text, base));
      } catch (error) {
        ignored.push({ code: 'check-import-map-ignored', level: 'error', file: page.file, at, subject: 'importmap', args: [(error as Error).message] });
      }
    /** With a map ignored, every name in it would be reported again as missing. */
    if (ignored.length > 0) return ignored;
    const map = joined(maps);
    const { at } = page.maps[0]!;
    const cores = coresIn(map, site.bundles);
    const two: Found[] = cores.length > 1 ? [{ code: 'check-two-cores', level: 'warning', file: page.file, at, subject: '@verajs/core', args: ['in this import map', cores.join(', ')] }] : [];
    const { unnamed, roots, modules } = followed(page, map, site, at);
    /** A name with no address ends the page's scripts, so their order says nothing until it is mended; nor does it where no renderer is wired. */
    const undrawn = modules ? noRenderer(page, modules) : [];
    return [...two, ...unnamed, ...undrawn, ...(unnamed.length > 0 || undrawn.length > 0 || page.open || page.unordered ? [] : wireOrder(page.file, roots, page.tags))];
  });
