/**
 * **Builds the docs into a folder**: `node docs/site/publish.js <folder>`, after `npm run build`. It sends nothing
 * anywhere. The pages come from `content/`; each component's examples from its own `ComponentDemo`, its reference tables
 * from its `custom-elements.json`, and each error page from the packages' `diagnostics.json`, so none is written twice.
 *
 * The library is copied out first, since a publish writes into the folder it reads.
 */
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, globSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { folderConnector } from 'veracms/connect/node';
import { publish } from 'veracms/publish';
import { readBody } from '@veracms/core';
import { serializeHtml } from '@veracms/html';
import { modulesOf } from '../../examples/components/page.mjs';
import { componentsFor, homePage } from './pages.js';
import { APART, byWord, searchWords } from '../../scripts/sync-search-words.mjs';
import { placesOf } from './places.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
/** The tree the built files are read from: this one, or another of the same commit that is built already. */
const builds = process.env.VERA_BUILT ? resolve(process.env.VERA_BUILT) : root;
const out = process.argv[2];
if (!out) throw new Error('name the folder to build into: node docs/site/publish.js <folder>');
if (existsSync(out) && readdirSync(out).length && !existsSync(join(out, '.vera-docs'))) throw new Error(`${out} holds something else; name a new folder`);

const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const library = await mkdtemp(join(tmpdir(), 'vera-docs-'));

for (const part of ['vera.json', 'types', 'content']) await cp(join(here, part), join(library, part), { recursive: true });

/** One entry for each code the packages can print. */
const errors = new Map();
for (const file of globSync('packages/**/diagnostics.json', { cwd: root, exclude: (name) => name === 'node_modules' }))
  for (const { code, message, fix } of (await json(join(root, file))).entries) if (!errors.has(code)) errors.set(code, { message, fix });
