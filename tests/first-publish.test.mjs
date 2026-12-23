/**
 * **`scripts/first-publish.mjs`, held offline**: a checkout made in a temporary directory, a fake registry and a fake npm.
 * Nothing here reaches the network, and no row runs the real npm. The script makes a publish that cannot be taken back, so
 * each refusal has a control: the same checkout, or the same list, without the fault, passes.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtDigest, cleanHead, clearRecord, readGate, recordGreen } from '../scripts/gate-record.mjs';
import { bindingOf, checkoutFaults, npmFault, pack, planOf, publishAll, readNew, sendAll, sentBefore, tarballDir } from '../scripts/first-publish-steps.mjs';
import { CONFIRMED_LIST, confirmedFault, readRecord } from '../scripts/publisher-verdict.mjs';

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true, maxRetries: 5 })));
const put = (root, file, text) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), typeof text === 'string' ? text : `${JSON.stringify(text, null, 2)}\n`);
};
const git = (root, ...args) =>
  execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf8' }).trim();

const OPEN = { publishConfig: { access: 'public' } };
/** `@t/old` is up through CI; `@t/form` needs `@t/date`, which needs `@t/old`; `@t/hidden` is private. In npm's order by name, form is not after date by luck: `@t/a-form`. */
const MANIFESTS = {
  old: { ...OPEN },
  date: { ...OPEN, peerDependencies: { '@t/old': '^0.1.0' } },
  'a-form': { ...OPEN, dependencies: { '@t/date': '^0.1.0', 'left-pad': '^1.0.0' } },
  hidden: { private: true },
};
/** A checkout with `manifests`, built, committed, its `origin/main` one commit behind, and a green gate recorded on it. */
const make = (manifests) => {
  const root = mkdtempSync(join(tmpdir(), 'vera-first-publish-'));
  made.push(root);
  git(root, 'init', '-q', '-b', 'main');
  put(root, 'package.json', { private: true, workspaces: ['packages/*'] });
  put(root, '.gitignore', 'dist\n');
  put(root, CONFIRMED_LIST, { about: 'the list', bindings: {} });
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'base');
  git(root, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  for (const [name, more] of Object.entries(manifests)) {
    put(root, `packages/${name}/package.json`, { name: `@t/${name}`, version: '0.1.0', ...more });
    put(root, `packages/${name}/dist/${name}.min.js`, `export const x = '${name}';\n`);
  }
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'public');
  assert.notEqual(recordGreen(root, cleanHead(root)), null, 'the gate of a clean checkout is recorded');
  return root;
};
/** The usual checkout is made once and copied: each git call is a process, a dozen for each checkout made. */
let usual;
const checkout = (manifests = MANIFESTS) => {
  if (manifests !== MANIFESTS) return make(manifests);
  usual ??= make(MANIFESTS);
  const root = mkdtempSync(join(tmpdir(), 'vera-first-publish-'));
  made.push(root);
  cpSync(usual, root, { recursive: true });
  return root;
};
const faultsOf = (root) => checkoutFaults(root, { fetch: () => {} });

