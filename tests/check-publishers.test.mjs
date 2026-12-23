/**
 * **`scripts/check-publishers.mjs` is red for every package a release cannot publish from CI, and for a registry it
 * cannot read.** The rule is held here against registry records shaped as the registry answers (trimmed to the fields
 * it reads), so no row needs the network; the script's own live reads are the release gate's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { CONFIRMED_LIST, confirmedFault, listFaults, PLACEHOLDER, readRecord, stale, TRIES, verdict } from '../scripts/publisher-verdict.mjs';

/** As the registry records a version published through Trusted Publishing, and one published by hand. */
const TRUSTED = { name: 'GitHub Actions', email: 'npm-oidc-no-reply@github.com', trustedPublisher: { id: 'github', oidcConfigId: 'x' } };
const BY_HAND = { name: 'someone', email: 'someone@example.com' };
const record = (latest, user, more = {}) => ({ 'dist-tags': { latest }, versions: { [latest]: { _npmUser: user }, ...more } });

test('a version the registry already holds is not published by this release', () => {
  assert.equal(verdict('@verajs/core', '0.5.0', record('0.5.0', TRUSTED)).verdict, 'skip');
  assert.equal(verdict('@verajs/core', '0.5.0', record('0.5.0', BY_HAND)).verdict, 'skip', 'a published version is not this release\'s to publish');
});

test('a new version is green only when the latest one came from the trusted publisher', () => {
  assert.equal(verdict('@verajs/core', '0.5.1', record('0.5.0', TRUSTED)).verdict, 'ok');
  const red = verdict('@verajs/lite', '0.1.1', record('0.1.0', BY_HAND));
  assert.equal(red.verdict, 'red');
  assert.match(red.why, /published by someone, not the trusted publisher/);
});

/** An entry as `scripts/confirmed-publishers.json` holds one: the line is shaped as a binding line names its repository and file. */
const CONFIRMED = { workflow: 'release.yml', read: '2026-12-03', line: 'type: github; id: x; file: release.yml; repository: vera-js/vera; permissions: publish, stage publish' };

