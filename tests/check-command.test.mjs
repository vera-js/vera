/**
 * **`vera-check`, run as a person runs it**: a real process on a folder made for the row. The parser is an optional peer, so the
 * command also runs from a copy that has none beside it.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const PACKAGE = fileURLToPath(new URL('../packages/check/', import.meta.url));
const temporary = mkdtempSync(join(tmpdir(), 'vera-check-'));
after(() => rmSync(temporary, { recursive: true, force: true }));

let made = 0;
/** A folder holding these files, by path. */
const folder = (files) => {
  const root = join(temporary, `app-${++made}`);
  mkdirSync(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};
const command = (home, args, flags = []) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [...flags, join(home, 'dist/cli.js'), ...args], { encoding: 'utf8' });
  return { status, stdout, stderr };
};
const check = (files, ...args) => command(PACKAGE, [folder(files), ...args]);
const json = (files) => {
  const { status, stdout, stderr } = check(files, '--json');
  assert.equal(stderr, '');
  return { status, ...JSON.parse(stdout) };
};

const PAGE = '<!doctype html>\n<script type="module" src="app.js"></script>\n';
const WRONG = "import { html } from '@verajs/core';\nimport { wire } from '@verajs/inserts';\nwire([]);\n";

test('wire of @verajs/inserts beside core is an error, with its file, its line and its exit code', () => {
  const { status, stdout, stderr } = check({ 'index.html': PAGE, 'app.js': WRONG });
  assert.equal(stderr, '');
  assert.equal(stdout, 'app.js:2  `wire` is imported from `@verajs/inserts`, a registry core does not read in production. Import it from `@verajs/core`. (check-wire-from-inserts)\n1 error, 0 warnings. Read: 1 page, 1 module.\n');
  assert.equal(status, 1);
});

test('it is found in TypeScript, under another name, and in a page\'s own script at the page\'s line', () => {
  const { status, problems } = json({
    'a.ts': "import { html } from '@verajs/core';\nimport { wire as add, type Inserts } from '@verajs/inserts';\nadd([] satisfies Inserts[]);",
    'b.html': '<p>\r\n<script type="module">\r\n  import { wire } from "@verajs/inserts";\r\n</script>',
  });
  assert.deepEqual(problems.map(({ code, file, line, column }) => [code, file, line, column]), [['check-wire-from-inserts', 'a.ts', 2, 1], ['check-wire-from-inserts', 'b.html', 3, 3]]);
  assert.equal(status, 1);
});

test('what is right is not reported: core\'s own wire, inserts with no core, a type, and text that only looks like an import', () => {
  for (const [what, files] of Object.entries({
    "core's wire": { 'app.js': "import { wire } from '@verajs/core'; wire([]);" },
    'inserts alone': { 'app.js': "import { wire } from '@verajs/inserts'; wire([]);" },
    'a type': { 'app.ts': "import { wire } from '@verajs/core'; import type { wire as T } from '@verajs/inserts'; import { type wire as U } from '@verajs/inserts'; wire([]);" },
    'text': { 'app.js': "import { wire } from '@verajs/core'; /* import { wire } from '@verajs/inserts' */ const doc = `import { wire } from '@verajs/inserts'`;" },
  })) {
    const { status, problems, read } = json(files);
    assert.deepEqual([problems, read.modules, status], [[], 1, 0], what);
  }
});

/** A page whose map is this, and what else it holds. */
const mapped = (map, rest) => `<!doctype html>\n<script type="importmap">${typeof map === 'string' ? map : JSON.stringify(map)}</script>\n${rest}`;
const load = (src) => `<script type="module" src="${src}"></script>`;
const CDN = 'https://cdn.jsdelivr.net/npm';
const CORE = `${CDN}/@verajs/core/dist/vera.min.js`;
const RENDERER = `${CDN}/@verajs/renderer/dist/vera-renderer.min.js`;
const KNOWN = JSON.parse(readFileSync(join(PACKAGE, 'dist/known.json'), 'utf8'));
const SELECT = KNOWN['@vera-components/select'];
const missing = (name, from) => `This page loads \`${name}\` (from ${from}), and its import map gives no address for it.`;

test('an import map that does not parse is an error at its line, and the names in it are not reported again', () => {
  const { status, problems } = json({ 'index.html': mapped('{ "imports": {\n "@verajs/core": "/a.js"\n "@verajs/router": "/b.js" } }', load('app.js')), 'app.js': "import '@verajs/core';" });
  assert.deepEqual([problems.length, status], [1, 1]);
  const [{ code, file, line, message }] = problems;
  assert.deepEqual([code, file, line], ['check-import-map-ignored', 'index.html', 2]);
  assert.match(message, /^The browser ignores this import map whole: .+\.$/);
});