const TRUSTED = { name: 'GitHub Actions', trustedPublisher: { id: 'github' } };
const BY_HAND = { name: 'someone' };
const recordOf = (version, user, integrity) => ({ 'dist-tags': { latest: version }, versions: { [version]: { _npmUser: user, dist: { integrity } } } });
const integrityOf = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`;

const BINDING = 'type: github\nid: 1\nfile: release.yml\nrepository: vera-js/vera\npermissions: publish\n';
/**
 * npm and its registry in memory. `on(args)` may answer a call itself (a failure), by returning `{ code, output }`. Every
 * call is kept in `calls`, with whether it had the terminal.
 */
const fakeNpm = (on = () => undefined) => {
  const records = new Map([['@t/old', recordOf('0.1.0', TRUSTED, 'sha512-old')]]);
  const bound = new Set();
  const calls = [];
  const waits = [];
  const npm = async (args, { show = false, cwd } = {}) => {
    calls.push(`${args.join(' ')}${show ? ' [shown]' : ''}`);
    const own = on(args, { records, bound, show });
    if (own) return own;
    if (args[0] === 'pack') {
      const { name, version } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
      writeFileSync(join(args.at(-1), `${name.slice(1).replace('/', '-')}-${version}.tgz`), `tarball of ${name}@${version}`);
    } else if (args[0] === 'publish') {
      const [, short, version] = /^t-(.+)-(\d.*)\.tgz$/.exec(basename(args[1]));
      records.set(`@t/${short}`, recordOf(version, BY_HAND, integrityOf(readFileSync(args[1]))));
    } else if (args[1] === 'github') bound.add(args[2]);
    else if (args[1] === 'list') return { code: 0, output: bound.has(args[2]) ? BINDING : 'no trusted publishers\n' };
    return { code: 0, output: '' };
  };
  return { npm, calls, waits, records, bound, read: async (name) => records.get(name) ?? null, wait: async (ms) => void waits.push(ms) };
};
/** A whole run, from the plan to the end, as the script makes it. */
const run = async (root, fake, goOn = () => assert.fail('a short list is never asked about')) => {
  const confirmed = JSON.parse(readFileSync(join(root, CONFIRMED_LIST), 'utf8')).bindings;
  const { order, faults } = await planOf(root, { read: fake.read, confirmed });
  assert.deepEqual(faults, []);
  const tarballs = new Map();
  for (const each of order) tarballs.set(each.name, await pack(root, each, tarballDir(root), fake.npm));
  const said = [];
  const ended = await publishAll(root, order, tarballs, { npm: fake.npm, read: fake.read, wait: fake.wait, day: '2026-12-23', say: (line) => said.push(line), goOn });
  return { ...ended, order: order.map((each) => `${each.action} ${each.name}`), said };
};
const confirmedIn = (root) => JSON.parse(readFileSync(join(root, CONFIRMED_LIST), 'utf8'));

test('a clean checkout on the commit its gate passed, ahead of origin/main, may publish', () => {
  assert.deepEqual(faultsOf(checkout()), []);
});

/**
 * The real `check-publishers.mjs`, with the arguments `gate.mjs` gives it, in a checkout whose packages npm has never seen:
 * a gate red there would leave no record, and the script could never run. The registry is a server on this machine.
 */
test("the gate's own publishers step is green on the commit that makes a package public, and CI's is red", async () => {
  const gate = readFileSync(new URL('../scripts/gate.mjs', import.meta.url), 'utf8');
  const step = /\['publishers', 'node', \[([^\]]*)\]\]/.exec(gate);
  assert.notEqual(step, null, 'the gate has the step');
  const [, ...flags] = [...step[1].matchAll(/'([^']*)'/g)].map(([, each]) => each);
  const script = fileURLToPath(new URL('../scripts/check-publishers.mjs', import.meta.url));
  const { records } = fakeNpm();
  const server = createServer((request, response) => {
    const found = records.get(decodeURIComponent(request.url.slice(1)));
    response.writeHead(found ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(found ?? {}));
  });
  await new Promise((up) => server.listen(0, '127.0.0.1', up));
  try {
    const root = checkout();
    clearRecord(root);
    const env = { ...process.env, VERA_NPM_REGISTRY: `http://127.0.0.1:${server.address().port}` };
    const check = (args) => new Promise((ended) => execFile(process.execPath, [script, ...args], { cwd: root, env }, (error, stdout, stderr) => ended({ code: error?.code ?? 0, output: stdout + stderr })));
    const [local, inCi] = await Promise.all([check(flags), check([])]);
    assert.equal(local.code, 0, local.output);
    assert.match(local.output, /… @t\/a-form was never published/);
    assert.match(local.output, /3 public packages read; 2 to publish, 2 of them by hand first, 0 that cannot/);
    assert.equal(inCi.code, 1, 'CI, with no flag, stops the same commit');
    recordGreen(root, cleanHead(root));
    assert.deepEqual(faultsOf(root), [], 'so its record is there for the script');
  } finally {
    server.close();
  }
});

