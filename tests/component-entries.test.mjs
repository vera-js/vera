/**
 * **Every entry of every component, read from the manifests**: it can be imported on a server, its types compile in a strict
 * app, and its stylesheet is in the package. `tests/entry-point-enrollment.test.mjs` holds the framework's entries to hand
 * lists; the components have 160 entries, and a list that long goes stale, so here the manifests are the list.
 *
 * Read from the built files, as an app gets them. The types are the same files in both builds, so they are compiled in the
 * development pass alone.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { posix } from '../scripts/fs-path.mjs';
import { packageDirs, ROOT } from '../scripts/packages.mjs';
import { ENTRY, isProduction } from './dist.mjs';

const entries = packageDirs().filter((dir) => dir.startsWith('packages/components/')).flatMap((dir) => {
  const manifest = JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8'));
  return Object.entries(manifest.exports).map(([subpath, target]) => ({ dir, files: manifest.files, target, specifier: manifest.name + subpath.slice(1), css: subpath.endsWith('.css') }));
});
const isKit = (entry) => entry.specifier.endsWith('/kit');
const modules = entries.filter((entry) => !entry.css && !isKit(entry)).map((entry) => entry.specifier);
/** Each component as one readable file, which no build writes: imported as the modules are, and in no list of bundles. */
const kits = entries.filter(isKit);
const sheets = entries.filter((entry) => entry.css);

test('the manifests were read: every component, its modules and its sheets', () => {
  assert.ok(modules.length >= 150, `${modules.length} module entries`);
  assert.ok(sheets.length >= 25, `${sheets.length} stylesheets`);
  assert.ok(modules.includes('@vera-components/select/window') && modules.includes('@vera-components/alert'));
});

/** `dist.mjs` names every built entry, and the recipe runner takes the components' from it, so a README's example can import any. */
test('every module entry can be imported by a recipe', () => {
  assert.deepEqual(modules.filter((specifier) => !Object.hasOwn(ENTRY, specifier.slice(1))), []);
});

/**
 * Imports each specifier in one Node process with no DOM, and answers each one's error (null for none). `first` is imported
 * before them. One process for all: a failed import leaves the others as they are, and 160 processes would take minutes.
 */
const importAll = (specifiers, first) =>
  new Promise((answer, fail) => {
    const script = `${first ? `await import(${JSON.stringify(first)});` : ''}
      const out = {};
      for (const each of ${JSON.stringify(specifiers)}) out[each] = await import(each).then(() => null, (error) => String(error?.message ?? error));
      process.stdout.write(JSON.stringify(out), () => process.exit(0));`;
    execFile(process.execPath, ['--conditions', isProduction ? 'production' : 'development', '--input-type=module', '-e', script],
      { cwd: fileURLToPath(new URL('..', import.meta.url)), maxBuffer: 1 << 24 },
      (error, stdout, stderr) => (error ? fail(new Error(stderr || error.message)) : answer(JSON.parse(stdout))));
  });
/**
 * A module that reads the page as it loads, which no component may do. It reads into the body's first child: beside @verajs/ssr
 * a document has an empty body, so reading `document.body` or its `children` throws nothing there.
 */
const PLANTED = 'data:text/javascript,document.body.firstChild.data';
/** Every entry that failed with anything but one of `allowed`, whole messages, as `specifier: message`. */
const refused = (answers, allowed = []) =>
  Object.entries(answers).filter(([, error]) => error !== null && !allowed.includes(error)).map(([specifier, error]) => `${specifier}: ${error}`);

/** Exact, so an entry that leaves the manifests, or one that is never imported, is noticed. A new entry raises it. */
const MODULES = 326;

test('every module entry can be imported on a server, beside @verajs/ssr', async () => {
  const answers = await importAll([...modules, ...kits.map((kit) => kit.specifier), PLANTED], '@verajs/ssr');
  assert.equal(Object.keys(answers).length, MODULES + kits.length + 1, 'every entry, and the planted one, answered');
  assert.deepEqual(refused(answers), [`${PLANTED}: Cannot read properties of null (reading 'data')`], 'the planted module alone is refused');
});