await mkdir(join(library, 'content/e'));
await writeFile(join(library, 'content/e/_index.md'), `---\ntitle: Errors\nentry-type: section\nentry-children: error\nstatus: published\nposition: 9\nsummary: What each message means and how to mend it.\n---\nA message from Vera ends with a code. Find it here.\n\n${[...errors.keys()].sort().map((code) => `- [${code}](/e/${code})`).join('\n')}\n`);
/** Markdown's own characters, so a message is read as text. */
const plain = (text) => text.split(/(`[^`]*`)/).map((part, i) => (i % 2 ? part : part.replace(/[\\*_[\]<>#{}|~]/g, '\\$&'))).join('');
for (const [code, { message, fix }] of errors)
  await writeFile(join(library, `content/e/${code}.md`), `---\ntitle: ${code}\nstatus: published\n---\n## What happened\n\n${plain(message)}\n${fix ? `\n## What to do\n\n${plain(fix)}\n` : ''}`);

const demos = Object.fromEntries(globSync('demos/*.html', { cwd: here }).map((file) => [file.replace(/^demos.|\.html$/g, ''), readFileSync(join(here, file), 'utf8').trim()]));
/** What every page is drawn with, wired before any component loads. */
const WIRED = ['@verajs/core', '@verajs/renderer', '@verajs/renderer/keyed', '@verajs/renderer/slots', '@verajs/styles'];
const manifests = new Map(globSync(['packages/*/package.json', 'packages/components/*/package.json'], { cwd: root }).map((file) => {
  const manifest = JSON.parse(readFileSync(join(root, file), 'utf8'));
  return [manifest.name, manifest];
}));
const packageOf = (specifier) => specifier.split('/', specifier.startsWith('@') ? 2 : 1).join('/');
/** Where a CDN serves a module: ours at the version this tree has, another's at the one installed here. */
const addressOf = (specifier, path) => {
  const name = packageOf(specifier);
  const inside = path.startsWith('node_modules/') ? path.slice(`node_modules/${name}/`.length) : path.slice(path.indexOf('/dist/') + 1);
  const { version } = manifests.get(name) ?? JSON.parse(readFileSync(join(builds, 'node_modules', name, 'package.json'), 'utf8'));
  return `https://cdn.jsdelivr.net/npm/${name}@${version}/${inside}`;
};

/** What a package with no element declares (`surface.ts`), in the shape a manifest has, with the node each attribute goes on and the words it knows. */
const namesOf = ({ attributes, functions, events, parts, states, tokens }) => ({
  attributes: attributes.map(({ name, on, values, description }) => ({ name, description: `On ${on}. ${description}${values ? ` Values: ${values.map((value) => `\`${value}\``).join(', ')}.` : ''}` })),
  functions: functions.map(({ name, entry, description }) => ({ name: entry ? `${name} (${entry})` : name, description })),
  events,
  cssParts: parts,
  states: states.map(({ on, attribute, values }) => ({ name: attribute, description: `On ${on}${values.some(Boolean) ? `: ${values.filter(Boolean).map((value) => `\`${value}\``).join(', ')}` : ''}.` })),
  cssProperties: tokens.map((name) => ({ name })),
});

const known = new Map();
/** Each tag's package, and the packages that are attributes on the author's own markup and have no tag. */
const tags = new Map();
for (const file of globSync('content/docs/components/*.md', { cwd: here })) {
  const words = await readFile(join(here, file), 'utf8');
  const folder = /^package: (\S+)$/m.exec(words)?.[1];
  if (!folder) continue;
  const at = join(root, 'packages/components', folder);
  const name = `@vera-components/${folder}`;
  const modules = modulesOf(builds, [name]);
  /** One that draws with core's `html` shows nothing until a renderer is wired; the others need none. */
  const draws = Object.values(modules).some((path) => /import\{[^}]*\bhtml\b[^}]*\}from"@verajs\/core"/.test(readFileSync(join(builds, path), 'utf8')));
  const wired = [...(draws ? ['@verajs/renderer'] : []), ...(/^npm install .*@verajs\/styles/m.test(await readFile(join(at, 'README.md'), 'utf8')) ? ['@verajs/styles'] : [])];
  const map = Object.fromEntries(Object.entries(modulesOf(builds, [...(draws ? ['@verajs/core'] : []), ...wired, name])).map(([specifier, path]) => [specifier, addressOf(specifier, path)]));
  const hasManifest = existsSync(join(at, 'custom-elements.json'));
  const declarations = hasManifest ? (await json(join(at, 'custom-elements.json'))).modules.flatMap((module) => module.declarations ?? []) : [];
  for (const { tagName } of declarations) if (tagName) tags.set(tagName, folder);
  const demo = join(at, 'src', folder, 'demo.ts');
  /** With no demo of its own, a package is shown by the first example its page gives. */
  const example = /^```html\n([\s\S]*?)^```$/m.exec(words)?.[1];
  const states = existsSync(demo) ? Object.values(await import(pathToFileURL(demo).href))[0].states : [{ title: name, markup: example }];
  if (!states[0]?.markup) throw new Error(`${file}: ${name} has no demo.ts, and the page no html example to show`);
  const element = declarations.find(({ customElement }) => customElement);
  const surface = join(at, 'src', folder, 'surface.ts');
  const names = element ?? (existsSync(surface) ? namesOf(Object.values(await import(pathToFileURL(surface).href))[0]) : undefined);
  known.set(folder, { name, states, element, names, wired, map, hasCore: Object.hasOwn(map, '@verajs/core') });
}
/** The components the pages themselves are made of. */
const FRAME = ['command-palette', 'copy-button', 'tabs', 'toc'];
const component = (name) => known.get(name);
/** The component packages a piece of markup needs, by its tags and by our attributes on the author's own elements. */
const usedIn = (markup) => [
  ...new Set([
    ...[...markup.matchAll(/<(vera-[a-z-]+)/g)].map(([, tag]) => tags.get(tag) ?? tag.slice(5)).filter((name) => known.has(name) || FRAME.includes(name)),
    ...[...markup.matchAll(/<[a-z][^>]*?\sdata-vera-([a-z-]+)/g)].map(([, name]) => name).filter((name) => known.has(name) && !known.get(name).element),
  ]),
];