test('a changed, staged or untracked file refuses; the confirmed list this script writes does not', () => {
  const root = checkout();
  put(root, CONFIRMED_LIST, { about: 'the list', bindings: { x: 1 } });
  assert.deepEqual(faultsOf(root), [], 'CONTROL: a run that stopped halfway leaves the list changed');
  put(root, 'packages/date/README.md', 'new');
  assert.deepEqual(faultsOf(root), ['the tree has changes: packages/date/README.md']);
});

test('origin/main moved past HEAD refuses', () => {
  const root = checkout();
  const head = git(root, 'rev-parse', 'HEAD');
  const other = git(root, 'commit-tree', 'origin/main^{tree}', '-p', 'origin/main', '-m', 'someone else');
  git(root, 'update-ref', 'refs/remotes/origin/main', other);
  assert.deepEqual(faultsOf(root), ['origin/main has commits HEAD does not: rebase, and gate again']);
  git(root, 'update-ref', 'refs/remotes/origin/main', head);
  assert.deepEqual(faultsOf(root), [], 'CONTROL: origin/main at HEAD');
});

test('origin/main is fetched, and a fetch that fails refuses', () => {
  const root = checkout();
  let fetched = 0;
  assert.deepEqual(checkoutFaults(root, { fetch: () => void fetched++ }), []);
  assert.equal(fetched, 1);
  /** This checkout has no remote, so the script's own fetch fails here, with no network asked. */
  const [fault, ...more] = checkoutFaults(root);
  assert.match(fault, /^origin\/main could not be fetched/);
  assert.deepEqual(more, []);
});

test('a commit no gate passed refuses: none recorded, or one on another commit', () => {
  const root = checkout();
  const gated = git(root, 'rev-parse', 'HEAD');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'after the gate');
  assert.deepEqual(faultsOf(root), [`the last green gate here was on ${gated.slice(0, 9)}, and HEAD is ${git(root, 'rev-parse', 'HEAD').slice(0, 9)}`]);
  clearRecord(root);
  assert.deepEqual(faultsOf(root), ['no green gate is recorded in this checkout: run node scripts/gate.mjs on this commit']);
});

test('a dist/ built again with other bytes since the gate refuses, and names its package', () => {
  const root = checkout();
  put(root, 'packages/date/dist/date.min.js', 'export const x = 1;\n');
  put(root, 'packages/hidden/dist/hidden.min.js', 'a private package is not published, so its bytes are not asked about\n');
  assert.deepEqual(faultsOf(root), ['@t/date: its dist/ is not the one the gate passed']);
  rmSync(join(root, 'packages/date/dist'), { recursive: true });
  assert.deepEqual(faultsOf(root), ['@t/date: its dist/ is not the one the gate passed'], 'and with none at all');
});

test('a public package that builds nothing passes, and refuses once it has a dist/ the gate did not see', () => {
  const root = checkout();
  rmSync(join(root, 'packages/old/dist'), { recursive: true });
  assert.deepEqual(faultsOf(root), ['@t/old: its dist/ is not the one the gate passed'], 'CONTROL: the gate saw one');
  recordGreen(root, cleanHead(root));
  assert.equal(readGate(root).built['packages/old'], null, 'CONTROL: recorded with none');
  assert.deepEqual(faultsOf(root), []);
  put(root, 'packages/old/dist/old.min.js', 'export const x = 1;\n');
  assert.deepEqual(faultsOf(root), ['@t/old: its dist/ is not the one the gate passed']);
});

test('a gate on a changed tree, or one whose commit moved while it ran, records nothing', () => {
  const root = checkout();
  clearRecord(root);
  const began = cleanHead(root);
  put(root, 'packages/date/README.md', 'new');
  assert.equal(cleanHead(root), null);
  assert.equal(recordGreen(root, cleanHead(root)), null, 'it began on a changed tree');
  assert.equal(recordGreen(root, began), null, 'it ended on one');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'while the gate ran');
  assert.equal(recordGreen(root, began), null, 'the commit moved');
  assert.equal(readGate(root), null);
  assert.equal(recordGreen(root, cleanHead(root)), git(root, 'rev-parse', 'HEAD'), 'CONTROL');
});

