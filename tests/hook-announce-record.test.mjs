/**
 * **The announce record is a contract between every announcer on a page**, read from the shared fixture
 * (`docs/hooks-spec/fixtures/announce-record.json`): its key, fields and types, how a copy treats an older and a newer
 * record, and what two copies say between them. A field renamed or retyped here would leave a page with two versions
 * speaking everything twice.
 *
 * Every timer runs on a clock the row advances, so a silence is read after the timers that would have broken it.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const fixture = JSON.parse(readFileSync(new URL('../docs/hooks-spec/fixtures/announce-record.json', import.meta.url), 'utf8'));
const RECORD = Symbol.for(fixture.key);
const copies = { a: await load('hooks/announce'), b: await load('hooks/announce', '?second-copy') };

const empty = { number: () => 0, object: () => ({}), Map: () => new Map(), WeakMap: () => new WeakMap() };
const typeOf = (value) => (value instanceof Map ? 'Map' : value instanceof WeakMap ? 'WeakMap' : typeof value);

/** A fresh document whose window's timers run only when `advance` reaches them, in due order. */
const page = () => {
  const { window: win } = new JSDOM('<!doctype html><body><p id="p1">1</p><p id="p2">2</p></body>');
  const timers = new Map();
  let now = 0;
  let next = 0;
  win.setTimeout = (fn, ms = 0) => (timers.set(++next, { fn, at: now + ms }), next);
  win.clearTimeout = (id) => void timers.delete(id);
  const advance = (ms) => {
    const until = now + ms;
    for (;;) {
      const [due] = [...timers].filter(([, timer]) => timer.at <= until).sort((x, y) => x[1].at - y[1].at || x[0] - y[0]);
      if (due === undefined) break;
      timers.delete(due[0]);
      now = due[1].at;
      due[1].fn();
    }
    now = until;
  };
  return { doc: win.document, advance };
};

/** Runs one case's steps and returns how many `expect` steps it read. */
const run = ({ steps }) => {
  const { doc, advance } = page();
  const elements = { p1: doc.getElementById('p1'), p2: doc.getElementById('p2') };
  const waits = {};
  let settled = 0;
  let read = 0;
  const regionsOf = (politeness) => [...doc.body.children].filter((el) => el.getAttribute('aria-live') === politeness);
  const act = {
    announce: ({ copy, from, text, politeness, key }) => copies[copy].announce(elements[from], text, { politeness, key }),
    want: ({ copy, from, label, done, as }) => void (waits[as] = copies[copy].want(elements[from], label, { done })),
    release: ({ wait }) => waits[wait].release(),
    advance: ({ ms }) => advance(ms),
    emptyBody: () => void (doc.body.textContent = ''),
    older: () => {
      const first = Object.entries(fixture.fields).filter(([, field]) => field.since === 1);
      doc[RECORD] = { ...Object.fromEntries(first.map(([name, { type }]) => [name, empty[type]()])), v: 1 };
    },
    newer: () => {
      const settle = (record) => {
        settled++;
        record.window = 0;
      };
      Object.assign(doc[RECORD], { v: 3, later: 'kept', settle });
    },
    expect: (want) => {
      read++;
      const polite = regionsOf('polite');
      const assertive = regionsOf('assertive');
      const said = (regions) => (regions.length === 0 ? undefined : regions.flatMap((r) => [...r.children].map((m) => m.textContent)));
      assert.deepEqual(said(polite), want.polite);
      assert.deepEqual(said(assertive), want.assertive);
      assert.equal(polite.length + assertive.length, want.regions, 'regions on body');
      const record = doc[RECORD];
      for (const [politeness, [region]] of [['polite', polite], ['assertive', assertive]])
        assert.equal(record.regions[politeness] === region, true, `the record holds the ${politeness} region`);
      if ('v' in want) assert.equal(record.v, want.v);
      if ('later' in want) assert.equal(record.later, want.later);
      if ('settled' in want) assert.equal(settled, want.settled, "the newer record's settle closed the window");
    },
  };
  for (const step of steps) act[step.do](step);
  return read;
};

test('CONTROL: the fixture holds its nine cases, and the two copies are two module instances', () => {
  assert.equal(fixture.cases.length, 9);
  assert.notEqual(copies.a.announce, copies.b.announce);
});

test('a record made here has exactly the fields the contract names, each of its type, at its version', () => {
  const { doc } = page();
  copies.a.announce(doc.getElementById('p1'), 'x');
  const types = Object.fromEntries(Object.entries(doc[RECORD]).map(([name, value]) => [name, typeOf(value)]));
  assert.deepEqual(types, Object.fromEntries(Object.entries(fixture.fields).map(([name, { type }]) => [name, type])));
  assert.equal(doc[RECORD].v, fixture.v);
  for (const [name, value] of Object.entries(fixture.region))
    assert.equal(doc[RECORD].regions.polite.getAttribute(name), value.replace('<politeness>', 'polite'));
});

for (const entry of fixture.cases)
  test(entry.name, () => {
    assert.ok(run(entry) > 0, 'the case expects something');
  });
