/**
 * **<vera-relative-time> in jsdom, through the built bundle, both builds**: the words on a fixed clock, when they change
 * (one timer, set for the nearest change, none while hidden or with nothing to follow), the threshold, the language, the
 * title, the author's nodes, and the development warnings. The ladder itself is also checked from source, where every
 * reading must hold until the moment it says and not a millisecond longer. jsdom is the regression net: the engines' own
 * timers, visibility and paint are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { momentOf } from '../packages/components-utils/src/moment.ts';
import { DAY, dayReading, reading } from '../packages/components/relative-time/src/relative-time/relative.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** A clock the rows advance: `new Date()`, `Date.now()` and the window's timers all read it. */
const Real = Date;
const START = Real.parse(process.env.VERA_NOW ?? '2026-12-02T12:00:00Z');
let now = START;
globalThis.Date = class extends Real {
  constructor(...args) {
    super(...(args.length === 0 ? [now] : args));
  }
  static now() {
    return now;
  }
};

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
const queue = new Map();
let next = 0;
win.setTimeout = (fn, ms = 0) => (queue.set(++next, { fn, at: now + ms }), next);
win.clearTimeout = (id) => void queue.delete(id);
/** Runs every timer due within `ms`, in due order; answers how many ran. */
const advance = (ms) => {
  const until = now + ms;
  let ran = 0;
  for (;;) {
    let first = null;
    for (const [id, timer] of queue) if (timer.at <= until && (first === null || timer.at < first[1].at)) first = [id, timer];
    if (first === null) break;
    queue.delete(first[0]);
    now = first[1].at;
    first[1].fn();
    ran++;
  }
  now = until;
  return ran;
};
let hidden = false;
Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
const show = (shown) => {
  hidden = !shown;
  document.dispatchEvent(new win.Event('visibilitychange'));
};

const warned = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(relative-time-tag-goes)') ? goes : warned).push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/relative-time');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await Promise.resolve();
  }
};
/** A fresh page at the start of the clock: no timer, no warning. The development warnings' task has run when it answers. */
const fresh = async (markup = '') => {
  document.body.innerHTML = '';
  await settle();
  advance(0);
  assert.equal(queue.size, 0, 'the page before left no timer');
  now = START;
  warned.length = 0;
  document.body.innerHTML = markup;
  await settle();
  advance(0);
};
const $ = (selector) => document.querySelector(selector);
const at = (ago) => new Real(START - ago).toISOString();
const host = (datetime, more = '') => `<vera-relative-time${more}><time datetime="${datetime}">written</time></vera-relative-time>`;
const text = () => $('time').textContent;
const codes = () => warned.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);

if (process.env.VERA_NOW) {
  await fresh(host('2026-12-02'));
  const out = [text()];
  const ran = advance(Number(process.env.VERA_ADVANCE));
  process.stdout.write(JSON.stringify({ text: [...out, text()], ran, zone: new Date().getTimezoneOffset() }));
  process.exit(0);
}

test('CONTROL: every reading holds until the moment it says, and changes there (from source, both directions, five limits)', () => {
  const same = (a, b) => a.count === b.count && (a.count === undefined || a.unit === b.unit);
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let changes = 0;
  for (const limit of [30 * DAY, Infinity, 7 * DAY, 90_000, 0])
    for (const scale of [1e5, 1e7, 3e8, 4e9, 1e11])
      for (let i = 0; i < 400; i++) {
        const since = Math.round((random() * 2 - 1) * scale);
        const read = reading(since, limit);
        if (read.next === Infinity) continue;
        const where = JSON.stringify({ since, limit, read });
        assert.ok(read.next >= 1, where);
        assert.ok(same(read, reading(since + read.next - 1, limit)), `changed early: ${where}`);
        assert.ok(!same(read, reading(since + read.next, limit)), `woke for nothing: ${where}`);
        changes++;
      }
  assert.ok(changes > 5000, `CONTROL: ${changes} changes were read`);
});

test('datetime is read as HTML writes it, and nothing an engine would guess at', () => {
  assert.equal(momentOf('2026-12-02T10:00:00.123456-05:30').at, Real.parse('2026-12-02T10:00:00.123-05:30'));
  assert.equal(momentOf(' 2026-12-02 10:00+0200 ').at, Real.parse('2026-12-02T08:00:00Z'));
  assert.deepEqual(momentOf('2026-12-02'), { at: Real.UTC(2026, 11, 2), zoned: false, timed: false });
  assert.deepEqual(momentOf('2026-12-02T10:00'), { at: Real.UTC(2026, 11, 2, 10), zoned: false, timed: true });
  for (const wrong of ['', 'December 2, 2026', '2026-02-30', '2026-13-01', '2026-12-02T25:00Z', '2026-12-02T10:00+24:00', '2026-12-02T10:00+10:60', '2026-12', '12/02/2026', '0026-01-01', '1796205600000'])
    assert.equal(momentOf(wrong), null, wrong);
});

