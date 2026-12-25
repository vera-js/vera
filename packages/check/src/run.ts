import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, posix, relative, sep } from 'node:path';
import { oldInit, unknownOptions, wireFromInserts, type Found, type Module, type Standing } from './checks.js';
import { PROSE } from './diagnostics.js';
import { placeOf, tagsOf } from './html.js';
import { copiesOf, namesOf } from './lockfile.js';
import { bundlesOf, veraIn, type Known } from './known.js';
import { importMaps, type Page } from './pages.js';
import { grouped, type Report } from './report.js';
import type { Read } from './source.js';

/** What a run is given, beside the folder it checks. */
export type Setup = {
  version: string;
  known: Known;
  /** Undefined without the parser. */
  read: Read | undefined;
  /** The folder the site's `/` is, from the one checked: `public`. */
  root?: string;
};

const LOCKFILE = 'package-lock.json';
const PAGE = /\.html?$/i;
const MODULE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
/** Declarations hold no code, and a minified file is somebody's build, ours included. */
const NOT_SOURCE = /\.d\.[cm]?ts$|\.min\.[cm]?js$/;
/** Installed packages, a build's output and hidden folders. One of them is read when it is the folder asked for. */
const SKIPPED = /^(?:node_modules|dist|\..*)$/;
/** What runs as a module when a page holds it inline, and the name its text is read under. */
const JSX = 'text/vera-jsx';
const INLINE = new Map([['module', 'inline.js'], [JSX, 'inline.jsx']]);

/**
 * Every page and module under the folder, by its path from there with `/`, and the folders that hold a `package.json`. A link
 * is not followed: it may lead out. A folder inside that may not be read goes to `refused`; the one asked for throws.
 */
const filesIn = (folder: string, refused: (path: string, error: unknown) => void): { files: string[]; apps: string[] } => {
  const files: string[] = [];
  const apps: string[] = [];
  const walk = (inside: string): void => {
    for (const entry of readdirSync(join(folder, inside), { withFileTypes: true })) {
      const path = inside + entry.name;
      if (entry.name === 'package.json') apps.push(inside);
      if (entry.isDirectory() && !SKIPPED.test(entry.name))
        try {
          walk(`${path}/`);
        } catch (error) {
          refused(`${path}/`, error);
        }
      else if (entry.isFile() && (PAGE.test(path) || (MODULE.test(path) && !NOT_SOURCE.test(path)) || path === LOCKFILE)) files.push(path);
    }
  };
  walk('');
  return { files: files.sort(), apps };
};