test('a name no map gives an address for is an error, wherever in what the page loads it is asked for', () => {
  const core = { imports: { '@verajs/core': CORE } };
  const router = "import '@verajs/router';";
  for (const [what, files, name, from] of [
    ['the page itself', { 'index.html': mapped(core, `<script type="module">${router}</script>`) }, '@verajs/router', 'index.html'],
    ['a module of a module', { 'index.html': mapped(core, load('src/a.js')), 'src/a.js': "import '@verajs/core'; export * from './in/b.js';", 'src/in/b.js': router }, '@verajs/router', 'src/in/b.js'],
    ['a build the page loads', { 'index.html': mapped(core, load('/dist/app.js')), 'dist/app.js': router }, '@verajs/router', 'dist/app.js'],
    ['under a base', { 'index.html': mapped(core, `<base href="/sub/">${load('a.js')}`), 'sub/a.js': router, 'a.js': '' }, '@verajs/router', 'sub/a.js'],
    ['a JSX block', { 'index.html': mapped({ imports: { '@verajs/renderer': RENDERER } }, "<script type='text/vera-jsx'>import { keyed } from '@verajs/renderer/keyed'; import '@verajs/core'; let a = <b/>;</script>") }, '@verajs/core', 'index.html'],
    ['a name the map blocks', { 'index.html': mapped({ imports: { ...core.imports, '@verajs/router': 'router.js' } }, load('a.js')), 'a.js': router }, '@verajs/router', 'a.js'],
  ]) {
    const { status, problems } = json(files);
    assert.deepEqual(problems.map(({ code, level, file, subject, message }) => [code, level, file, subject, message]), [['check-import-map', 'error', 'index.html', name, missing(name, from)]], what);
    assert.equal(status, 1, what);
  }
});

test('a bundle of ours from a CDN is known by its name: what it still imports has to be in the map', () => {
  const needs = SELECT.files['vera-select.min.js'];
  assert.ok(needs.length >= 5, `CONTROL: the bundle imports ${needs}`);
  const page = (version) => ({ 'index.html': mapped({ imports: { '@verajs/core': CORE, '@verajs/renderer/keyed': `${CDN}/@verajs/renderer/dist/vera-renderer-keyed.min.js`, '@vera-components/select': `${CDN}/@vera-components/select${version}/dist/vera-select.min.js` } }, "<script type='module'>import '@vera-components/select';</script>") });
  const want = needs.filter((name) => name !== '@verajs/core' && name !== '@verajs/renderer/keyed');
  for (const version of ['', '@latest', `@${SELECT.version}`, `@^${SELECT.version.split('.').slice(0, 2).join('.')}`])
    assert.deepEqual(json(page(version)).problems.map(({ subject }) => subject).sort(), want, version);
  const { problems, notRead } = json(page('@0.0.1'));
  assert.deepEqual([problems, notRead.map(({ why }) => why)], [[], [`it loads @vera-components/select@0.0.1, and this check knows ${SELECT.version}`]], 'another version is not guessed at');
});

test('a name asked for only by import() is a warning, since the page may expect it to fail', () => {
  const page = mapped({ imports: { '@verajs/core': CORE } }, load('a.js'));
  const { status, problems } = json({ 'index.html': page, 'a.js': "import('@verajs/router').catch(() => {});" });
  assert.deepEqual([problems.map(({ level }) => level), status], [['warning'], 0]);
  assert.deepEqual(json({ 'index.html': page, 'a.js': "import('@verajs/router'); import './b.js';", 'b.js': "import '@verajs/router';" }).problems.map(({ level }) => level), ['error'], 'and an error where a static import asks too');
});

test('a map that covers what the page loads is right: scopes, prefixes, several maps, a site root, and pages that are not ours to judge', () => {
  const app = "import '@verajs/core'; import '@verajs/renderer/slots'; import 'lodash';";
  const imports = { '@verajs/core': CORE, '@verajs/renderer/': '/r/', lodash: '/l.js' };
  for (const [what, files, ...args] of [
    ['a prefix', { 'index.html': mapped({ imports }, load('app.js')), 'app.js': app }],
    ['a scope', { 'index.html': mapped({ imports: { '@verajs/core': CORE }, scopes: { '/in/': { '@verajs/router': '/r.js' } } }, load('in/a.js')), 'in/a.js': "import '@verajs/router';" }],
    ['two maps', { 'index.html': mapped({ imports: { '@verajs/core': CORE } }, mapped({ imports: { '@verajs/router': '/r.js' } }, load('a.js'))), 'a.js': "import '@verajs/core'; import '@verajs/router';" }],
    ['a site root', { 'public/index.html': mapped({ imports: { '@verajs/core': CORE, app: '/js/app.js' } }, '<script type="module">import "app"</script>'), 'public/js/app.js': "import '@verajs/core';", 'js/app.js': "import '@verajs/router';" }, '--root', 'public'],
    ['the folder as root', { 'index.html': mapped({ imports }, load('app.js')), 'app.js': app }, '--root', '.'],
    ['no map: a bundler\'s page', { 'index.html': load('app.js'), 'app.js': app }],
    ['a map of nothing of ours', { 'index.html': mapped({ imports: { lodash: '/l.js' } }, load('app.js')), 'app.js': "import 'react'; import '@verajs/core';" }],
  ]) {
    const { status, stdout } = check(files, '--json', ...args);
    assert.deepEqual([JSON.parse(stdout).problems, status], [[], 0], what);
  }
  assert.equal(check({ 'public/index.html': mapped({ imports: { '@verajs/core': CORE } }, load('/a.js')), 'public/a.js': "import '@verajs/router';" }, '--root', 'public').status, 1, 'CONTROL: the root is where /a.js is found');
});

