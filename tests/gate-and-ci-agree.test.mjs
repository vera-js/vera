/**
 * **`scripts/gate.mjs` and `.github/workflows/ci.yml` are two hand-maintained copies of one list.**
 *
 * They had already drifted. `scripts/build-kitchen-fixture.mjs --check` was in neither, its fixture
 * went stale, and 35 browser test files spent that time asserting against markup no server emitted.
 * Adding it to the gate would have left CI — the copy that actually blocks a merge — still not
 * running it.
 *
 * The direction that matters is gate → CI: a check somebody added locally and forgot to push into
 * the pipeline is a check that does not gate anything. The reverse is allowed, because CI does
 * things the gate has no business doing (installing browsers, refusing to publish private paths).
 *
 * `npm run x` is resolved through `package.json` before comparing, since the two files spell the
 * same command differently and neither spelling is wrong.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fsPath } from '../scripts/fs-path.mjs';

const root = fsPath(new URL('..', import.meta.url));
const scripts = JSON.parse(readFileSync(`${root}package.json`, 'utf8')).scripts;
const gateSource = readFileSync(`${root}scripts/gate.mjs`, 'utf8');
const ci = readFileSync(`${root}.github/workflows/ci.yml`, 'utf8');

/** `['name', 'cmd', ['a', 'b']]` -> `cmd a b`, for every entry in the gate's `steps` array. */
const gateSteps = [...gateSource.matchAll(/\[\s*'([^']+)',\s*'([^']+)',\s*\[([^\]]*)\]\s*\]/g)].map(
  ([, name, command, args]) => ({
    name,
    command: [command, ...[...args.matchAll(/'([^']*)'/g)].map(([, a]) => a)].join(' '),
  })
);

/** `npm run check` and `node scripts/sync-packages.mjs` are the same command spelled two ways. */
const resolve = (command) => {
  const run = /^npm run (\S+)$/.exec(command) ?? /^npm (test)$/.exec(command);
  return run && scripts[run[1]] ? scripts[run[1]] : command;
};

test('the gate has steps to compare', () => {
  assert.ok(gateSteps.length >= 8, `parsed ${gateSteps.length} steps from scripts/gate.mjs`);
  assert.ok(gateSteps.some((s) => s.name === 'browser × 3'), 'and parsed them correctly');
});

test('every gate step also runs in CI', () => {
  const missing = gateSteps.filter(({ command }) => {
    const resolved = resolve(command);
    return !ci.includes(command) && !ci.includes(resolved);
  });
  assert.deepEqual(
    missing.map((s) => `${s.name}: ${s.command}`),
    [],
    `these are checked locally and not in the pipeline that blocks a merge:\n  ` +
      `${missing.map((s) => s.command).join('\n  ')}\n` +
      `Add them to .github/workflows/ci.yml.`
  );
});

/**
 * **And the other way: every script CI runs exists** (2026-12-05). A step CI keeps after its script is retired fails on
 * CI's first run and nowhere before it, since no gate runs it: the motion fixture's `--check` stayed in a draft of
 * ci.yml after the script was gone. Each `node scripts/….mjs` it names is a file, and each `npm run …` a script.
 */
const ranBy = (text) => ({
  files: [...text.matchAll(/node (?:--[\w-]+ (?:[\w-]+ )?)*(scripts\/[\w.-]+\.mjs)/g)].map(([, path]) => path),
  npm: [...text.matchAll(/npm run ([\w:-]+)/g)].map(([, name]) => name),
});
const gone = (text) => {
  const { files, npm } = ranBy(text);
  return [...files.filter((path) => !existsSync(`${root}${path}`)), ...npm.filter((name) => !(name in scripts)).map((name) => `npm run ${name}`)];
};

test('every script CI runs exists', () => {
  const { files, npm } = ranBy(ci);
  assert.ok(files.length >= 10 && npm.length >= 5, `read ${files.length} scripts and ${npm.length} npm scripts from ci.yml`);
  assert.deepEqual(gone(ci), [], 'ci.yml runs a script that is not there');
  /** CONTROL: a retired script, and an npm script no one defines, are both named. */
  assert.deepEqual(gone(`${ci}\n      - run: node --conditions development scripts/retired-fixture.mjs --check\n      - run: npm run test:retired\n`), [
    'scripts/retired-fixture.mjs',
    'npm run test:retired',
  ]);
});