/** **One folder read and checked.** It reads files and nothing else: no code of the app's runs, and nothing is written or asked for. */
export const run = (folder: string, { version, known, read, root = '' }: Setup): Report => {
  const bundles = bundlesOf(known);
  const packages = new Set<string>();
  const meet = (text: string): void => { for (const name of veraIn(text, bundles)) packages.add(name); };
  const notRead: Report['notRead'] = [];
  const modules: Module[] = [];
  const texts = new Map<string, string>();
  const pages: Page[] = [];
  const installed: Found[] = [];
  let lockfile: string | null = null;
  let lock = '';
  const leave = (file: string, at: number, why: string): void => void notRead.push({ file, line: placeOf(texts.get(file)!, at).line, why });
  /** `text` is padded, for a page's inline module, so a place in it is a place in the page. */
  const readModule = (file: string, text: string, as = file, at = 0, jsx = false): Module | undefined => {
    if (!read) return void leave(file, at, NO_PARSER);
    try {
      const source = read(text, as);
      for (const { from } of source.imports) meet(from);
      return { file, source, jsx };
    } catch (error) {
      return void leave(file, at, `it does not parse: ${(error as Error).message}`);
    }
  };

  const refused = (file: string, error: unknown): void => void notRead.push({ file, line: 1, why: `it may not be read: ${(error as { code?: string }).code}` });
  const { files, apps } = filesIn(folder, refused);
  for (const file of files) {
    let text: string;
    try {
      text = readFileSync(join(folder, file), 'utf8').replace(/^\uFEFF/, '');
    } catch (error) {
      refused(file, error);
      continue;
    }
    texts.set(file, text);
    if (file === LOCKFILE) {
      const names = namesOf(text);
      if (names) lockfile = file;
      else leave(file, 0, 'it is not one npm 7 or later wrote');
      for (const name of names ?? []) meet(name);
      lock = text;
      const copies = (copiesOf('@verajs/core', text) ?? []).map(({ path, version }) => `${path} ${version}`);
      if (copies.length > 1) installed.push({ code: 'check-two-cores', level: 'warning', file, at: 0, subject: '@verajs/core', args: ['installed', copies.join(', ')] });
    } else if (PAGE.test(file)) {
      const page: Page = { file, maps: [], base: undefined, scripts: [], tags: new Set(), unordered: false, open: false };
      pages.push(page);
      for (const { name, attributes, inert, text: inner = '', textAt = 0 } of tagsOf(text)) {
        const type = attributes.get('type')?.trim().toLowerCase() ?? '';
        if (name.includes('-') && !inert) page.tags.add(name);
        if ((name === 'template' && attributes.has('shadowrootmode')) || (name === 'script' && (type === JSX || (type === 'module' && attributes.has('async'))))) page.unordered = true;
        if (name === 'base' && !inert) page.base ??= attributes.get('href');
        if (name !== 'script' && name !== 'link') continue;
        for (const from of [attributes.get('src'), attributes.get('href'), type === 'importmap' ? inner : '']) meet(from ?? '');
        const as = INLINE.get(type);
        const src = attributes.get('src');
        if (name === 'link' || inert) continue;
        if (type === 'importmap' && src === undefined) page.maps.push({ text: inner, at: textAt });
        else if (as && src !== undefined) page.scripts.push(src);
        else if (as && inner.trim()) {
          const module = readModule(file, text.slice(0, textAt).replace(/[^\n]/g, ' ') + inner, as, textAt, type === JSX);
          if (module) page.scripts.push(module);
          else page.open = true;
        } else if (!type && (src !== undefined || /\bimport\s*\(/.test(inner))) page.open = true;
        else if (!type && /\bimportmap\b/.test(inner)) leave(file, textAt, 'a script writes its import map');
      }
      modules.push(...page.scripts.filter((each) => typeof each !== 'string'));
    } else {
      const module = readModule(file, text);
      if (module) modules.push(module);
    }
  }

  /** One the walk left out, a build or an installed package, is read when a page loads it. A link out of the folder is not. */
  const late = new Map<string, Module | undefined>(modules.filter(({ file }) => !PAGE.test(file)).map((module) => [module.file, module]));
  const moduleAt = (file: string): Module | undefined => {
    if (late.has(file) || texts.has(file)) return late.get(file);
    late.set(file, undefined);
    try {
      const path = join(folder, file);
      if (!statSync(path, { throwIfNoEntry: false })?.isFile()) return undefined;
      /** Absolute from one Windows drive to another. */
      const inside = relative(realpathSync(folder), realpathSync(path));
      if (inside.startsWith(`..${sep}`) || isAbsolute(inside)) return undefined;
      texts.set(file, readFileSync(path, 'utf8'));
      late.set(file, readModule(file, texts.get(file)!));
    } catch (error) {
      refused(file, error);
    }
    return late.get(file);
  };
  const site = { root: posix.join(root.split(sep).join('/'), '/').replace(/^\.?\/$/, ''), module: moduleAt, bundles, notRead: leave };

  /** **One app is what its nearest `package.json` holds**, or the folder asked for where there is none. */
  const appOf = ({ file }: Module): string => apps.filter((app) => file.startsWith(app)).reduce((a, b) => (b.length > a.length ? b : a), '');

  /**
   * The versions of a package the app uses, from the first that says: the lockfile, the installed package itself, which is all
   * pnpm and yarn leave to read here, and the addresses in the pages' import maps.
   */
  const versionsOf = (name: string): string[] => {
    const locked = (copiesOf(name, lock) ?? []).map(({ version }) => version);
    if (locked.length > 0) return locked;
    try {
      return [(JSON.parse(readFileSync(join(folder, 'node_modules', name, 'package.json'), 'utf8')) as { version: string }).version];
    } catch {
      const text = pages.flatMap(({ maps }) => maps.map((map) => map.text)).join('\n').replace(/%5E/gi, '^');
      return text.split(`${name}@`).slice(1).map((rest) => /^[~^]?([^/"]*)/.exec(rest)![1]!).filter((version) => version !== 'latest');
    }
  };
  const judged = new Map<string, Standing>();
  const standing = (name: string): Standing => {
    const before = judged.get(name);
    if (before) return before;
    const { version } = known[name]!;
    const versions = versionsOf(name);
    const other = versions.find((each) => !`${version}.`.startsWith(`${each}.`));
    if (other !== undefined) notRead.push({ file: lockfile ?? '.', line: 1, why: `the options of ${name}@${other}, and this check knows ${version}` });
    const at = other !== undefined ? 'other' : versions.length > 0 ? 'known' : 'unsaid';
    judged.set(name, at);
    return at;
  };
  /** Before 0.4 the second argument was the options. */
  const cores = versionsOf('@verajs/core');
  const isOldCore = cores.some((version) => /^0\.[0-3](?:\.|$)/.test(version));

  const problems = [...installed, ...(isOldCore ? [] : oldInit(modules, cores.length > 0 ? 'error' : 'warning')), ...unknownOptions(modules, known, standing), ...[...grouped(modules, appOf).values()].flatMap(wireFromInserts), ...importMaps(pages, site)].map(({ code, level, file, at, subject, args }) => {
    const [message, fix] = PROSE[code]!(...args);
    return { code, level, file, ...placeOf(texts.get(file)!, at), subject, message, fix };
  });
  return { version, problems, packages: [...packages].sort(), read: { pages: pages.length, modules: modules.length, lockfile }, notRead };
};

/** One command, since `npx` fetches no optional peer. */
export const NO_PARSER = 'reading source takes @babel/parser: npm install --save-dev @babel/parser';