test('two copies of core are a warning, from a page\'s map and from the lockfile, and one copy under two names is not', () => {
  const two = (a, b) => ({ 'index.html': mapped({ imports: { '@verajs/core': a, old: '/x.js' }, scopes: { '/old/': { '@verajs/core': b } } }, '') });
  for (const [a, b] of [[`${CDN}/@verajs/core@0.5.3/dist/vera.min.js`, `${CDN}/@verajs/core@0.4.0/dist/vera.min.js`], ['/vendor/vera.min.js', '/old/vera.min.js'], ['https://esm.sh/@verajs/core@0.5.3', 'https://esm.sh/@verajs/core@0.4.0']]) {
    const { status, problems } = json(two(a, b));
    assert.deepEqual([problems.map(({ code, level, line, message }) => [code, level, line, message]), status],
      [[['check-two-cores', 'warning', 2, `Two copies of \`@verajs/core\` are in this import map: ${a}, ${b}. A store from one does not update a component of the other.`]], 0]);
  }
  assert.deepEqual(json({ 'index.html': mapped({ imports: { '@verajs/core': CORE, core: CORE, '@verajs/core/': `${CDN}/@verajs/core/` } }, '') }).problems, [], 'one address is one copy, and a prefix is none');

  const lock = (more) => ({ 'package-lock.json': JSON.stringify({ packages: { 'node_modules/@verajs/core': { version: '0.5.3' }, ...more } }) });
  assert.deepEqual(json(lock({})).problems, []);
  const { problems: [{ message }] } = json(lock({ 'node_modules/widget/node_modules/@verajs/core': { version: '0.4.0' } }));
  assert.match(message, /installed: node_modules\/@verajs\/core 0\.5\.3, node_modules\/widget\/node_modules\/@verajs\/core 0\.4\.0\./);
});

test('each app is judged alone: what its nearest package.json holds, or the folder where there is none', () => {
  const files = { 'a/app.js': "import { wire } from '@verajs/inserts';", 'b/app.js': "import '@verajs/core';" };
  assert.equal(json(files).problems.length, 1, 'one folder with no package.json is one app');
  assert.deepEqual(json({ ...files, 'a/package.json': '{}', 'b/package.json': '{}' }).problems, [], 'two apps');
  assert.equal(json({ ...files, 'package.json': '{}', 'b/deep/package.json': '{}', 'b/deep/x.js': '' }).problems.length, 1, 'the nearest, and not one below');
});

test('a bundle of ours is known by its file, core\'s own included, and an app\'s vera-something.js is not one', () => {
  assert.deepEqual(json({ 'index.html': load('./vendor/vera.min.js') }).packages, ['@verajs/core']);
  assert.deepEqual(json({ 'index.html': load('./vera-shop.js') + load('./my-vera.min.js') }).packages, []);
});

test('a folder that may not be read is listed, and the rest is still checked', (t) => {
  const root = folder({ 'app.js': WRONG, 'shut/b.js': WRONG });
  const shut = join(root, 'shut');
  const lock = (deny) => process.platform === 'win32' ? spawnSync('icacls', [shut, deny ? '/deny' : '/remove:d', deny ? '*S-1-1-0:(RX)' : '*S-1-1-0']) : chmodSync(shut, deny ? 0 : 0o755);
  lock(true);
  t.after(() => lock(false));
  let isOpen = true;
  try { readdirSync(shut); } catch { isOpen = false; }
  if (isOpen) return t.skip('this user reads every folder');
  const { status, stdout } = command(PACKAGE, [root, '--json']);
  const { problems, notRead } = JSON.parse(stdout);
  assert.deepEqual([problems.length, status], [1, 1]);
  assert.deepEqual(notRead.map(({ file }) => file), ['shut/']);
  assert.match(notRead[0].why, /^it may not be read: E[A-Z]+$/);
});

test('a script whose type is a name every object has is not a module', () => {
  assert.deepEqual(json({ 'index.html': `<script type="constructor">not js (</script>${load('vera.min.js')}` }).notRead, []);
});