test('a digest reads names and bytes', () => {
  const root = checkout();
  const dir = join(root, 'packages/date');
  const was = builtDigest(dir);
  put(dir, 'dist/more/x.js', '');
  const more = builtDigest(dir);
  assert.notEqual(more, was, 'one more file, empty');
  rmSync(join(dir, 'dist/more'), { recursive: true });
  assert.equal(builtDigest(dir), was, 'CONTROL: the same files again');
  rmSync(join(dir, 'dist'), { recursive: true });
  assert.equal(builtDigest(dir), null);
});

test('npm older than 11.15 refuses', () => {
  for (const version of ['11.14.9', '10.99.0']) assert.match(npmFault(version), /older than 11\.15/);
  for (const version of ['11.15.0', '11.20.0\n', '12.0.0']) assert.equal(npmFault(version), undefined);
});

test('the list: what npm has never seen, each after what it needs, and nothing private or published', async () => {
  const { order, faults } = await planOf(checkout(), { read: fakeNpm().read, confirmed: {} });
  assert.deepEqual(faults, []);
  assert.deepEqual(order.map((each) => each.name), ['@t/date', '@t/a-form'], 'by name alone a-form would be first');
});

test('the list refuses a package with no public access or with provenance, a need that is private here or not on npm, and a cycle', async () => {
  const of = async (manifests) => (await planOf(checkout(manifests), { read: fakeNpm().read, confirmed: {} })).faults;
  assert.deepEqual(await of({ ...MANIFESTS, date: { peerDependencies: { '@t/old': '^0.1.0' } } }), ['@t/date: its manifest has no "publishConfig": { "access": "public" }']);
  assert.deepEqual(await of({ ...MANIFESTS, date: { publishConfig: { access: 'public', provenance: true } } }), ['@t/date: its manifest asks for provenance, which a publish by hand cannot give']);
  assert.deepEqual(await of({ ...MANIFESTS, date: { ...OPEN, dependencies: { '@t/hidden': '^0.1.0' } } }), ['@t/date needs @t/hidden, which is private here']);
  assert.deepEqual(await of({ ...MANIFESTS, old: { ...OPEN, version: '0.2.0' } }), ['@t/date needs @t/old@0.2.0, which is not on npm']);
  assert.deepEqual(await of({ ...MANIFESTS, date: { ...OPEN, dependencies: { '@t/a-form': '^0.1.0' } } }), ['a cycle: @t/a-form needs @t/date needs @t/a-form']);
});

test('a whole run: each package published, read back, bound and entered, one after another', async () => {
  const root = checkout();
  const fake = fakeNpm();
  const ended = await run(root, fake);
  assert.deepEqual(ended.order, ['publish @t/date', 'publish @t/a-form']);
  assert.deepEqual([ended.done, ended.left, ended.failed], [['@t/date', '@t/a-form'], [], undefined]);
  const steps = fake.calls.filter((call) => !call.startsWith('pack')).map((call) => call.replace(/^publish \S+?([^\\/ ]+\.tgz)/, 'publish $1'));
  const each = (name, short) => [
    `publish t-${short}-0.1.0.tgz --access public --ignore-scripts [shown]`,
    `trust list ${name}`,
    `trust github ${name} --file release.yml --repo vera-js/vera --allow-publish -y [shown]`,
    `trust list ${name}`,
  ];
  assert.deepEqual(steps, [...each('@t/date', 'date'), ...each('@t/a-form', 'a-form')]);
  const { about, bindings } = confirmedIn(root);
  assert.equal(about, 'the list', 'what the list says of itself is kept');
  assert.deepEqual(Object.keys(bindings), ['@t/a-form', '@t/date']);
  for (const binding of Object.values(bindings)) assert.equal(confirmedFault(binding), undefined);
  assert.deepEqual(faultsOf(root), [], 'and the checkout still passes: only the list changed');
  assert.deepEqual((await run(root, fake)).order, [], 'run again, nothing is left');
});

