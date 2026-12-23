/**
 * **The production browser pass's skip list holds** (`PRODUCTION_SKIPS` in `web-test-runner.config.mjs`): the rows it
 * leaves out are named, counted and found, so none drops out unseen. A row is skipped by its exact title, by
 * `tests/browser/production-skips.js`, which its file imports first; so each title must occur once in its own file, as
 * an `it(` title, and nowhere else the pass runs. The count is exact: adding a skip is a change made here as well.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { posix } from '../scripts/fs-path.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const { PRODUCTION_SKIPS, PRODUCTION_COMPONENTS, PRODUCTION_FILES } = await import(new URL('../web-test-runner.config.mjs', import.meta.url));
/** Exactly the development-only rows the pass skips today: each one's reason is in the config. */
const SKIPS = 16;

test('the production skip list holds exactly its declared rows, each with a reason', () => {
  assert.equal(PRODUCTION_SKIPS.length, SKIPS, 'a skip added or removed changes this count too');
  for (const { file, title, why } of PRODUCTION_SKIPS) {
    assert.ok(typeof why === 'string' && why.length > 0, `${title}: a skip says why`);
    assert.ok(file.startsWith('tests/browser/'), `${file}: a browser file`);
  }
});

test('each skipped title is a row in its own file, once, and in no other file the production pass runs', () => {
  const files = globSync(PRODUCTION_FILES, { cwd: root }).map(posix);
  const unmatched = PRODUCTION_COMPONENTS.filter((name) => !files.some((file) => file === `tests/browser/${name}.test.js` || file.startsWith(`tests/browser/${name}-`)));
  assert.deepEqual(unmatched, [], 'each name in PRODUCTION_COMPONENTS has a file: one renamed would leave the pass in silence');
  assert.ok(files.length >= 56, `CONTROL: the pass's files were found (${files.length})`);
  for (const { file, title } of PRODUCTION_SKIPS) {
    const own = readFileSync(`${root}/${file}`, 'utf8');
    assert.equal(own.split(`it('${title}'`).length - 1, 1, `${file} has the row "${title}" once`);
    for (const other of files) {
      if (other === file) continue;
      assert.ok(!readFileSync(`${root}/${other}`, 'utf8').includes(title), `${other} holds "${title}" too, which the grep would also skip`);
    }
  }
});

test('a file with a skipped row imports the skip helper first, so its rows are declared through it', () => {
  for (const file of new Set(PRODUCTION_SKIPS.map(({ file }) => file))) {
    const first = readFileSync(`${root}/${file}`, 'utf8').split('\n').find((line) => line.startsWith('import '));
    assert.equal(first, "import './production-skips.js';", `${file}: the helper is its first import`);
  }
});
