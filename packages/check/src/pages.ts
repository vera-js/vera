import type { Found, Module } from './checks.js';
import { joined, readImportMap, resolveIn, type ImportMap } from './import-map.js';
import { veraIn, type Bundle } from './known.js';

/** A page as the import-map check reads it. */
export type Page = {
  file: string;
  /** Each import map's text, and where it starts. */
  maps: { text: string; at: number }[];
  /** `<base href>`, as written. */
  base: string | undefined;
  /** The addresses its module scripts load, as written. */
  scripts: string[];
  /** The modules written in the page itself. */
  inline: Module[];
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

type Loaded = { label: string; package: string; needs: string[]; stale?: string };
/** A bundle of ours by its file name, wherever it is served from. `stale`: the address names a version this does not know. */
const bundleAt = (address: URL, bundles: Map<string, Bundle>): Loaded | undefined => {
  const file = address.pathname.slice(address.pathname.lastIndexOf('/') + 1);
  const bundle = bundles.get(file);
  if (!bundle) return undefined;
  const { package: name, version, needs } = bundle;
  const asked = address.href.replace(/%5E/gi, '^').split(`${name}@`)[1]?.split('/')[0]?.replace(/^[~^]/, '');
  const isKnown = asked === undefined || asked === 'latest' || `${version}.`.startsWith(`${asked}.`);
  return { label: file, package: name, needs, ...(isKnown ? {} : { stale: `${name}@${asked}, and this check knows ${version}` }) };
};

/** Where a page is on its site, and what its relative addresses are read against. */
const baseOf = ({ file, base }: Page, { root }: Site): URL => {
  const own = new URL(encodeURI(file.startsWith(root) ? file.slice(root.length) : file), `${ORIGIN}/`);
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

/** Every name one page's modules import that its map gives no address: a name each, with the module that asked first. */
const unnamed = (page: Page, map: ImportMap, site: Site, at: number): Found[] => {
  const found = new Map<string, Found>();
  const base = baseOf(page, site);
  const seen = new Set<string>();
  const rest: { label: string; from: URL; names: { from: string; dynamic: boolean }[]; jsx?: boolean }[] =
    page.inline.map((module) => ({ label: page.file, from: base, names: module.source.imports, jsx: module.jsx }));

  const load = (address: URL | null): void => {
    if (!address || seen.has(address.href)) return;
    seen.add(address.href);
    const file = address.origin === ORIGIN ? site.root + decodeURIComponent(address.pathname.slice(1)) : undefined;
    const module = file === undefined ? undefined : site.module(file);
    if (module) return void rest.push({ label: module.file, from: address, names: module.source.imports, jsx: module.jsx });
    const bundle = bundleAt(address, site.bundles);
    if (bundle?.stale) site.notRead(page.file, at, `it loads ${bundle.stale}`);
    else if (bundle) rest.push({ label: bundle.label, from: address, names: bundle.needs.map((from) => ({ from, dynamic: false })) });
  };

  for (const script of page.scripts) load(URL.parse(script, base));
  for (let next = rest.shift(); next; next = rest.shift())
    for (const { from: name, dynamic } of next.names) {
      const address = resolveIn(map, name, next.from);
      if (address) load(address);
      /** The JSX loader finds these beside the renderer the map names. */
      else if (!(next.jsx && name.startsWith('@verajs/renderer/')) && found.get(name)?.level !== 'error')
        found.set(name, { code: 'check-import-map', level: dynamic ? 'warning' : 'error', file: page.file, at, subject: name, args: [name, next.label] });
    }
  return [...found.values()];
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
    return [...two, ...unnamed(page, map, site, at)];
  });
