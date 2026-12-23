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
import { fileURLToPath } from 'node:url';
import { folderConnector } from 'veracms/connect/node';
import { publish } from 'veracms/publish';
import { componentsFor } from './pages.js';
import { placesOf } from './places.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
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
const known = new Map();
for (const file of globSync('content/docs/components/*.md', { cwd: here })) {
  const name = /^package: (\S+)$/m.exec(await readFile(join(here, file), 'utf8'))?.[1];
  if (!name) continue;
  const folder = join(root, 'packages/components', name);
  const demo = Object.values(await import(join(folder, 'src', name, 'demo.ts')))[0];
  const [{ declarations }] = (await json(join(folder, 'custom-elements.json'))).modules;
  known.set(name, { name: (await json(join(folder, 'package.json'))).name, states: demo.states, element: declarations.find(({ customElement }) => customElement) });
}
const component = (name) => known.get(name);

const places = await placesOf(library);
/** Each name a page imports, and the built file it is. */
const built = {
  '@verajs/core': 'packages/core/dist/vera.min.js',
  '@verajs/renderer': 'packages/renderer/dist/vera-renderer.min.js',
  '@verajs/styles': 'packages/styles/dist/vera-styles.min.js',
  '@verajs/hooks/announce': 'packages/hooks/dist/vera-hooks-announce.min.js',
  '@verajs/hooks/roving-focus': 'packages/hooks/dist/vera-hooks-roving-focus.min.js',
  ...Object.fromEntries(['command-palette', 'copy-button', 'tabs', 'toc', ...known.keys()].map((name) => [`@vera-components/${name}`, `packages/components/${name}/dist/vera-${name}.min.js`])),
};
/** What the search reads the site with: Vera CMS's own files, as it is installed. */
const installed = (name, path) => fileURLToPath(new URL(path, import.meta.resolve(name)));
Object.assign(built, {
  'veracms/read': installed('veracms/read', './veracms-read.min.js'),
  '@veracms/core': installed('@veracms/core', '../veracms-core.min.js'),
  '@veracms/query/run': installed('@veracms/query/run', '../veracms-query-run.min.js'),
});
const file = (path) => path.slice(path.lastIndexOf('/') + 1);
const imports = Object.fromEntries(Object.entries(built).map(([name, path]) => [name, `/vera/${file(path)}`]));
const answer = await publish(folderConnector(library), {
  role: 'owner',
  confirm: 'always',
  folder: library,
  pages: {
    components: componentsFor({ place: (address) => places.get(address), demos, component }),
    head: `<meta name="color-scheme" content="light dark"><link rel="stylesheet" href="/assets/docs.css"><script type="importmap">${JSON.stringify({ imports })}</script><script type="module" src="/assets/page.js"></script>`,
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
  for (const path of Object.values(built)) await cp(resolve(process.env.VERA_BUILT ?? root, path), join(out, 'vera', file(path)));
  await writeFile(join(out, '.vera-docs'), '');
  console.log(`${errors.size} errors, ${known.size} components: the site is in ${resolve(out)}`);
}
await rm(library, { recursive: true, force: true });