test('a failure in the middle stops there, says whether the registry has it, and a second run takes up the rest', async () => {
  const root = checkout();
  let broken = true;
  const fake = fakeNpm((args) => (broken && args[0] === 'publish' && args[1].includes('a-form') ? { code: 1, output: 'npm error network' } : undefined));
  const first = await run(root, fake);
  assert.deepEqual([first.done, first.failed, first.left], [['@t/date'], '@t/a-form', ['@t/a-form']]);
  assert.equal(first.why, '@t/a-form: npm publish failed, and the registry does not have it');
  assert.deepEqual(Object.keys(confirmedIn(root).bindings), ['@t/date'], 'what is done is entered already');
  broken = false;
  const second = await run(root, fake);
  assert.deepEqual([second.order, second.done], [['publish @t/a-form'], ['@t/a-form']]);
});

/** Six packages in a row of needs, so their order is one. */
const SIX = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((name, i, all) => [name, { ...OPEN, ...(i ? { dependencies: { [`@t/${all[i - 1]}`]: '^0.1.0' } } : {}) }]));
test('after four it shows what npm holds for them and asks; a yes goes on to the end, asked once', async () => {
  const fake = fakeNpm();
  const asked = [];
  const ended = await run(checkout(SIX), fake, async (left) => {
    asked.push([left, fake.calls.filter((call) => call.startsWith('publish')).length, fake.bound.size]);
    return true;
  });
  assert.deepEqual(asked, [[2, 4, 4]], 'two are left, four are up and bound');
  assert.deepEqual([ended.done.length, ended.left, ended.stopped], [6, [], undefined]);
  const shown = ended.said.filter((line) => line.includes('https://www.npmjs.com/package/'));
  assert.deepEqual(shown.map((line) => line.split(':')[0]), ['@t/a@0.1.0', '@t/b@0.1.0', '@t/c@0.1.0', '@t/d@0.1.0']);
});

test('a no after four stops with nothing half done, and a second run takes up the other two', async () => {
  const root = checkout(SIX);
  const fake = fakeNpm();
  const ended = await run(root, fake, async () => false);
  assert.deepEqual([ended.done, ended.left, ended.stopped, ended.failed], [['@t/a', '@t/b', '@t/c', '@t/d'], ['@t/e', '@t/f'], true, undefined]);
  assert.equal(fake.calls.filter((call) => call.startsWith('publish')).length, 4);
  assert.equal(Object.keys(confirmedIn(root).bindings).length, 4);
  assert.deepEqual(faultsOf(root), [], 'the checkout may still publish');
  const second = await run(root, fake);
  assert.deepEqual([second.order, second.done], [['publish @t/e', 'publish @t/f'], ['@t/e', '@t/f']]);
});

test('a limit stops the run at once: the refused publish is not tried again', async () => {
  const fake = fakeNpm((args) => (args[0] === 'publish' ? { code: 1, output: 'npm error code E429\nnpm error 429 Too Many Requests' } : undefined));
  const ended = await run(checkout(), fake);
  assert.deepEqual([ended.done, ended.failed], [[], '@t/date']);
  assert.match(ended.why, /refused it for a limit\. Run this again later/);
  assert.equal(fake.calls.filter((call) => call.startsWith('publish')).length, 1);
});

test('published and then not bound: a second run binds it and does not publish it again', async () => {
  const root = checkout();
  let broken = true;
  const fake = fakeNpm((args) => (broken && args[1] === 'github' ? { code: 1, output: 'npm error' } : undefined));
  const first = await run(root, fake);
  assert.match(first.why, /@t\/date: it is on npm, and npm trust github failed\. Run this again to bind it/);
  broken = false;
  const second = await run(root, fake);
  assert.deepEqual(second.order, ['bind @t/date', 'publish @t/a-form']);
  assert.deepEqual(second.done, ['@t/date', '@t/a-form']);
  assert.equal(fake.calls.filter((call) => /^publish .*t-date-/.test(call)).length, 1);
});