test('a page whose component draws with core, where nothing it loads wires a renderer, is a warning at the init', () => {
  const imports = { '@verajs/core': CORE, '@verajs/renderer': RENDERER };
  const card = "import { html, init } from '@verajs/core';\ncustomElements.define('x-card', class extends HTMLElement {\n  connectedCallback() { init(this, () => () => html`hi`); }\n});";
  const page = (rest = '', script = load('card.js')) => mapped({ imports }, script + rest);
  const inline = (text) => `<script type="module">${text}</script>`;
  const { problems, status } = json({ 'index.html': page(), 'card.js': card });
  assert.deepEqual([problems.map(({ code, file, line, message }) => [code, file, line, message]), status],
    [[['check-no-renderer', 'card.js', 3, 'This component draws with `html`, and nothing index.html loads imports `wire`, so nothing puts it on the page.']], 0]);
  assert.deepEqual(json({ 'index.html': page(), 'card.js': "import { define, html } from '@verajs/core';\ndefine({ tag: 'x-card' }, () => () => html`hi`);" }).problems.map(({ code, line }) => [code, line]), [['check-no-renderer', 2]], 'define draws the same way');
  /** Wired, with something else alone: nothing here is a renderer. */
  const others = { ...imports, '@verajs/router': `${CDN}/@verajs/router/dist/vera-router.min.js`, '@verajs/store': `${CDN}/@verajs/store/dist/vera-store.min.js` };
  const wired = (text) => json({ 'index.html': mapped({ imports: others }, inline(text) + load('card.js')), 'card.js': card }).problems;
  for (const text of [
    "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router]);",
    "import { wire as add } from '@verajs/core'; import { router } from '@verajs/router'; import { store as kept } from '@verajs/store'; add([router, kept]); add(([router]));",
    "import { wire } from '@verajs/core'; wire([]);",
    "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; import { store } from '@verajs/store'; wire([router({ animate: () => own(), ...more }), store()]);",
  ]) assert.deepEqual(wired(text).map(({ code, file, line, message }) => [code, file, line, message]),
    [['check-no-renderer', 'card.js', 3, 'This component draws with `html`, and nothing index.html loads gives `wire` a renderer, so nothing puts it on the page.']], text);
  assert.deepEqual(json({ 'index.html': mapped({ imports: others }, '<x-card></x-card>' + load('main.js')), 'main.js': "import './card.js';\nimport { wire } from '@verajs/core';\nimport { router } from '@verajs/router';\nwire([router]);", 'card.js': card }).problems.map(({ code }) => code), ['check-no-renderer'], 'its order is not reported as well');
  /** A folder each of one site, so one run reads them all; the first is the control. */
  const quiet = [
    ['CONTROL', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router]);"],
    ['a text', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire(['router']);"],
    ['a call given a name', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router(options)]);"],
    ['a call given a spread', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router({}, ...rest)]);"],
    ['a call given what a call answers', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router(own())]);"],
    ['a call of a call', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router({})({})]);"],
    ['a call of the app\'s own', "import { wire } from '@verajs/core'; import { own } from './own.js'; wire([own({})]);", { 'own.js': 'export const own = () => ({});' }],
    ['a name of the module', "import { wire } from '@verajs/core'; const own = {}; wire([own]);"],
    ['a name of the app, which may be a renderer', "import { wire } from '@verajs/core'; import { own } from './own.js'; wire([own]);", { 'own.js': 'export const own = {};' }],
    ['a spread', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router, ...more]);"],
    ['a list', "import { wire } from '@verajs/core'; wire(list);"],
    ['one of two calls', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router]); wire(list);"],
    ['a member of a namespace', "import { wire } from '@verajs/core'; import * as all from '@verajs/router'; wire([all]);"],
    ['wire passed on', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router]); start(wire);"],
    ['wire exported', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router]); export { wire };"],
    ['wire declared again', "import { wire } from '@verajs/core'; import { router } from '@verajs/router'; const start = (wire) => wire([router]);"],
    ['core whole', "import * as core from '@verajs/core'; import { router } from '@verajs/router'; core.wire([router]);"],
    ['core whole beside it', "import { wire } from '@verajs/core'; import * as core from '@verajs/core'; import { router } from '@verajs/router'; wire([router]); start(core);"],
    ['another module that could', "import './more.js'; import { wire } from '@verajs/core'; import { router } from '@verajs/router'; wire([router]);", { 'more.js': "import { wire } from '@verajs/core'; export const go = (list) => wire(list);" }],
  ];
  const site = Object.fromEntries(quiet.flatMap(([what, text, files]) => Object.entries({ 'index.html': mapped({ imports: others }, inline(text) + load('card.js')), 'card.js': card, ...files }).map(([file, each]) => [`${what}/${file}`, each])));
  assert.deepEqual(json(site).problems.map(({ code, file }) => [code, file]), [['check-no-renderer', 'CONTROL/card.js']]);
  /** Each could wire one, or was not read: nothing is said. */
  for (const [what, files] of Object.entries({
    'it is wired': { 'index.html': page(inline("import { wire } from '@verajs/core'; import { renderer } from '@verajs/renderer'; wire([renderer]);")) },
    'wired by a module of a module': { 'index.html': page(load('main.js')), 'main.js': "import './wiring.js';", 'wiring.js': "import * as core from '@verajs/core'; core.wire([]);" },
    'a renderer imported, and perhaps used some other way': { 'index.html': page(inline("import { renderer } from '@verajs/renderer'; start(renderer);")) },
    'a component package': { 'index.html': mapped({ imports: { ...imports, '@vera-components/badge': `${CDN}/@vera-components/badge/dist/vera-badge.min.js` } }, load('card.js') + inline("import '@vera-components/badge';")) },
    'a module that is not here': { 'index.html': page(load('/elsewhere.js')) },
    'a module that does not parse': { 'index.html': page(inline('let let = ;')) },
    'a computed import()': { 'index.html': page(inline("const at = './wiring.js'; import(at);")) },
    'a script that is no module': { 'index.html': page('<script src="old.js"></script>') },
    'an import() in one': { 'index.html': page("<script>import('./wiring.js')</script>") },
    'no template of core\'s': { 'index.html': page(), 'card.js': "import { init } from '@verajs/core'; init(null, () => null);" },
    'nothing defined with init': { 'index.html': page(), 'card.js': "import { html } from '@verajs/core'; export const row = html`a`;" },
  })) assert.deepEqual(json({ 'card.js': card, ...files }).problems, [], what);
});