test('the words, past and future, and the date past the threshold', async () => {
  const of = async (ago, more) => {
    await fresh(host(at(ago), more));
    return text();
  };
  assert.equal(await of(0), 'now');
  assert.equal(await of(-20_000), 'now');
  assert.equal(await of(3 * HOUR), '3 hours ago');
  assert.equal(await of(-3 * HOUR), 'in 3 hours');
  assert.equal(await of(5 * MINUTE), '5 minutes ago');
  assert.equal(await of(30 * HOUR), '1 day ago', 'never "yesterday" for an instant: it can be two calendar days back');
  assert.equal(await of(29 * DAY), '29 days ago');
  const date = (ago) => new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(START - ago);
  assert.equal(await of(31 * DAY), date(31 * DAY));
  assert.equal(await of(-31 * DAY), date(-31 * DAY));
  assert.equal(await of(8 * DAY, ' threshold="7"'), date(8 * DAY));
  assert.equal(await of(MINUTE, ' threshold="0"'), date(MINUTE));
  assert.equal(await of(3 * 366 * DAY, ' threshold="Infinity"'), '3 years ago');
  assert.deepEqual(warned, []);
});

test('one timer for the page, set for the nearest change: not one before it, and none when nothing is left to change', async () => {
  await fresh(host(at(3 * HOUR)) + host(at(10 * DAY)) + host(at(400 * DAY)));
  const words = () => [...document.querySelectorAll('time')].map((time) => time.textContent);
  assert.equal(queue.size, 1, 'three elements, one timer');
  assert.deepEqual(words().slice(0, 2), ['3 hours ago', '10 days ago']);
  assert.equal(advance(HOUR / 2 - 1), 0, 'no poll: nothing ran before the change');
  assert.equal(words()[0], '3 hours ago');
  assert.equal(advance(1), 1);
  assert.equal(words()[0], '4 hours ago', 'CONTROL: and it changed there');
  assert.equal(queue.size, 1);
  await fresh(host(at(400 * DAY)));
  assert.match(text(), /2025/, 'CONTROL: it was written');
  assert.equal(queue.size, 0, 'a date that cannot change sets no timer');
});

test('changes due within a second of each other are one wake', async () => {
  await fresh([0, 100, 200, 300].map((ms) => host(at(5 * MINUTE + ms))).join(''));
  assert.equal(advance(MINUTE / 2 + 2000), 2, 'the first due, then the other three');
  assert.deepEqual([...document.querySelectorAll('time')].map((time) => time.textContent), Array(4).fill('6 minutes ago'));
});

test('clock="manual" sets no timer, and update() writes by the clock or by the time it is given (CONTROL: the shared clock ticks)', async () => {
  await fresh(host(at(5 * MINUTE), ' clock="manual"'));
  const el = $('vera-relative-time');
  const text = () => $('time').textContent;
  assert.deepEqual([text(), queue.size], ['5 minutes ago', 0]);
  advance(10 * MINUTE);
  assert.equal(text(), '5 minutes ago', 'nothing moved it');
  el.update();
  assert.equal(text(), '15 minutes ago');
  el.update(START + 2 * HOUR);
  assert.equal(text(), '2 hours ago', "the page's own time");
  el.setAttribute('threshold', '40');
  await settle();
  assert.equal(text(), '2 hours ago', 'which stays through a change of an attribute');
  const section = document.body.appendChild(document.createElement('section'));
  section.append(el);
  await settle();
  assert.equal(text(), '2 hours ago', 'and through a move in the page');
  el.update(new Date(START + 3 * HOUR));
  assert.equal(text(), '3 hours ago', 'a Date too');
  el.update(NaN);
  assert.equal(text(), '15 minutes ago', 'no time at all is the clock');
  el.update(START + 2 * HOUR);
  assert.equal(text(), '2 hours ago', 'CONTROL');
  el.update(1e17);
  assert.equal(text(), '15 minutes ago', 'nor is a number no Date can hold');
  el.update(START + 2 * HOUR);
  advance(0);
  assert.equal(queue.size, 0);
  el.removeAttribute('clock');
  await settle();
  advance(0);
  assert.equal(queue.size, 1, 'CONTROL: back on the shared clock');
  advance(MINUTE);
  assert.equal(text(), '16 minutes ago', 'CONTROL');
  el.update(START);
  assert.equal(text(), '16 minutes ago', 'the shared clock takes no time from the page');
  el.setAttribute('clock', 'manual');
  await settle();
  advance(0);
  assert.equal(queue.size, 0, 'and off it again');
  assert.equal(text(), '16 minutes ago', 'where no time given before it counts');
  section.remove();
});