const places = await placesOf(library);
/** What the examples import beside their components: the modules they wire, and those their scripts name. */
const wires = [...known.values()].flatMap(({ states }) => states.flatMap(({ wires = [], script = '' }) => [...wires.map(({ from }) => from), ...[...script.matchAll(/\b(?:from|import)\s*\(?\s*['"](@[^'"]+)['"]/g)].map(([, from]) => from)]));
/** Each name a page imports, and the built file it is. */
const built = Object.fromEntries(
  Object.entries(modulesOf(builds, [...WIRED, ...[...FRAME, ...known.keys()].map((name) => `@vera-components/${name}`), ...wires])).map(([name, path]) => [name, join(builds, path)]),
);
/** What the search reads the site with: Vera CMS's own files, as it is installed. */
const installed = (name, path) => fileURLToPath(new URL(path, import.meta.resolve(name)));
Object.assign(built, {
  'veracms/read': installed('veracms/read', './veracms-read.min.js'),
  '@veracms/core': installed('@veracms/core', '../veracms-core.min.js'),
  '@veracms/query/run': installed('@veracms/query/run', '../veracms-query-run.min.js'),
});
/** Named for what it is imported as, since two packages may each have an `index.js`. */
const file = (specifier) => `${specifier.replace('@', '').replaceAll('/', '-')}.js`;
const imports = Object.fromEntries(Object.keys(built).map((name) => [name, `/vera/${file(name)}`]));
const templates = componentsFor({ place: (address) => places.get(address), demos, component, usedIn, words: { words: byWord(searchWords()), apart: APART } });
const head = `<meta name="color-scheme" content="light dark"><link rel="stylesheet" href="/assets/docs.css"><script type="importmap">${JSON.stringify({ imports })}</script><script type="module" src="/assets/page.js"></script>`;
const answer = await publish(folderConnector(library), {
  role: 'owner',
  confirm: 'always',
  folder: library,
  pages: {
    components: templates,
    head,
  },
});
if (answer.status !== 'done') {
  console.error(JSON.stringify(answer, null, 2).slice(0, 4000));
  process.exitCode = 1;
} else {
  await rm(out, { recursive: true, force: true });
  await cp(join(library, '_pages'), out, { recursive: true });
  await cp(join(library, '_manifests'), join(out, '_manifests'), { recursive: true });
  await cp(join(here, 'assets'), join(out, 'assets'), { recursive: true });
  await mkdir(join(out, 'vera'));
  for (const [name, path] of Object.entries(built)) {
    /** Served alone, so a file that asks for one beside it would not find it. */
    const beside = /(?:\bfrom|\bimport)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/.exec(await readFile(path, 'utf8'))?.[1];
    if (beside) throw new Error(`${name} imports ${beside}, which the site does not serve`);
    await cp(path, join(out, 'vera', file(name)));
  }
  /** A publish leaves the site's `/` to the site: its own entry, drawn as the other pages are. */
  const { title, summary, demo } = Object.fromEntries([.../^---\n([\s\S]*?)\n---\n/.exec(await readFile(join(here, 'content/_index.md'), 'utf8'))[1].matchAll(/^([\w-]+): (.*)$/gm)].map(([, key, value]) => [key, value]));
  const body = serializeHtml(readBody((await json(join(out, '_manifests/body/index.json'))).root), { trust: 'trusted' });
  await writeFile(join(out, 'index.html'), homePage({ entry: { address: '/', title, data: { summary, demo } }, body, head, url: (await json(join(here, 'vera.json'))).url, draw: templates.docs }));
  await writeFile(join(out, '.vera-docs'), '');
  console.log(`${errors.size} errors, ${known.size} components: the site is in ${resolve(out)}`);
}
await rm(library, { recursive: true, force: true });