test('an option a call does not have is an error at the option, with the ones it has; init\'s old second argument too', () => {
  const packages = Object.fromEntries(['core', 'router', 'renderer'].map((name) => [`node_modules/@verajs/${name}`, { version: KNOWN[`@verajs/${name}`].version }]));
  const { problems, status } = json({ 'package-lock.json': JSON.stringify({ packages }), 'app.ts': "import { init } from '@verajs/core';\nimport { initRouter as start } from '@verajs/router';\nimport { slots } from '@verajs/renderer/slots';\nstart(el, { view: 'main',\n  routes: [] } as never);\nslots({ observe: 'eager' });\ninit(this, { mode: 'open' });" });
  assert.deepEqual(problems.map(({ code, line, column, subject }) => [code, line, column, subject]).sort(), [['check-old-init', 7, 12, 'init'], ['check-unknown-option', 5, 3, 'routes'], ['check-unknown-option', 6, 9, 'observe']]);
  const { message, fix } = problems.find(({ subject }) => subject === 'routes');
  assert.deepEqual([message, fix, status], ['`routes` is not an option of `initRouter`, so it is ignored.', 'The options are `view`, `focusView`, `handleInitial`, `hashChangeFunction`, `pushHash`, `scrollBehavior`.', 1]);
});

test('what is right, or cannot be seen, is no unknown option', () => {
  for (const [what, text] of Object.entries({
    'every option there is': "import { router, initRouter } from '@verajs/router'; import { remote } from '@verajs/directives/remote'; router({ animate: true, 'base': '/a' }); initRouter(el, { view: 'a', focusView: true }); remote({ allowedOrigins: [] });",
    'a spread and a computed key': "import { router } from '@verajs/router'; router({ ...rest, [key]: 1 });",
    'a variable': "import { router } from '@verajs/router'; const options = { animated: true }; router(options);",
    'a name of the app\'s own': "import { router } from '@verajs/router'; const start = (router) => router({ animated: true });",
    'a name every object has': "import { constructor as c } from '@verajs/router'; c({ animated: true });",
    "init's new form": "import { init } from '@verajs/core'; init({ host: this, shadow: 'open' }, () => {}); init(this, setup);",
  })) assert.deepEqual(json({ 'app.js': text }).problems, [], what);
});

test('another installed version is not judged by this one\'s options', () => {
  const text = "import { router } from '@verajs/router'; import { init } from '@verajs/core'; router({ animated: true }); router({ other: 1 }); init(this, { mode: 'open' });";
  const at = (router, core) => json({ 'app.js': text, 'package-lock.json': JSON.stringify({ packages: { 'node_modules/@verajs/router': { version: router }, 'node_modules/@verajs/core': { version: core } } }) });
  assert.deepEqual(at(KNOWN['@verajs/router'].version, '0.4.0').problems.map(({ code }) => code).sort(), ['check-old-init', 'check-unknown-option', 'check-unknown-option']);
  const old = at('0.0.1', '0.3.2');
  assert.deepEqual([old.problems, old.notRead.map(({ why }) => why)], [[], [`the options of @verajs/router@0.0.1, and this check knows ${KNOWN['@verajs/router'].version}`]]);
});

test('an option is an error where the version is said, by the map or by what is installed, and a warning where nothing says it', () => {
  const { version } = KNOWN['@verajs/router'];
  const app = "import { router } from '@verajs/router'; import { init } from '@verajs/core'; router({ animated: true }); init(this, { mode: 'open' });";
  const page = (at) => mapped({ imports: { '@verajs/core': `${CDN}/@verajs/core${at && `@${KNOWN['@verajs/core'].version}`}/dist/vera.min.js`, '@verajs/router': `${CDN}/@verajs/router${at}/dist/vera-router.min.js` } }, load('app.js'));
  const installed = Object.fromEntries(['core', 'router'].map((name) => [`node_modules/@verajs/${name}/package.json`, JSON.stringify({ version: KNOWN[`@verajs/${name}`].version })]));
  for (const [what, files, level, status] of [
    ['the map names it', { 'index.html': page(`@${version}`) }, 'error', 1],
    ['the map names its minor', { 'index.html': page(`@^${version.split('.').slice(0, 2).join('.')}`) }, 'error', 1],
    ['installed by pnpm', { 'pnpm-lock.yaml': '', ...installed }, 'error', 1],
    ['the map names none', { 'index.html': page('') }, 'warning', 0],
    ['a pnpm lockfile and nothing installed', { 'pnpm-lock.yaml': "lockfileVersion: '9.0'" }, 'warning', 0],
  ]) {
    const report = json({ 'app.js': app, ...files });
    assert.deepEqual([report.problems.map((each) => [each.code, each.level]).sort(), report.status], [[['check-old-init', level], ['check-unknown-option', level]], status], what);
    assert.equal(report.problems.some(({ message }) => message.includes(`in @verajs/router@${version}, the version read against,`)), level === 'warning', what);
  }
  const other = json({ 'app.js': app, 'index.html': page('@9.1.0') });
  assert.deepEqual([other.problems.map(({ code }) => code), other.notRead.map(({ why }) => why)], [['check-old-init'], ['the options of', 'it loads'].map((what) => `${what} @verajs/router@9.1.0, and this check knows ${version}`)], 'the map names another');
});

