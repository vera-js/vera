import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { wireFromInserts, type Module } from './checks.js';
import { PROSE } from './diagnostics.js';
import { placeOf, tagsOf } from './html.js';
import { namesOf } from './lockfile.js';
import type { Report } from './report.js';
import type { Read } from './source.js';

const LOCKFILE = 'package-lock.json';
const PAGE = /\.html?$/i;
const MODULE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
/** Declarations hold no code, and a minified file is somebody's build, ours included. */
const NOT_SOURCE = /\.d\.[cm]?ts$|\.min\.[cm]?js$/;
/** Installed packages, a build's output and hidden folders. One of them is read when it is the folder asked for. */
const SKIPPED = /^(?:node_modules|dist|\..*)$/;
const VERA = /@(?:verajs|vera-(?:components|hooks))\/[a-z\d-]+|\bvera-[a-z-]+(?:\.min)?\.js\b/g;
/** What runs as a module when a page holds it inline, and the name its text is read under. A JSX block may hold types too. */
const INLINE: Record<string, string> = { module: 'inline.js', 'text/jsx': 'inline.tsx', 'text/babel': 'inline.tsx' };

/** Every page and module under the folder, by its path from there with `/`. A link is not followed: it may lead out. */
const filesIn = (folder: string): string[] => {
  const found: string[] = [];
  const walk = (inside: string): void => {
    for (const entry of readdirSync(join(folder, inside), { withFileTypes: true })) {
      const path = inside + entry.name;
      if (entry.isDirectory() && !SKIPPED.test(entry.name)) walk(`${path}/`);
      else if (entry.isFile() && (PAGE.test(path) || (MODULE.test(path) && !NOT_SOURCE.test(path)) || path === LOCKFILE)) found.push(path);
    }
  };
  walk('');
  return found.sort();
};

/** **One folder read and checked.** It reads files and nothing else: no code of the app's runs, and nothing is written or asked for. */
export const run = (folder: string, version: string, read: Read | undefined): Report => {
  const packages = new Set<string>();
  const notRead: Report['notRead'] = [];
  const modules: Module[] = [];
  const texts = new Map<string, string>();
  let pages = 0;
  let lockfile: string | null = null;
  /** `text` is padded, for a page's inline module, so a place in it is a place in the page. */
  const readModule = (file: string, text: string, as = file, at = 0): void => {
    const { line } = placeOf(texts.get(file)!, at);
    if (!read) return void notRead.push({ file, line, why: NO_PARSER });
    try {
      const source = read(text, as);
      for (const { from } of source.imports) for (const [name] of from.matchAll(VERA)) packages.add(name);
      modules.push({ file, source });
    } catch (error) {
      notRead.push({ file, line, why: `it does not parse: ${(error as Error).message}` });
    }
  };

  for (const file of filesIn(folder)) {
    const text = readFileSync(join(folder, file), 'utf8').replace(/^\uFEFF/, '');
    texts.set(file, text);
    if (file === LOCKFILE) {
      const names = namesOf(text);
      if (names) lockfile = file;
      else notRead.push({ file, line: 1, why: 'it is not one npm 7 or later wrote' });
      for (const name of names ?? []) for (const [vera] of name.matchAll(VERA)) packages.add(vera);
    } else if (PAGE.test(file)) {
      pages++;
      for (const { name, attributes, text: inner = '', textAt = 0 } of tagsOf(text)) {
        if (name !== 'script' && name !== 'link') continue;
        const type = attributes.get('type')?.trim().toLowerCase() ?? '';
        for (const from of [attributes.get('src'), attributes.get('href'), type === 'importmap' ? inner : '']) for (const [vera] of (from ?? '').matchAll(VERA)) packages.add(vera);
        const as = INLINE[type];
        if (as && !attributes.has('src') && inner.trim()) readModule(file, text.slice(0, textAt).replace(/[^\n]/g, ' ') + inner, as, textAt);
      }
    } else readModule(file, text);
  }

  const problems = wireFromInserts(modules).map(({ code, level, module: { file }, at, subject, args }) => {
    const [message, fix] = PROSE[code]!(...args);
    return { code, level, file, ...placeOf(texts.get(file)!, at), subject, message, fix };
  });
  return { version, problems, packages: [...packages].sort(), read: { pages, modules: modules.length, lockfile }, notRead };
};

/** One command, since `npx` fetches no optional peer. */
export const NO_PARSER = 'reading source takes @babel/parser: npm install --save-dev @babel/parser';