test('a hand-published latest is green with a whole entry in the confirmed list, and red without one (CONTROL)', () => {
  const ok = verdict('@verajs/hooks', '0.1.1', record('0.1.0', BY_HAND), CONFIRMED);
  assert.equal(ok.verdict, 'ok', ok.why);
  assert.match(ok.why, /read on 2026-12-03 \(type: github; id: x; file: release\.yml; repository: vera-js\/vera;/);
  const red = verdict('@verajs/hooks', '0.1.1', record('0.1.0', BY_HAND));
  assert.equal(red.verdict, 'red', 'CONTROL: the same record with no entry');
  assert.match(red.why, /npm trust list @verajs\/hooks/);
  assert.ok(red.why.includes(CONFIRMED_LIST), 'the red line names the list');
});

test('an entry that names another workflow, no day, or no binding line is red, each by its own words', () => {
  const faults = [
    [{ ...CONFIRMED, workflow: 'ci.yml' }, /names the workflow "ci\.yml"/],
    [{ ...CONFIRMED, read: 'today' }, /has no day it was read/],
    [{ ...CONFIRMED, line: CONFIRMED.line.replace('vera-js/vera', 'someone/else') }, /quotes no `npm trust list` binding/],
    [{ ...CONFIRMED, line: CONFIRMED.line.replace('file: release.yml', 'file: ci.yml') }, /quotes no `npm trust list` binding/],
    [{ ...CONFIRMED, line: 'github vera-js/vera release.yml' }, /quotes no `npm trust list` binding/],
    [{ ...CONFIRMED, line: undefined }, /quotes no `npm trust list` binding/],
    [{}, /names the workflow undefined/],
  ];
  for (const [entry, words] of faults) {
    const red = verdict('@verajs/hooks', '0.1.1', record('0.1.0', BY_HAND), entry);
    assert.equal(red.verdict, 'red', JSON.stringify(entry));
    assert.match(red.why, words);
  }
  assert.equal(confirmedFault(CONFIRMED), undefined, 'CONTROL: the whole entry has no fault');
  const between = verdict('@verajs/hooks', '0.1.0', record('0.1.0', BY_HAND), { ...CONFIRMED, workflow: 'ci.yml' });
  assert.equal(between.verdict, 'red', 'a bad entry is red between releases too, on the commit that adds it');
  assert.equal(verdict('@verajs/hooks', '0.1.0', record('0.1.0', BY_HAND), CONFIRMED).verdict, 'skip', 'CONTROL: a whole one skips');
});

test('an entry is red once CI has published its package, released or not (the list empties itself)', () => {
  for (const version of ['0.1.2', '0.1.1']) {
    const red = verdict('@verajs/hooks', version, record('0.1.1', TRUSTED, { '0.1.0': { _npmUser: BY_HAND } }), CONFIRMED);
    assert.equal(red.verdict, 'red', version);
    assert.match(red.why, /stands for nothing now: remove it/);
  }
  assert.equal(verdict('@verajs/hooks', '0.1.2', record('0.1.1', TRUSTED)).verdict, 'ok', 'CONTROL: no entry, a trusted latest');
});

test('--remove-published takes out exactly the entries that are red for CI having published the package', async () => {
  const records = { 'by-ci': record('0.1.1', TRUSTED), 'by-hand': record('0.1.0', BY_HAND), unknown: null };
  const confirmed = Object.fromEntries(Object.keys(records).map((name) => [name, CONFIRMED]));
  assert.deepEqual(await stale(confirmed, async (name) => records[name]), ['by-ci']);
  assert.match(verdict('by-ci', '0.1.1', records['by-ci'], CONFIRMED).why, /remove it/, 'the same entry the check is red for');
  assert.equal(verdict('by-hand', '0.1.0', records['by-hand'], CONFIRMED).verdict, 'skip', 'CONTROL: the one that stays is not');
  await assert.rejects(stale(confirmed, async () => { throw new Error('fetch failed'); }), /fetch failed/, 'an unread registry removes nothing');
});

test('an entry for no public package of this repository is red, and one for a public package is not', () => {
  const names = new Set(['@verajs/hooks']);
  assert.deepEqual(listFaults({ '@verajs/hooks': CONFIRMED }, names), [], 'CONTROL');
  const red = listFaults({ '@verajs/hooks': CONFIRMED, '@verajs/gone': CONFIRMED }, names);
  assert.equal(red.length, 1);
  assert.match(red[0].why, /an entry for @verajs\/gone, which is no public package here/);
});

test('the committed list holds only whole entries', () => {
  const list = JSON.parse(readFileSync(new URL(`../${CONFIRMED_LIST}`, import.meta.url), 'utf8'));
  assert.equal(typeof list.about, 'string');
  for (const [name, entry] of Object.entries(list.bindings)) assert.equal(confirmedFault(entry), undefined, name);
});

test('a package never published is red: its first publish is made by hand', () => {
  const red = verdict('@verajs/new', '0.1.0', null);
  assert.equal(red.verdict, 'red');
  assert.match(red.why, /never published/);
});

test("under the gate's flag a package never published is owed, and every other verdict is the same", () => {
  const flag = { firstByHand: true };
  assert.equal(verdict('@verajs/new', '0.1.0', null, undefined, flag).verdict, 'owed');
  assert.equal(verdict('@verajs/new', '0.1.0', null, CONFIRMED, flag).verdict, 'red', 'a binding confirmed for a package npm does not have');
  for (const [version, latest, user, confirmed] of [
    ['0.5.0', '0.5.0', TRUSTED], ['0.5.1', '0.5.0', TRUSTED], ['0.1.1', '0.1.0', BY_HAND], ['0.1.1', '0.1.0', BY_HAND, CONFIRMED],
    ['0.1.1', '0.1.0', TRUSTED, CONFIRMED], ['0.1.1', '0.1.0', BY_HAND, {}],
  ])
    assert.deepEqual(verdict('@verajs/x', version, record(latest, user), confirmed, flag), verdict('@verajs/x', version, record(latest, user), confirmed));
});

test("a record that lists only npm's placeholder is a package not published yet: owed to the gate, red to CI", () => {
  assert.equal(PLACEHOLDER, '0.0.0-stage', 'as npm wrote it on 2026-12-23');
  /** With the tag on it, and with none: npm's record in those minutes was not kept. */
  for (const staged of [record('0.0.0-stage', BY_HAND), { versions: { '0.0.0-stage': { _npmUser: BY_HAND } } }]) {
    const owed = verdict('@verajs/new', '0.1.0', staged, undefined, { firstByHand: true });
    assert.equal(owed.verdict, 'owed', owed.why);
    assert.match(owed.why, /not published yet \(npm lists only its own 0\.0\.0-stage\)/);
    const red = verdict('@verajs/new', '0.1.0', staged);
    assert.equal(red.verdict, 'red');
    assert.match(red.why, /not published yet .*: once npm lists 0\.1\.0, bind it/);
    assert.equal(verdict('@verajs/new', '0.1.0', staged, CONFIRMED, { firstByHand: true }).verdict, 'red', 'a binding confirmed for a version npm does not have');
  }
  assert.equal(verdict('@verajs/new', '0.1.0', { versions: {} }, undefined, { firstByHand: true }).verdict, 'red', 'CONTROL: a record with no version at all is not that');
});

test('the placeholder beside the real version changes no verdict', () => {
  const beside = { '0.0.0-stage': { _npmUser: BY_HAND } };
  const seen = new Set();
  for (const flag of [{}, { firstByHand: true }])
    for (const [version, latest, user, confirmed] of [
      ['0.1.0', '0.1.0', BY_HAND], ['0.1.0', '0.1.0', BY_HAND, CONFIRMED], ['0.1.1', '0.1.0', BY_HAND], ['0.1.1', '0.1.0', BY_HAND, CONFIRMED],
      ['0.1.2', '0.1.1', TRUSTED], ['0.1.2', '0.1.1', TRUSTED, CONFIRMED],
    ]) {
      const found = verdict('@verajs/new', version, record(latest, user, beside), confirmed, flag);
      assert.deepEqual(found, verdict('@verajs/new', version, record(latest, user), confirmed, flag));
      seen.add(found.verdict);
    }
  assert.deepEqual([...seen].sort(), ['ok', 'red', 'skip'], 'CONTROL: the rows reach each verdict');
});

test('a record without a latest, or a latest with no publisher, is red, never a pass', () => {
  assert.equal(verdict('@verajs/x', '1.0.0', { versions: {} }).verdict, 'red');
  assert.equal(verdict('@verajs/x', '1.0.1', { 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': {} } }).verdict, 'red');
});

test('a registry it cannot reach makes the check red', () => {
  const script = fileURLToPath(new URL('../scripts/check-publishers.mjs', import.meta.url));
  /** Port 9 (discard) on the loopback: refused at once, so the row takes no network and no time. */
  const run = spawnSync(process.execPath, [script], { encoding: 'utf8', env: { ...process.env, VERA_NPM_REGISTRY: 'http://127.0.0.1:9' }, cwd: fileURLToPath(new URL('..', import.meta.url)) });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stderr, /could not check the publishers/);
});

/**
 * A fake registry: its first `failures` requests fail as a dropped request does (`fetch failed`), then it answers
 * `body`. It counts the requests and records the waits between them, so a row can hold the exact retry schedule.
 */
const flaky = (failures, body) => {
  const seen = { requests: 0, waits: /** @type {number[]} */ ([]) };
  const fetch = async () => {
    seen.requests++;
    if (seen.requests <= failures) throw new TypeError('fetch failed');
    return new Response(JSON.stringify(body), { status: 200 });
  };
  const wait = async (/** @type {number} */ ms) => void seen.waits.push(ms);
  return { seen, options: { registry: 'https://registry.invalid', fetch, wait } };
};

test('a registry read that fails twice and then answers reads that answer: one dropped request is not a verdict', async () => {
  const answer = record('0.5.0', TRUSTED);
  const { seen, options } = flaky(2, answer);
  assert.deepEqual(await readRecord('@verajs/core', options), answer);
  assert.equal(seen.requests, 3);
  assert.deepEqual(seen.waits, [500, 1000]);
});

test('a registry read that fails three times is red with the last failure, and is not tried a fourth time', async () => {
  const { seen, options } = flaky(3, record('0.5.0', TRUSTED));
  await assert.rejects(readRecord('@verajs/core', options), { message: `fetch failed (${TRIES} tries)` });
  assert.equal(seen.requests, 3);
  assert.equal(TRIES, 3);
});

test("a version is read as the record's own key, never through the prototype", () => {
  assert.equal(verdict('@verajs/x', 'constructor', record('1.0.0', TRUSTED)).verdict, 'ok', 'not taken as already published');
});