test('a time with no offset keeps the text as written and sets no timer (CONTROL: with one it is counted)', async () => {
  await fresh(host('2026-12-02T10:00:00'));
  assert.equal(text(), 'written');
  assert.equal(queue.size, 0);
  await fresh(host(at(3 * 3_600_000)));
  assert.equal(text(), '3 hours ago', 'CONTROL');
});

test('a refresh that throws leaves the rest of the page ticking', async () => {
  await fresh(host(at(3 * 3_600_000)) + host(at(3 * 3_600_000)));
  const [first, second] = document.querySelectorAll('time');
  Object.defineProperty(first, 'getAttribute', { configurable: true, value: () => { throw new Error('planted'); } });
  try {
    advance(3_600_000);
  } catch (error) {
    assert.equal(error.message, 'planted', 'CONTROL: it was the planted one');
  }
  assert.equal(second.textContent, '3 hours ago', 'CONTROL: the throw came before the second was read');
  advance(4_500_000);
  assert.equal(second.textContent, '5 hours ago');
  delete first.getAttribute;
});

test('no timer while hidden; coming back reads everything; the last element takes the timer and the listener', async () => {
  /** The page before lets its listener go first, or the count starts at minus one. */
  await fresh();
  let listeners = 0;
  const { addEventListener, removeEventListener } = document;
  document.addEventListener = (type, ...rest) => ((listeners += type === 'visibilitychange' ? 1 : 0), addEventListener.call(document, type, ...rest));
  document.removeEventListener = (type, ...rest) => ((listeners -= type === 'visibilitychange' ? 1 : 0), removeEventListener.call(document, type, ...rest));
  await fresh(host(at(5 * MINUTE)) + host(at(5 * MINUTE)));
  assert.equal(listeners, 1, 'CONTROL: one listener for two elements');
  assert.equal(queue.size, 1, 'CONTROL: a timer while shown');
  show(false);
  assert.equal(queue.size, 0);
  assert.equal(advance(HOUR), 0);
  assert.equal(text(), '5 minutes ago');
  show(true);
  assert.equal(text(), '1 hour ago');
  assert.equal(queue.size, 1);
  $('vera-relative-time').remove();
  await settle();
  assert.equal(queue.size, 1, 'one is still followed');
  $('vera-relative-time').remove();
  await settle();
  assert.equal(queue.size, 0);
  assert.equal(listeners, 0);
  delete document.addEventListener;
  delete document.removeEventListener;
});

test("a whole day is counted in the reader's calendar, in any zone, and changes at their midnight", () => {
  const run = (TZ, start, ahead) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
      encoding: 'utf8',
      env: { ...process.env, TZ, VERA_NOW: start, VERA_ADVANCE: String(ahead) },
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  /** 23:00 on December 2 in Los Angeles is already the 3rd in UTC. */
  const west = run('America/Los_Angeles', '2026-12-03T07:00:00Z', HOUR);
  assert.equal(west.zone, 480, 'CONTROL: the zone is the one asked for');
  assert.deepEqual(west.text, ['today', 'yesterday']);
  assert.equal(west.ran, 1, 'one wake, at midnight');
  /** 01:00 on December 2 in Auckland is still the 1st in UTC. */
  const east = run('Pacific/Auckland', '2026-12-01T12:00:00Z', 22 * HOUR);
  assert.equal(east.zone, -780, 'CONTROL: the zone is the one asked for');
  assert.deepEqual(east.text, ['today', 'today']);
  assert.equal(dayReading(Real.UTC(2026, 11, 5), new Date(2026, 11, 2, 23, 59), 30 * DAY).count, 3);
});

test("the author's nodes stay: the same <time>, the same text node, and the last words when the element goes", async () => {
  await fresh(host(at(3 * HOUR)));
  const time = $('time');
  const element = $('vera-relative-time');
  const node = time.firstChild;
  assert.equal(node.data, '3 hours ago', 'CONTROL: written into the node the parser made');
  assert.deepEqual([...time.attributes].map((attribute) => attribute.name), ['datetime']);
  node.data = 'the page wrote this';
  await settle();
  assert.equal(node.data, '3 hours ago', 'its text is the element\'s while connected');
  time.setAttribute('datetime', at(2 * HOUR));
  await settle();
  assert.equal(time.firstChild, node);
  assert.equal(node.data, '2 hours ago', 'a new datetime is followed');
  element.remove();
  await settle();
  assert.equal(time.textContent, '2 hours ago');
  time.textContent = 'mine again';
  await settle();
  assert.equal(time.textContent, 'mine again', 'released');
});