/** An entry that registers its element asks `customElements` first, and one that only defines a class needs `HTMLElement`. */
const NO_DOM = ['HTMLElement is not defined', 'customElements is not defined'];
test('without it, an entry imports or says HTMLElement or customElements is missing, and nothing else', async () => {
  const answers = await importAll([...modules, PLANTED]);
  assert.equal(Object.keys(answers).length, MODULES + 1, 'every entry, and the planted one, answered');
  assert.deepEqual(refused(answers, NO_DOM), [`${PLANTED}: document is not defined`], 'the planted module alone is refused');
  for (const message of NO_DOM) assert.ok(Object.values(answers).includes(message), `CONTROL: an entry says "${message}"`);
  assert.ok(refused(answers).length > 40, `CONTROL: ${refused(answers).length - 1} entries need a DOM as they load`);
});

/** What a strict app's compiler says of `files` (a path to its text, over what is on disk), with the consumer's own config. */
const compile = (files) => {
  const at = join(ROOT, 'tests/consumer');
  const { config } = ts.readConfigFile(join(at, 'tsconfig.json'), ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent({ ...config, include: [], files: [] }, ts.sys, at);
  const host = ts.createCompilerHost(options);
  const slashed = Object.fromEntries(Object.entries(files).map(([file, text]) => [posix(join(at, file)), text]));
  const { fileExists, readFile, getSourceFile } = host;
  const own = (file) => slashed[posix(file)];
  host.fileExists = (file) => own(file) !== undefined || fileExists(file);
  host.readFile = (file) => own(file) ?? readFile(file);
  host.getSourceFile = (file, ...rest) => (own(file) === undefined ? getSourceFile(file, ...rest) : ts.createSourceFile(file, own(file), ts.ScriptTarget.ES2022));
  const program = ts.createProgram(Object.keys(slashed).filter((file) => file.endsWith('app.ts')), options, host);
  return ts.getPreEmitDiagnostics(program).map((each) => `${each.file ? `${each.file.fileName.replace(/^.*\/(?=packages|tests)/, '')}: ` : ''}${ts.flattenDiagnosticMessageText(each.messageText, ' ')}`);
};
const app = (specifiers) => specifiers.map((each, i) => `import * as entry${i} from '${each}';\nvoid entry${i};\n`).join('');

test("every module entry's types compile in a strict app", { skip: isProduction && 'the types are the same files in both builds' }, () => {
  const broken = compile({ 'app.ts': app(['./planted.js', '@vera-components/not-one-of-ours']), 'planted.d.ts': 'export declare const held: NoSuchType;\n' });
  assert.equal(broken.length, 2, `CONTROL: ${broken.join('; ')}`);
  assert.ok(broken.some((line) => line.includes("Cannot find name 'NoSuchType'")), 'CONTROL: a broken declaration is told');
  assert.ok(broken.some((line) => line.includes('@vera-components/not-one-of-ours')), 'CONTROL: and an entry with no types');
  assert.deepEqual(compile({ 'app.ts': app(modules) }), []);
});

/** Whether the package ships `target`: the file is there, inside a directory or file its manifest lists. */
const ships = ({ dir, files, target }) => typeof target === 'string' && files.some((each) => target === `./${each}` || target.startsWith(`./${each}/`)) && existsSync(join(ROOT, dir, target));
test('every kit entry names a file the package ships', () => {
  assert.ok(kits.length >= 50, `CONTROL: ${kits.length} kit files`);
  assert.deepEqual(kits.filter((kit) => !ships(kit)).map((kit) => kit.specifier), []);
});
test('every stylesheet entry names a file the package ships', () => {
  assert.equal(ships({ ...sheets[0], target: './src/not-shipped.css' }), false, 'CONTROL: a file outside the list');
  assert.equal(ships({ ...sheets[0], target: './dist/not-there.css' }), false, 'CONTROL: a file that is not there');
  assert.deepEqual(sheets.filter((sheet) => !ships(sheet)).map((sheet) => sheet.specifier), []);
});