test('an address that names no file here is said, a wrong root and a lone percent included, and the other pages are still checked', () => {
  const imports = { '@verajs/core': CORE };
  const { problems, notRead, status } = json({ 'a.html': mapped({ imports }, load('./100%.js') + load('/gone.js')), 'b.html': mapped({ imports }, load('b.js')), 'b.js': "import '@verajs/router';" });
  assert.deepEqual([problems.map(({ file, subject }) => [file, subject]), status], [[['b.html', '@verajs/router']], 1]);
  assert.deepEqual(notRead.map(({ file, why }) => [file, why]), ['/100%.js', '/gone.js'].map((path) => ['a.html', `it loads ${path}, which was not found here or could not be read`]));
});

test("an option a wired module adds to init or define is not named, and effect's misspelled one is", () => {
  const app = "import { define, effect, init } from '@verajs/core';\ninit({ host, styles }, () => () => '');\ndefine({ tag: 'x-a', observeSlots: 'lazy' }, () => () => '');\neffect(() => {}, { timming: 'sync' });";
  const { problems } = json({ 'index.html': mapped({ imports: { '@verajs/core': CORE } }, load('app.js')), 'app.js': app });
  assert.deepEqual(problems.map(({ code, subject, line }) => [code, subject, line]), [['check-unknown-option', 'timming', 4]]);
});

test('a folder named with # or ? is read as any other', () => {
  for (const name of ['x#y', 'x%20y', 'é 1', ...(process.platform === 'win32' ? [] : ['x?y'])])
    assert.deepEqual(json({ [`b/${name}/index.html`]: mapped({ imports: { '@verajs/core': CORE } }, load('app.js')), [`b/${name}/app.js`]: "import '@verajs/router';" }).problems.map(({ subject }) => subject), ['@verajs/router'], name);
});

test('the build knows every public package: its version, what its bundles import, and its options', () => {
  const known = JSON.parse(readFileSync(join(PACKAGE, 'dist/known.json'), 'utf8'));
  assert.ok(Object.keys(known).length >= 90, `${Object.keys(known).length} packages`);
  const { version } = JSON.parse(readFileSync(join(PACKAGE, '../store/package.json'), 'utf8'));
  assert.deepEqual([known['@verajs/store'].version, known['@verajs/store'].files['vera-store-resource.min.js']], [version, ['@verajs/core']]);
  assert.deepEqual(known['@verajs/router'].calls.router, { argument: 0, options: ['animate', 'base'] });
  /** `init` and `define` also take what a wired module adds, `styles` for one, so no list says which key is wrong. */
  assert.deepEqual(Object.keys(known['@verajs/core'].calls).sort(), ['effect', 'signal']);
});

/** Every name a page of select or date-picker needs, each at its own bundle. */
const all = { imports: Object.fromEntries(Object.entries(KNOWN).flatMap(([name, { files }]) => Object.keys(files).filter((file) => file.endsWith('.min.js')).map((file) => {
  const short = name.split('/')[1];
  const entry = file.slice(0, -'.min.js'.length).replace(new RegExp(`^vera-?(?:${short})?-?`), '');
  return [entry ? `${name}/${entry}` : name, `${CDN}/${name}/dist/${file}`];
}))) };
const WIRE = "import { wire } from '@verajs/core';\nimport { renderer } from '@verajs/renderer';\n";
const inline = (text) => `<script type="module">\n${text}</script>`;

test('a component imported above wire(), with its tag already in the page, is a warning at the import', () => {
  const card = "import { html, init } from '@verajs/core';\ncustomElements.define('x-card', class extends HTMLElement { connectedCallback() { init(this, () => () => html`hi`); } });";
  for (const [what, files, tag, file, line] of [
    ['a component of ours', { 'index.html': mapped(all, `<vera-select></vera-select>${inline(`${WIRE}import '@vera-components/select';\nwire([renderer]);`)}`) }, 'vera-select', 'index.html', 6],
    ['one another brings', { 'index.html': mapped(all, `<vera-calendar></vera-calendar>${inline(`import '@vera-components/date-picker';\n${WIRE}wire([renderer]);`)}`) }, 'vera-calendar', 'index.html', 4],
    ["the app's own, in a module of a module", { 'index.html': mapped(all, `<X-Card></X-Card>${load('main.js')}`), 'main.js': `${WIRE}import './parts.js';\nwire([renderer]);`, 'parts.js': "\nimport './card.js';", 'card.js': card }, 'x-card', 'parts.js', 2],
    ['in a script before the one that wires', { 'index.html': mapped(all, `<x-card></x-card>${load('card.js')}${inline(`${WIRE}wire([renderer]);`)}`), 'card.js': card }, 'x-card', 'card.js', 1],
  ]) {
    const { problems, status, notRead } = json(files);
    assert.deepEqual([problems.map((each) => [each.code, each.level, each.subject, each.file, each.line]), notRead, status], [[['check-wire-order', 'warning', tag, file, line]], [], 0], what);
  }
});