test('a binding that is there already is read, not made again', async () => {
  const root = checkout();
  const fake = fakeNpm();
  fake.bound.add('@t/date');
  assert.equal((await run(root, fake)).failed, undefined);
  assert.equal(fake.calls.filter((call) => call.startsWith('trust github @t/date')).length, 0);
  assert.equal(fake.calls.filter((call) => call.startsWith('trust github @t/a-form')).length, 1, 'CONTROL');
});

test('other bytes on the registry than were packed: stopped, and not bound', async () => {
  const root = checkout();
  const fake = fakeNpm((args, { records }) => {
    if (args[0] !== 'publish') return undefined;
    records.set('@t/date', recordOf('0.1.0', BY_HAND, 'sha512-other'));
    return { code: 0, output: '' };
  });
  const ended = await run(root, fake);
  assert.match(ended.why, /the registry holds sha512-other, and this tree packs sha512-.*Not bound/);
  assert.deepEqual(fake.calls.filter((call) => call.startsWith('trust')), []);
  assert.deepEqual(confirmedIn(root).bindings, {});
});

test('a registry slow to show a publish is read again, and one that never does stops the run', async () => {
  const root = checkout();
  let hidden = 3;
  const slow = fakeNpm();
  const read = slow.read;
  slow.read = async (name) => {
    const record = await read(name);
    return name === '@t/date' && record && hidden-- > 0 ? null : record;
  };
  assert.equal((await run(root, slow)).failed, undefined);
  assert.equal(slow.waits.filter((ms) => ms === 5000).length, 3, 'read until it was there');
  const never = fakeNpm((args) => (args[0] === 'publish' ? { code: 0, output: '' } : undefined));
  const ended = await run(checkout(), never);
  assert.match(ended.why, /published, and not on the registry after 2 minutes/);
  assert.equal(never.calls.filter((call) => call.startsWith('publish')).length, 1, 'and it is not published again');
});

test('a package npm has taken and does not list yet is read by its latest version, over the real read: published once, and bound', async () => {
  const fake = fakeNpm();
  const asked = [];
  /** npm as it was on 2026-12-23: the version is answered at once, the package's own record is not there for minutes. */
  const fetch = async (url) => {
    const path = url.slice('http://npm/'.length);
    asked.push(path);
    const [, name, latest] = /^(@t%2f[^/]+)(\/latest)?$/.exec(path) ?? assert.fail(`npm has no such address: ${path}`);
    const record = fake.records.get(name.replace('%2f', '/'));
    const listed = record?.versions['0.1.0']._npmUser === TRUSTED;
    const body = latest ? record && { version: '0.1.0', ...record.versions['0.1.0'] } : listed && record;
    return { ok: Boolean(body), status: body ? 200 : 404, json: async () => body };
  };
  const whole = (name) => readRecord(name, { registry: 'http://npm', fetch, wait: async () => {} });
  const root = checkout();
  const date = (await planOf(root, { read: whole, confirmed: {} })).order.find(({ name }) => name === '@t/date');
  await fake.npm(['publish', (await pack(root, date, tarballDir(root), fake.npm)).file]);
  assert.equal(await whole('@t/date'), null, 'CONTROL: it is not listed');
  const ended = await run(root, { ...fake, read: (name) => readNew(name, whole) });
  assert.equal(ended.failed, undefined, ended.why);
  assert.ok(ended.order.includes('bind @t/date'), `the run after a stop binds it, and does not publish it again: ${ended.order}`);
  assert.ok(ended.order.includes('publish @t/a-form'), 'and one npm has never seen is still published');
  assert.equal(fake.calls.filter((call) => call.startsWith('publish') && call.includes('date')).length, 1);
  assert.ok(asked.includes('@t%2fdate/latest'));
  assert.deepEqual(fake.waits.filter((ms) => ms === 5000), [], 'nothing is waited for');
});

