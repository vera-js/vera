/**
 * **<vera-local-time> in jsdom, through the built bundle, both builds**: the reader's zone (each in its own process, `TZ`
 * set before it starts), a date alone that no zone moves, the attributes as Intl's options, what Intl refuses, the
 * language, the author's nodes and the development warnings. jsdom is the regression net; the engines' own Intl is the
 * browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
const warned = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(local-time-tag-goes)') ? goes : warned).push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/local-time');

/** Past the task the development warnings wait for. */
const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
  await new Promise((resolve) => win.setTimeout(resolve, 5));
};
const fresh = async (markup) => {
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  document.body.innerHTML = markup;
  await settle();
};
const $ = (selector) => document.querySelector(selector);
const host = (datetime, more = '') => `<vera-local-time${more}><time datetime="${datetime}">written</time></vera-local-time>`;
const text = () => $('time').textContent;
const codes = () => warned.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);
const MOMENT = '2026-12-02T02:30:00Z';

if (process.env.VERA_ZONE_ROW) {
  const read = async (markup) => (await fresh(markup), text());
  process.stdout.write(
    JSON.stringify({
      offset: new Date(MOMENT).getTimezoneOffset(),
      naive: new Intl.DateTimeFormat('en', { day: 'numeric' }).format(new Date('2026-12-02')),
      instant: await read(host(MOMENT, ' day="numeric" hour="2-digit" minute="2-digit" hour-cycle="h23"')),
      day: await read(host('2026-12-02', ' date-style="long"')),
      dayElsewhere: await read(host('2026-12-02', ' date-style="long" time-style="short" time-zone="Pacific/Auckland"')),
      wall: await read(host('2026-12-02T23:30', ' day="numeric" hour="2-digit" minute="2-digit" hour-cycle="h23"')),
      paris: await read(host(MOMENT, ' day="numeric" hour="2-digit" minute="2-digit" hour-cycle="h23" time-zone="Europe/Paris"')),
    }),
  );
  process.exit(0);
}

test("an instant is in the reader's zone; a date alone, and a time with no offset, are moved by none", () => {
  const run = (TZ) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], { encoding: 'utf8', env: { ...process.env, TZ, VERA_ZONE_ROW: '1' } });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const west = run('America/Los_Angeles');
  const east = run('Pacific/Auckland');
  assert.deepEqual([west.offset, east.offset], [480, -780], 'CONTROL: the zones are the ones asked for');
  assert.deepEqual([west.naive, east.naive], ['1', '2'], 'CONTROL: the classic bug is there to make, west of Greenwich');
  assert.match(west.instant, /\b1\b.*18:30/);
  assert.match(east.instant, /\b2\b.*15:30/);
  for (const at of [west, east]) {
    assert.equal(at.day, 'December 2, 2026');
    assert.equal(at.dayElsewhere, 'December 2, 2026', 'nor by time-zone, and it has no time of day to show');
    assert.match(at.wall, /\b2\b.*23:30/);
    assert.match(at.paris, /\b2\b.*03:30/);
  }
});

test('a time with no offset names no zone, whatever asks for one (CONTROL: with an offset it is named)', async () => {
  for (const more of [' time-zone-name="short"', ' date-style="short" time-style="long"', ' date-style="short" time-style="full"', ' time-zone="Asia/Tokyo" time-zone-name="long"']) {
    await fresh(host('2026-12-02T10:00', more));
    assert.doesNotMatch(text(), /UTC|GMT|Coordinated|Japan/, more);
    assert.match(text(), /10:00/, more);
    await fresh(host(MOMENT, more.includes('time-zone=') ? more : `${more} time-zone="UTC"`));
    assert.match(text(), /UTC|GMT|Coordinated|Japan/, `CONTROL: ${more}`);
  }
});