test('a component that draws in time, or needs no renderer, is not reported', () => {
  const page = (body, text, rest = {}) => ({ 'index.html': mapped(all, body + inline(text)), 'wire.js': `${WIRE}wire([renderer]);`, ...rest });
  const select = `${WIRE}import '@vera-components/select';\nwire([renderer]);`;
  const TAG = '<vera-select></vera-select>';
  for (const [what, files] of Object.entries({
    'the wiring in a module of its own, first': page(TAG, "import './wire.js';\nimport '@vera-components/select';"),
    'await import() after wire': page(TAG, `${WIRE}wire([renderer]);\nawait import('@vera-components/select');`),
    'a tag that is not in the page': page('', select),
    'a tag in a template': page(`<template>${TAG}</template>`, select),
    'a tag the server drew': page('<vera-select><template shadowrootmode="open"></template></vera-select>', select),
    'a component with no template of core\'s': page('<vera-button></vera-button><vera-input></vera-input>', `${WIRE}import '@vera-components/button';\nimport '@vera-components/input';\nwire([renderer]);`),
    'a module before it that loads something later': page(TAG, "import './early.js';\nimport '@vera-components/select';\nimport './wire.js';", { 'early.js': "await import('./wire.js');" }),
    'an async module': { ...page(TAG, select), 'index.html': mapped(all, TAG + inline(select).replace('<script ', '<script async ')) },
  })) assert.deepEqual(json(files).problems, [], what);
});

test('a map this cannot see is said, not guessed at', () => {
  for (const [page, why] of [
    [mapped('{ "imports": { "@verajs/core": "{{ core_url }}" } }', load('a.js')), 'a server fills in its import map'],
    ["<script>const map = document.createElement('script'); map.type = 'importmap';</script>", 'a script writes its import map'],
  ]) {
    const { problems, notRead } = json({ 'index.html': page, 'a.js': "import '@verajs/router';" });
    assert.deepEqual([problems, notRead.map((each) => each.why)], [[], [why]]);
  }
});

test('without the parser it reads the pages and the lockfile, says what it did not read and the command that adds it', () => {
  const home = join(temporary, 'no-parser');
  cpSync(PACKAGE, home, { recursive: true, filter: (path) => !/[\\/](?:node_modules|src)$/.test(path) });
  const lockfile = JSON.stringify({ lockfileVersion: 3, packages: { 'node_modules/@verajs/core': { version: '0.5.3' } } });
  const modules = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`m${n}.js`, WRONG]));
  const { status, stdout, stderr } = command(home, [folder({ 'index.html': PAGE, 'package-lock.json': lockfile, ...modules })]);
  assert.equal(stderr, '');
  assert.equal(stdout, '0 errors, 0 warnings. Read: 1 page, package-lock.json. Not read: m1.js:1, m2.js:1, m3.js:1, m4.js:1, m5.js:1 and 2 more (reading source takes @babel/parser: npm install --save-dev @babel/parser).\n');
  assert.equal(status, 0, 'a missing parser is no error');
  const alone = command(home, [folder({ 'app.js': WRONG })]);
  assert.equal(alone.status, 2, 'and where it leaves nothing read, no answer');
  assert.match(alone.stdout, /No answer: no page or module could be read\./);
});

test('it reads the same with parser 7 as with parser 8, since the peer range promises both', () => {
  /** The command beside one parser: the package asked for by name, or the older one, installed as `babel-parser-7`. */
  const beside = (name, major) => {
    const parser = dirname(createRequire(import.meta.url).resolve(`${name}/package.json`));
    assert.match(JSON.parse(readFileSync(join(parser, 'package.json'), 'utf8')).version, major, 'CONTROL: the version meant');
    const home = join(temporary, name.replace(/\W/g, '-'));
    cpSync(PACKAGE, home, { recursive: true, filter: (path) => !/[\\/](?:node_modules|src)$/.test(path) });
    mkdirSync(join(home, 'node_modules/@babel'), { recursive: true });
    symlinkSync(parser, join(home, 'node_modules/@babel/parser'), 'junction');
    return home;
  };
  const homes = [beside('@babel/parser', /^8\./), beside('babel-parser-7', /^7\./)];
  const app = folder({
    'index.html': PAGE,
    'app.js': WRONG,
    'old.ts': "import { init } from '@verajs/core';\nclass A<T> extends HTMLElement { accessor x!: T; constructor() { super(); init(this, { mode: 'open' } as const); } }",
    'route.tsx': "import { initRouter } from '@verajs/router';\nconst seen = <b>{1}</b>;\ninitRouter(el!, ({ routes: [], ...{} }) satisfies object);",
    'decorated.ts': "import { wire } from '@verajs/inserts';\n@tag('a-b') export class B { @observed name = `${1}`; }",
    /** The one kind of node the two parsers name differently: `import()`. */
    'late.html': '<script type="importmap">{ "imports": { "@verajs/core": "/core.js" } }</script>\n<script type="module">\nimport("@verajs/router");\n</script>',
    'core.js': 'export {};',
    'broken.js': 'const = 1;',
  });
  const places = (home, where) => {
    const { status, stdout, stderr } = command(home, [where, '--json']);
    assert.equal(stderr, '');
    /** Each parser words its own complaint. */
    const { notRead, ...report } = JSON.parse(stdout);
    return { status, report, notRead: notRead.map(({ file, line }) => [file, line]) };
  };
  const [eight, seven] = homes.map((home) => places(home, app));
  assert.deepEqual(seven, eight);
  assert.deepEqual([...new Set(eight.report.problems.map(({ file }) => file))].sort(), ['app.js', 'decorated.ts', 'late.html', 'old.ts', 'route.tsx'], 'CONTROL: each file has something to find');
  assert.deepEqual(eight.notRead, [['broken.js', 1]]);
  const [ours, older] = homes.map((home) => places(home, fileURLToPath(new URL('../examples', import.meta.url))));
  assert.ok(ours.report.read.modules > 10, 'CONTROL: the examples were read');
  assert.deepEqual(older, ours);
});