test('a <time> inside another component is that component\'s; one holding elements is left as written', async () => {
  await fresh(`<vera-relative-time><x-other><time datetime="${at(HOUR)}">theirs</time></x-other><time datetime="${at(HOUR)}">mine</time></vera-relative-time>`);
  assert.deepEqual([...document.querySelectorAll('time')].map((time) => time.textContent), ['theirs', '1 hour ago']);
  await fresh(`<vera-relative-time><time datetime="${at(HOUR)}"><b>bold</b> words</time></vera-relative-time>`);
  assert.equal($('time').innerHTML, '<b>bold</b> words');
  assert.deepEqual(codes(), isProduction ? [] : ['relative-time-markup']);
});

test('the language is the nearest, through a shadow host, and a lang changed above is followed at the next change', async () => {
  const of = (lang, count) => new Intl.RelativeTimeFormat(lang).format(-count, 'hour');
  assert.notEqual(of('de', 3), of('en', 3), 'CONTROL');
  await fresh(`<div lang="de">${host(at(3 * HOUR))}</div>`);
  assert.equal(text(), of('de', 3));
  $('div').lang = 'fr';
  await settle();
  assert.equal(text(), of('de', 3), 'the documented limit');
  advance(HOUR / 2);
  assert.equal(text(), of('fr', 4));
  $('vera-relative-time').lang = 'de';
  await settle();
  assert.equal(text(), of('de', 4), 'on the element, at once');
  await fresh('<div lang="de"></div>');
  const root = $('div').attachShadow({ mode: 'open' });
  root.innerHTML = host(at(3 * HOUR));
  await settle();
  assert.equal(root.querySelector('time').textContent, of('de', 3));
  $('div').remove();
});

test("with-title writes the full date, never over the author's own, and takes back only its own", async () => {
  await fresh(host(at(3 * HOUR)));
  assert.equal($('time').hasAttribute('title'), false, 'none unless asked');
  const full = new Intl.DateTimeFormat('en', { dateStyle: 'full', timeStyle: 'long' }).format(START - 3 * HOUR);
  $('vera-relative-time').setAttribute('with-title', '');
  await settle();
  assert.equal($('time').title, full);
  $('vera-relative-time').removeAttribute('with-title');
  await settle();
  assert.equal($('time').hasAttribute('title'), false);
  await fresh(`<vera-relative-time with-title><time datetime="${at(HOUR)}" title="mine">x</time></vera-relative-time>`);
  assert.equal(text(), '1 hour ago', 'CONTROL: served');
  assert.equal($('time').title, 'mine');
  const time = $('time');
  $('vera-relative-time').remove();
  await settle();
  assert.equal(time.title, 'mine');
});

test('a title the page writes over ours after it is the page\'s: kept at release and at the next tick (CONTROL: ours is written)', async () => {
  await fresh(`<vera-relative-time with-title><time datetime="${at(3 * HOUR)}">x</time></vera-relative-time>`);
  const time = $('time');
  assert.notEqual(time.title, '', 'CONTROL: ours');
  time.setAttribute('title', 'the page');
  $('vera-relative-time').setAttribute('lang', 'de');
  await settle();
  assert.equal(time.title, 'the page', 'not written over at the next reading');
  $('vera-relative-time').remove();
  await settle();
  assert.equal(time.title, 'the page', 'and not taken off at release');
});

test('development warns for each misuse and leaves the text; every well-formed spelling is silent', async () => {
  const rows = [
    ['<vera-relative-time>3 hours ago</vera-relative-time>', 'relative-time-no-time'],
    ['<vera-relative-time><time>2026-12-02</time></vera-relative-time>', 'relative-time-no-time'],
    [host('December 2, 2026'), 'relative-time-bad-datetime'],
    [host('2026-12-02T10:00:00'), 'relative-time-no-offset'],
    [host(at(HOUR), ' threshold="P7D"'), 'relative-time-bad-threshold'],
    [`<div role="log">${host(at(HOUR))}</div>`, 'relative-time-live'],
  ];
  for (const [markup, code] of rows) {
    await fresh(markup);
    assert.deepEqual(codes(), isProduction ? [] : [code], markup);
    if (!isProduction) assert.match(warned[0], /^\[vera\] /);
  }
  await fresh(host('December 2, 2026'));
  assert.equal(text(), 'written', 'what cannot be read is left as written');
  await fresh(host(at(HOUR)) + host('2026-12-02') + host('2026-12-02T10:00:00+02:00', ' threshold="Infinity"') + `<div aria-live="off">${host(at(HOUR))}</div>`);
  assert.deepEqual(warned, []);
  assert.notEqual(text(), 'written', 'CONTROL: they were served');
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<time data-vera-relative-time/);
});