test('every new package is sent, and none waited for; what npm does not list yet is not sent again, and is bound once it is listed', async () => {
  const root = checkout();
  const fake = fakeNpm();
  const listed = new Set(['@t/old']);
  /** npm's own placeholder is there before the version is (2026-12-23), for one of the two. */
  const read = async (name) => (listed.has(name) ? fake.records.get(name) : name === '@t/date' && fake.records.has(name) ? recordOf('0.0.0-stage', BY_HAND, 'sha512-stage') : null);
  const plan = async () => (await planOf(root, { read, confirmed: confirmedIn(root).bindings, sent: sentBefore(root) })).order;
  const first = await plan();
  assert.ok(first.length >= 2 && first.every(({ action }) => action === 'publish'), 'CONTROL: all are new');
  const tarballs = new Map();
  for (const each of first) tarballs.set(each.name, await pack(root, each, tarballDir(root), fake.npm));
  const sent = await sendAll(root, first, tarballs, { npm: fake.npm, say: () => {} });
  assert.deepEqual([sent.failed, sent.done, fake.waits], [undefined, first.map(({ name }) => name), []]);
  assert.deepEqual((await plan()).map(({ action, name }) => [name, action]), first.map(({ name }) => [name, 'wait']), 'each is still named, and none is to be sent');
  /** Listed now, one of them with the placeholder still beside it. */
  for (const { name } of first) listed.add(name);
  fake.records.get('@t/date').versions['0.0.0-stage'] = { _npmUser: BY_HAND, dist: { integrity: 'sha512-stage' } };
  const last = await plan();
  assert.deepEqual(last.map(({ action, name }) => [name, action]), first.map(({ name }) => [name, 'bind']));
  const ended = await publishAll(root, last, tarballs, { npm: fake.npm, read, wait: fake.wait, day: '2026-12-23', say: () => {}, goOn: async () => true });
  assert.equal(ended.failed, undefined, ended.why);
  assert.deepEqual(await plan(), []);
  assert.equal(fake.calls.filter((call) => call.startsWith('publish')).length, first.length, 'each was sent once');
});

test('a refusal while sending stops there, and the next run sends the rest and not what went before', async () => {
  const root = checkout();
  let refused;
  const fake = fakeNpm((args) => (args[0] === 'publish' && fake.calls.filter((call) => call.startsWith('publish')).length === 2 && !refused ? ((refused = true), { code: 1, output: 'npm error code E429' }) : undefined));
  const plan = async () => (await planOf(root, { read: async (name) => (name === '@t/old' ? fake.records.get(name) : null), confirmed: {}, sent: sentBefore(root) })).order;
  const first = await plan();
  const tarballs = new Map();
  for (const each of first) tarballs.set(each.name, await pack(root, each, tarballDir(root), fake.npm));
  const sent = await sendAll(root, first, tarballs, { npm: fake.npm, say: () => {} });
  assert.deepEqual([sent.done, sent.failed], [[first[0].name], first[1].name]);
  assert.match(sent.why, /refused it for a limit/);
  assert.deepEqual((await plan()).map(({ action }) => action), ['wait', ...first.slice(1).map(() => 'publish')]);
});

test('npm asking for the second factor to read a binding gets the terminal, and the binding is then read', async () => {
  let asked = false;
  const fake = fakeNpm((args, { show }) => {
    if (args[1] !== 'list') return undefined;
    if (show) asked = true;
    return asked ? undefined : { code: 1, output: 'npm error code EOTP' };
  });
  const ended = await run(checkout(), fake);
  assert.equal(ended.failed, undefined);
  assert.equal(fake.calls.filter((call) => call.startsWith('trust list') && call.endsWith('[shown]')).length, 1, 'asked once');
});

test('a binding of another repository or file is no binding', () => {
  assert.equal(confirmedFault(bindingOf(BINDING, '2026-12-23')), undefined, 'CONTROL');
  assert.equal(bindingOf(BINDING.replace('vera-js/vera', 'someone/else'), '2026-12-23'), null);
  assert.equal(bindingOf(BINDING.replace('release.yml', 'ci.yml'), '2026-12-23'), null);
  assert.equal(bindingOf('no trusted publishers', '2026-12-23'), null);
});
