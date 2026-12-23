import type { Found, Module } from './checks.js';
import { joined, readImportMap, resolveIn, type ImportMap } from './import-map.js';
import { veraIn, type Bundle } from './known.js';
import type { Source } from './source.js';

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

/** Our packages known to wire no renderer and to load nothing by a name of the page's, as the autoloader does. */
const NO_RENDERER = /^@verajs\/(?:core|inserts|store|router|styles|directives|hooks)$/;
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
 * Every name one page's modules import that its map gives no address for, a name each with the module that asked first; and the
 * modules it loads, or undefined where one of them was not read, so what is missing from them cannot be said.
 */
const followed = (page: Page, map: ImportMap, site: Site, at: number): { unnamed: Found[]; modules: Module[] | undefined } => {
  const found = new Map<string, Found>();
  const base = baseOf(page, site);
  const seen = new Set<string>();
  const modules = [...page.inline];
  let isWhole = !page.open;
  const rest: { label: string; from: URL; names: { from: string; dynamic: boolean }[]; jsx?: boolean }[] =
    page.inline.map((module) => ({ label: page.file, from: base, names: module.source.imports, jsx: module.jsx }));

  const load = (address: URL | null): void => {
    if (!address || seen.has(address.href)) return;
    seen.add(address.href);
    const isHere = address.origin === ORIGIN;
    let module: Module | undefined;
    try {
      module = isHere ? site.module(site.root + decodeURIComponent(address.pathname.slice(1))) : undefined;
    } catch {
      /** `100%.js`: a lone percent is no address of a file. */
    }
    if (module) {
      modules.push(module);
      return void rest.push({ label: module.file, from: address, names: module.source.imports, jsx: module.jsx });
    }
    const bundle = bundleAt(address, site.bundles);
    if (bundle?.stale) site.notRead(page.file, at, `it loads ${bundle.stale}`);
    else if (!bundle && isHere) site.notRead(page.file, at, `it loads ${address.pathname}, which was not found here or could not be read`);
    if (!bundle || bundle.stale || !NO_RENDERER.test(bundle.package)) isWhole = false;
    if (bundle && !bundle.stale) rest.push({ label: bundle.label, from: address, names: bundle.needs.map((from) => ({ from, dynamic: false })) });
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
  return { unnamed: [...found.values()], modules: isWhole && found.size === 0 && !modules.some(({ source }) => source.open) ? modules : undefined };
};

/**
 * **Core puts nothing on a page until a renderer is wired**, and says so only in development. Here nothing the page loads could
 * wire one: none imports `wire`, nor anything of a renderer's or of a tier with its own.
 */
const noRenderer = (page: Page, modules: Module[]): Found[] => {
  const core = (source: Source, name: string): boolean => source.imports.some(({ from, names }) => /^@verajs\/(?:core|inserts)$/.test(from) && names.some(({ imported }) => imported === name || imported === '*'));
  if (modules.some(({ source }) => core(source, 'wire') || source.imports.some(({ from }) => /^@verajs\/(?:renderer|lite|static|jsx)(?:\/|$)/.test(from)))) return [];
  for (const { file, source } of modules) {
    const call = core(source, 'html') ? source.calls.find(({ from, name }) => from === '@verajs/core' && (name === 'init' || name === 'define')) : undefined;
    if (call) return [{ code: 'check-no-renderer', level: 'warning', file, at: call.at, subject: 'wire', args: [page.file] }];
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
    const { unnamed, modules } = followed(page, map, site, at);
    return [...two, ...unnamed, ...(modules ? noRenderer(page, modules) : [])];
  });
