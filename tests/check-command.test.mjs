/**
 * **`vera-check`, run as a person runs it**: a real process on a folder made for the row. The parser is an optional peer, so the
 * command also runs from a copy that has none beside it.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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

test('no answer is 2: an empty folder, a folder with nothing of ours, no folder, an option it does not have', () => {
  for (const [files, why] of [[{}, "nothing of Vera's was found"], [{ 'index.html': '<p>hi</p>', 'a.js': 'let a;' }, "nothing of Vera's was found"], [{ 'a.js': "import '@verajs/core'; let let = ;" }, 'no page or module could be read']]) {
    const { status, stdout } = check(files);
    assert.equal(status, 2, why);
    assert.ok(stdout.endsWith(` No answer: ${why}.\n`), stdout);
  }
  for (const [args, why] of [[[join(temporary, 'nowhere')], /nowhere is not a folder/], [[temporary, '--fix'], /--fix is not an option/]]) {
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

test('every app in examples/ has no error', () => {
  const { status, stdout } = command(PACKAGE, [fileURLToPath(new URL('../examples', import.meta.url)), '--json']);
  const { problems, read } = JSON.parse(stdout);
  assert.deepEqual(problems, []);
  assert.ok(read.pages >= 15 && read.modules >= 50, `CONTROL: ${read.pages} pages and ${read.modules} modules were read`);
  assert.equal(status, 0);
});
