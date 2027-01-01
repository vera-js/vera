/**
 * **What a page with no build has to name for a component's kit file**, said in the component's README: every package entry that the file, the behavior it
 * imports and the README's own `wiring.js` ask for. An import map that leaves one out stops the file at "Failed to resolve module specifier". Beside it, where
 * the look is in the document: a page's own reset in no cascade layer beats it.
 *
 *   node scripts/component-kit-loads.mjs            → writes the lines into each README, under what it says of `static dependencies`
 *   node scripts/component-kit-loads.mjs --check    → red for a README that says something else
 *
 * It reads the built production files, so build first. `tests/component-kit-loads.test.mjs` runs the check.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { ROOT } from './packages.mjs';

const COMPONENTS = join(ROOT, 'packages/components');
const START = '**With no build**, ';
const RESET = '**A reset of your own that is in no cascade layer** ';
/** The end of the paragraph that every one of the READMEs has, and the lines stand under. */
const AFTER = "still needs the element's script.\n\n";
/** The lines as they stand, each a paragraph. */
const OURS = [START, RESET].map((begins) => new RegExp(`^${begins.replace(/[*.]/g, '\\$&')}[\\s\\S]*?\\n\\n`, 'm'));
/** The README line of every file with a look of its own in `static styles`. */
const LOOK = 'A page that loads the file and does not wire `styles`';
/** Their look is in a shadow root, where a page's rules do not reach. */
const SHADOW = new Set(['select']);

/** Every entry of every package here, by the name a page imports it by, and the production file it is. */
export const entries = () => {
  const out = new Map();
  for (const base of ['packages', 'packages/components'])
    for (const dir of readdirSync(join(ROOT, base))) {
      const manifest = join(ROOT, base, dir, 'package.json');
      if (!existsSync(manifest)) continue;
      const { name, exports = {} } = JSON.parse(readFileSync(manifest, 'utf8'));
      for (const [key, value] of Object.entries(exports)) {
        const file = typeof value === 'string' ? value : value.default;
        if (typeof file === 'string') out.set(name + key.slice(1), join(ROOT, base, dir, file));
      }
    }
  return out;
};

/** The names that `text` imports, static and dynamic. TypeScript's own reader: in a minified file the end of a string can read `from","`. */
export const importsOf = (text) => ts.preProcessFile(text, true, true).importedFiles.map(({ fileName }) => fileName);

/** The package names `file` asks for, by itself or by what it imports. `others` gets the names of packages that are not ours, by the entry that imports them. */
export const asks = (file, known, others = new Map(), out = new Set(), seen = new Set(), entry = file) => {
  if (seen.has(file)) return out;
  seen.add(file);
  for (const id of importsOf(readFileSync(file, 'utf8'))) {
    if (id.startsWith('.')) asks(join(dirname(file), id), known, others, out, seen, entry);
    else if (/^@vera(?:js|-components)\//.test(id) && !known.has(id)) throw new Error(`${file} imports ${id}, which no package here has`);
    else if (!known.has(id)) others.set(entry, (others.get(entry) ?? new Set()).add(id));
    else {
      out.add(id);
      asks(known.get(id), known, others, out, seen, id);
    }
  }
  return out;
};

export const kits = () => readdirSync(COMPONENTS).filter((name) => existsSync(join(COMPONENTS, name, 'kit', `vera-${name}.js`)));
export const readmeOf = (name) => join(COMPONENTS, name, 'README.md');

const listed = (names) => {
  const list = names.map((id) => `\`${id}\``);
  return list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
};
/** What the README of `name` has to say, from the names its page needs. */
export const said = (name, names, others, hasLook) => {
  const foreign = [...new Set([...others.values()].flatMap((ids) => [...ids]))].sort();
  const more = foreign.length === 0 ? '' : ` ${listed([...others.keys()].sort())} ${others.size > 1 ? 'import' : 'imports'} ${listed(foreign)} too, and those import packages of their own.`;
  const lines = [`${START}the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":\n${listed(names)}.${more}\n`];
  if (hasLook && !SHADOW.has(name))
    lines.push(`${RESET}(Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:\n\`@layer reset, vera;\`. Tailwind 4 has its own in a layer.\n`);
  return lines.join('\n');
};

/** `text`, a README, with the lines in their place. */
export const withLines = (name, text, known) => {
  const bare = OURS.reduce((left, one) => left.replace(one, ''), text);
  const parts = bare.split(AFTER);
  if (parts.length !== 2) throw new Error(`${name}: its README has not one paragraph that ends with: ${AFTER.trim()}`);
  const wiring = /\/\/ wiring\.js\r?\n([\s\S]*?)```/.exec(text)?.[1];
  if (wiring === undefined) throw new Error(`${name}: its README has no wiring.js`);
  const own = `@vera-components/${name}/`;
  const others = new Map();
  const names = [...new Set([`${own}kit`, ...asks(known.get(`${own}kit`), known, others), ...importsOf(wiring)])];
  const rank = (id) => (id.startsWith('@verajs/') ? 0 : id.startsWith(own) ? 1 : 2);
  names.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
  return `${parts[0]}${AFTER}${said(name, names, others, text.includes(LOOK))}\n${parts[1]}`;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const known = entries();
  const stale = kits().filter((name) => {
    const text = readFileSync(readmeOf(name), 'utf8');
    const now = withLines(name, text, known);
    if (now === text) return false;
    if (!process.argv.includes('--check')) writeFileSync(readmeOf(name), now);
    return true;
  });
  if (process.argv.includes('--check') && stale.length > 0) {
    console.error(`What a page names for the kit file is not what the README says: ${stale.join(', ')}. Run node scripts/component-kit-loads.mjs`);
    process.exit(1);
  }
  console.log(`${kits().length} READMEs, ${process.argv.includes('--check') ? 'all as they should be' : `${stale.length} written`}`);
}
