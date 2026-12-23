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
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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

/**
 * **The one step that differs, by its flag alone**: the gate passes `--first-by-hand`, under which a package npm has never
 * seen is owed and not red, because the commit that makes it public is gated before its first publish. CI runs the same
 * check without it, so that commit pushed too early is red there, before Release tries the new name.
 */
const GATE_ONLY_FLAG = new Map([['node scripts/check-publishers.mjs --first-by-hand', 'node scripts/check-publishers.mjs']]);

test('every gate step also runs in CI', () => {
  for (const [gate, inCi] of GATE_ONLY_FLAG) {
    assert.ok(gateSteps.some(({ command }) => command === gate), `the gate runs ${gate}`);
    assert.ok(ci.split('\n').some((line) => line.trim() === `- run: ${inCi}`), `CI runs ${inCi}, with no flag`);
    assert.ok(!ci.includes('--first-by-hand'), 'and never with it');
  }
  const missing = gateSteps.filter(({ command: written }) => {
    const command = GATE_ONLY_FLAG.get(written) ?? written;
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
 * **And the other way: every script a workflow names exists** (2026-12-05). A step CI keeps after its script is retired
 * fails on CI's first run and nowhere before it, since no gate runs it: the motion fixture's `--check` stayed in a draft
 * of ci.yml after the script was gone. In release.yml it would break publishing. So every `scripts/…` path in every
 * workflow, however the command around it is spelled and in a comment too (a comment naming a retired script is
 * stale), is a file, and every `npm run …` a script.
 */
const workflows = readdirSync(`${root}.github/workflows`).filter((name) => /\.ya?ml$/.test(name));
const namedIn = (text) => ({
  /** The whole path, from where it starts (nothing path-like before it), so a nested `bench/scripts/…` is looked up there. */
  files: [...text.matchAll(/(?<![\w./-])(?:\.\/)?((?:[\w-]+\/)*scripts\/[\w./-]+\.[mc]?js)\b/g)].map(([, path]) => path),
  npm: [...text.matchAll(/npm run ([\w:-]+)/g)].map(([, name]) => name),
});
const gone = (text) => {
  const { files, npm } = namedIn(text);
  return [...files.filter((path) => !existsSync(`${root}${path}`)), ...npm.filter((name) => !(name in scripts)).map((name) => `npm run ${name}`)];
};

/**
 * The jobs of a workflow that run the node suites (`npm test`, `npm run test:prod`) from a shallow checkout. Those suites
 * read the release tags (`tests/release-invariants.test.mjs`), and `actions/checkout` fetches one commit and no tags
 * unless `fetch-depth: 0`: there every package reads as untagged. A local tree always has its tags, so no gate sees it.
 */
const shallowSuites = (workflow) => {
  const jobs = workflow.slice(workflow.indexOf('\njobs:\n')).split(/^ {2}(?=[\w-]+:\s*$)/m).slice(1);
  /** Any spelling: arguments after it, an env prefix, a line of a `run: |` block. */
  const running = jobs.filter((job) => /\bnpm (?:test|run test:prod)\b/.test(job));
  return { running: running.length, shallow: running.filter((job) => !/^\s+fetch-depth: 0\s*$/m.test(job)).map((job) => job.slice(0, job.indexOf(':'))) };
};

test('every job that runs the node suites checks out the tags', () => {
  const { running, shallow } = shallowSuites(ci);
  assert.ok(running >= 1, `found ${running} jobs running the node suites`);
  assert.deepEqual(shallow, [], 'a job runs the node suites from a checkout with no tags');
  /** CONTROL: the same workflow with every full checkout made shallow names each job that runs them. */
  assert.ok(shallowSuites(ci.replace(/^\s+fetch-depth: 0\s*$/gm, '')).shallow.includes('node'), 'CONTROL: the node job without fetch-depth 0 is named');
  /** CONTROLS: each other spelling of the suites, in a shallow job, is named too. */
  for (const run of ['- run: npm test -- --test-reporter=dot', '- run: VERA_DIST=production npm run test:prod', '- run: |\n          npm ci\n          npm test'])
    assert.deepEqual(shallowSuites(`\njobs:\n  suite:\n    steps:\n      - uses: actions/checkout@v4\n      ${run}\n`).shallow, ['suite'], `CONTROL: ${run}`);
});

test('every script a workflow names exists', () => {
  assert.ok(workflows.includes('ci.yml') && workflows.includes('release.yml'), `read ${workflows.join(', ')}`);
  const all = workflows.map((name) => readFileSync(`${root}.github/workflows/${name}`, 'utf8')).join('\n');
  const { files, npm } = namedIn(all);
  assert.ok(files.length >= 12 && npm.length >= 6, `read ${files.length} script paths and ${npm.length} npm scripts from the workflows`);
  assert.deepEqual(gone(all), [], 'a workflow names a script that is not there');
  /** CONTROLS: one retired script per way of naming it, and an npm script no one defines, each named. */
  const forms = [
    'node scripts/gone-a.mjs',
    'node --conditions development scripts/gone-b.mjs',
    'node --conditions=development scripts/gone-c.mjs',
    'VERA_DIST=production node scripts/gone-d.mjs',
    'node ./scripts/gone-e.mjs',
    'node --max-old-space-size=4096 --import ./x.mjs scripts/gone-f.mjs',
    'node scripts/sub/gone-g.mjs',
    'node scripts/gone-h.js',
    '# the retired scripts/gone-i.mjs, in a comment',
    /** A nested scripts/ is its own path: the root's scripts/gate.mjs exists, this one does not. */
    'node bench/scripts/gate.mjs',
  ];
  assert.deepEqual(
    gone(`${forms.map((form) => `      - run: ${form}`).join('\n')}\n      - run: npm run test:retired\n`),
    [
      'scripts/gone-a.mjs',
      'scripts/gone-b.mjs',
      'scripts/gone-c.mjs',
      'scripts/gone-d.mjs',
      'scripts/gone-e.mjs',
      'scripts/gone-f.mjs',
      'scripts/sub/gone-g.mjs',
      'scripts/gone-h.js',
      'scripts/gone-i.mjs',
      'bench/scripts/gate.mjs',
      'npm run test:retired',
    ],
  );
});