test('no answer is 2: an empty folder, a folder with nothing of ours, no folder, an option it does not have', () => {
  for (const [files, why] of [[{}, "nothing of Vera's was found"], [{ 'index.html': '<p>hi</p>', 'a.js': 'let a;' }, "nothing of Vera's was found"], [{ 'a.js': "import '@verajs/core'; let let = ;" }, 'no page or module could be read']]) {
    const { status, stdout } = check(files);
    assert.equal(status, 2, why);
    assert.ok(stdout.endsWith(` No answer: ${why}.\n`), stdout);
  }
  for (const [args, why] of [[[join(temporary, 'nowhere')], /nowhere is not a folder/], [[temporary, '--fix'], /'--fix'/], [[temporary, temporary], /is a second/], [[temporary, '--root', 'nowhere'], /nowhere is not a folder/]]) {
    const { status, stdout, stderr } = command(PACKAGE, args);
    assert.deepEqual([status, stdout], [2, '']);
    assert.match(stderr, why);
  }
});

test('a module that does not parse is listed with its reason, and the others are still checked', () => {
  const { status, problems, notRead } = json({ 'bad.js': 'let let = ;', 'app.js': WRONG });
  assert.deepEqual([problems.length, status], [1, 1]);
  assert.equal(notRead.length, 1);
  assert.equal(notRead[0].file, 'bad.js');
  assert.match(notRead[0].why, /^it does not parse: ./);
});

test('installed packages, a build and minified files are left out, and a link is not followed out of the folder', () => {
  const outside = folder({ 'far.js': WRONG });
  const root = folder({ 'app.js': "import '@verajs/core';", 'node_modules/x/index.js': WRONG, 'dist/app.js': WRONG, '.cache/a.js': WRONG, 'vendor/x.min.js': WRONG, 'types.d.ts': WRONG });
  symlinkSync(outside, join(root, 'linked'), 'junction');
  const { stdout, status } = command(PACKAGE, [root]);
  assert.equal(stdout, '0 errors, 0 warnings. Read: 1 module.\n');
  assert.equal(status, 0);
  assert.equal(command(PACKAGE, [join(root, 'dist')]).status, 1, 'CONTROL: the same file is wrong when its folder is asked for');
});

/** Node's permission mode refuses a write, a child process and, where it knows one, a connection. */
test('it reads and does nothing else: no code of the app\'s runs, and nothing is written', () => {
  const throws = "throw new Error('the app ran');\n";
  const { status, stdout, stderr } = command(PACKAGE, [folder({
    'index.html': PAGE, 'app.js': throws + "import { html } from '@verajs/core';", 'vite.config.js': throws, 'package.json': '{"scripts":{"prepare":"exit 9"}}',
  })], ['--permission', '--allow-fs-read=*']);
  assert.deepEqual([stderr, status], ['', 0]);
  assert.match(stdout, /Read: 1 page, 2 modules\./);
});

test('every code the checks raise has its sentence, and every sentence is raised', async () => {
  const { PROSE } = await import('../packages/check/src/diagnostics.ts');
  const source = ['checks', 'order', 'pages', 'run'].map((name) => readFileSync(join(PACKAGE, `src/${name}.ts`), 'utf8')).join('\n');
  const raised = [...new Set([...source.matchAll(/code: '([a-z-]+)'/g)].map(([, code]) => code))];
  assert.ok(raised.length >= 8, `CONTROL: ${raised}`);
  assert.deepEqual(raised.sort(), Object.keys(PROSE).sort());
});

test('every app in examples/ has no error', () => {
  const { status, stdout } = command(PACKAGE, [fileURLToPath(new URL('../examples', import.meta.url)), '--json']);
  const { problems, read } = JSON.parse(stdout);
  assert.deepEqual(problems, []);
  assert.ok(read.pages >= 15 && read.modules >= 50, `CONTROL: ${read.pages} pages and ${read.modules} modules were read`);
  assert.equal(status, 0);
});