test('with no attribute, a short date, and the time of day when there is one; each attribute is an Intl option', async () => {
  const of = (options, value = MOMENT) => new Intl.DateTimeFormat('en', options).format(new Date(value));
  const DAY = { year: 'numeric', month: 'short', day: 'numeric' };
  await fresh(host(MOMENT));
  assert.equal(text(), of({ ...DAY, hour: 'numeric', minute: '2-digit' }));
  await fresh(host('2026-12-02'));
  assert.equal(text(), of({ ...DAY, timeZone: 'UTC' }));
  await fresh(host(MOMENT, ' time-zone="UTC" time-zone-name="short"'));
  assert.equal(text(), of({ ...DAY, hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' }), 'how it shows, not what: the default parts stay');
  await fresh(host(MOMENT, ' date-style="full" time-style="long" time-zone="UTC"'));
  assert.equal(text(), of({ dateStyle: 'full', timeStyle: 'long', timeZone: 'UTC' }));
  await fresh(host(MOMENT, ' weekday="long" month="long" day="2-digit" year="2-digit" hour="2-digit" minute="2-digit" second="2-digit" hour-cycle="h23" time-zone="UTC"'));
  const parts = { weekday: 'long', month: 'long', day: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'UTC' };
  assert.equal(text(), of(parts));
  $('vera-local-time').setAttribute('time-zone', 'Asia/Tokyo');
  await settle();
  assert.equal(text(), of({ ...parts, timeZone: 'Asia/Tokyo' }), 'followed');
  $('time').dateTime = '2026-12-02T05:00:00Z';
  await settle();
  assert.equal(text(), of({ ...parts, timeZone: 'Asia/Tokyo' }, '2026-12-02T05:00:00Z'), 'and the datetime, as a property');
  assert.deepEqual(warned, []);
});

test('an option Intl refuses is left out and named once; the rest stand', async () => {
  await fresh(host(MOMENT, ' date-style="long" weekday="short" time-zone="UTC"'));
  assert.equal(text(), 'December 2, 2026', 'a style and a part cannot join: the part is left out');
  assert.deepEqual(codes(), isProduction ? [] : ['local-time-bad-option']);
  if (!isProduction) assert.match(warned[0], /weekday="short"/);
  $('time').setAttribute('datetime', '2026-12-03T02:30:00Z');
  await settle();
  assert.equal(text(), 'December 3, 2026', 'CONTROL: written again');
  assert.equal(warned.length, isProduction ? 0 : 1, 'and not said again');
  await fresh(host('2026-12-02', ' date-style="huge"'));
  assert.equal(text(), 'Dec 2, 2026', 'nothing stands: the default');
  await fresh(host(MOMENT, ' time-zone="Mars/Olympus" year="numeric"'));
  assert.equal(text(), '2026');
  if (!isProduction) assert.match(warned[0], /time-zone="Mars\/Olympus"/);
});

test("the language is the nearest lang, through a shadow host; the author's text node stays, and so does the last text", async () => {
  const of = (lang) => new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date('2026-12-02'));
  assert.notEqual(of('de'), of('en'), 'CONTROL');
  await fresh(`<div lang="de">${host('2026-12-02', ' date-style="long"')}</div>`);
  const time = $('time');
  const node = time.firstChild;
  assert.equal(node.data, of('de'));
  $('vera-local-time').lang = 'fr';
  await settle();
  assert.equal(time.firstChild, node);
  assert.equal(node.data, of('fr'));
  $('vera-local-time').remove();
  await settle();
  assert.equal(time.textContent, of('fr'));
  time.textContent = 'mine again';
  await settle();
  assert.equal(time.textContent, 'mine again', 'released');
  await fresh('<div lang="de"></div>');
  const root = $('div').attachShadow({ mode: 'open' });
  root.innerHTML = host('2026-12-02', ' date-style="long"');
  await settle();
  assert.equal(root.querySelector('time').textContent, of('de'));
});

test('development warns for each misuse and leaves the text; every well-formed spelling is silent', async () => {
  for (const [markup, code] of [
    ['<vera-local-time>today</vera-local-time>', 'local-time-no-time'],
    ['<vera-local-time><time>2026-12-02</time></vera-local-time>', 'local-time-no-time'],
    [host('2026-02-30'), 'local-time-bad-datetime'],
    [host('2026-12-02T10:00'), 'local-time-no-offset'],
    ['<vera-local-time><time datetime="2026-12-02"><b>2</b></time></vera-local-time>', 'local-time-markup'],
  ]) {
    await fresh(markup);
    assert.deepEqual(codes(), isProduction ? [] : [code], markup);
    if (!isProduction) assert.match(warned[0], /^\[vera\] /);
  }
  await fresh(host('2026-02-30'));
  assert.equal(text(), 'written');
  await fresh(host(MOMENT) + host('2026-12-02', ' date-style="short" time-style="short"'));
  assert.deepEqual(warned, []);
  assert.notEqual(text(), 'written', 'CONTROL: they were served');
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<time data-vera-local-time/);
});
