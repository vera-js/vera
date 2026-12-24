/**
 * **<vera-progress> in jsdom, through the built bundle, both builds**: the marks on the author's bar and their release,
 * the value text in step with attribute and property writes, its language and unit, the one announcement on completion
 * and everything that must stay silent, and the development warnings. Timers run on a clock the rows advance, so "said
 * nothing" is read after exactly the timers that would have said it. jsdom is the regression net: paint, the engines'
 * own reflection of `value`, and the accessibility tree are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

/** The window's timers on a clock: `advance(ms)` runs every timer due within `ms`, in due order, including ones they queue. */
const queue = new Map();
let now = 0;
let next = 0;
win.setTimeout = (fn, ms = 0) => (queue.set(++next, { fn, at: now + ms }), next);
win.clearTimeout = (id) => void queue.delete(id);
const advance = (ms) => {
  const until = now + ms;
  for (;;) {
    let first = null;
    for (const [id, timer] of queue) if (timer.at <= until && (first === null || timer.at < first[1].at)) first = [id, timer];
    if (first === null) break;
    queue.delete(first[0]);
    now = first[1].at;
    first[1].fn();
  }
  now = until;
};

const warned = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(progress-tag-goes)') ? goes : warned).push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/progress');

/** Past the announcement's write, and short of a message's removal (7 s). */
const LATER = 1000;
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await Promise.resolve();
  }
};
/** A fresh page: no region, no record, no timers, no warnings. Every row starts here. */
const fresh = async (markup = '') => {
  document.body.innerHTML = '';
  await settle();
  advance(60_000);
  queue.clear();
  delete document[Symbol.for('vera.announce')];
  warned.length = 0;
  document.body.innerHTML = markup;
  await settle();
};
const said = () => [...document.querySelectorAll('[data-vera-announce="polite"] > *')].map((message) => message.textContent);
const codes = () => warned.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);
const attrs = (el) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));
const $ = (selector) => document.querySelector(selector);
const VALUE = '<span data-vera-part="value"></span>';
const bar = (more = '') => `<progress aria-label="Upload"${more}></progress>`;
/** The one value text's content. */
const text = () => $('[data-vera-part="value"]').textContent;

test("the bar is the author's own node, marked while served from the host's attributes, followed, and released to what they wrote", async () => {
  await fresh();
  const host = document.createElement('vera-progress');
  for (const [name, value] of [['scale', 'lg'], ['variant', 'danger'], ['shape', 'circle'], ['data-vera-look', 'none']]) host.setAttribute(name, value);
  host.innerHTML = bar(' value="0.25"');
  const control = host.firstElementChild;
  const written = attrs(control);
  document.body.append(host);
  await settle();
  assert.equal(host.firstElementChild, control, 'the same node, where it was written');
  assert.equal(host.childNodes.length, 1, 'and nothing beside it');
  assert.deepEqual(attrs(control), {
    ...written,
    'data-vera-progress': 'lg',
    'data-vera-look': 'none',
    'data-vera-variant': 'danger',
    'data-vera-shape': 'circle',
    style: '--_vera-progress-at: 0.25;',
  });
  host.removeAttribute('data-vera-look');
  host.removeAttribute('shape');
  host.setAttribute('scale', 'sm');
  await settle();
  assert.deepEqual(attrs(control), { ...written, 'data-vera-progress': 'sm', 'data-vera-variant': 'danger' }, 'the host changed, and the marks with it');
  host.remove();
  await settle();
  assert.deepEqual(attrs(control), written, 'released');
});

test("an opt-out and an inline style the author wrote on the bar stay theirs through the ring's angle and its release", async () => {
  await fresh(`<vera-progress shape="circle" data-vera-look="none">${bar(' value="0.5" style="width: 50px;" data-vera-look="mine"')}</vera-progress>`);
  const control = $('progress');
  assert.equal(control.getAttribute('data-vera-look'), 'mine');
  assert.equal(control.style.getPropertyValue('--_vera-progress-at'), '0.5', 'CONTROL: the angle is written');
  assert.equal(control.style.width, '50px');
  $('vera-progress').remove();
  await settle();
  assert.equal(control.getAttribute('style'), 'width: 50px;');
  assert.equal(control.getAttribute('data-vera-look'), 'mine');
});

test('a mark the page wrote over ours while it was served is left to the page (CONTROL: one it did not touch goes back)', async () => {
  await fresh(`<vera-progress variant="neutral" data-vera-look="none">${bar(' data-vera-variant="theirs"')}</vera-progress>`);
  const control = $('progress');
  assert.equal(control.getAttribute('data-vera-variant'), 'neutral', 'CONTROL: served');
  control.setAttribute('data-vera-look', 'page');
  $('vera-progress').remove();
  await settle();
  assert.deepEqual([control.getAttribute('data-vera-look'), control.getAttribute('data-vera-variant')], ['page', 'theirs']);
});

test('a bar inside another component is that component\'s; the first of the host\'s own is served, and one swapped in later too', async () => {
  await fresh(`<vera-progress>${VALUE}<x-other><progress value="0.9"></progress>${VALUE}</x-other><p>${bar(' value="0.2"')}</p></vera-progress>`);
  const [other, mine] = document.querySelectorAll('progress');
  assert.equal(other.hasAttribute('data-vera-progress'), false);
  assert.equal(mine.hasAttribute('data-vera-progress'), true, 'CONTROL: the host\'s own is served');
  assert.equal(text(), '20%');
  assert.equal($('x-other [data-vera-part="value"]').textContent, '');
  const swapped = document.createElement('progress');
  swapped.setAttribute('aria-label', 'Upload');
  swapped.value = 0.6;
  mine.replaceWith(swapped);
  await settle();
  assert.equal(swapped.hasAttribute('data-vera-progress'), true);
  assert.equal(mine.hasAttribute('data-vera-progress'), false, 'the old one is released');
  assert.equal(text(), '60%');
  const late = document.createElement('b');
  late.setAttribute('data-vera-part', 'value');
  $('[data-vera-part="value"]').replaceWith(late);
  await settle();
  assert.equal(late.textContent, '60%', 'a value text that arrives later is filled');
});

test('the value text follows value and max, as properties and as attributes, in the next microtask, and empties when there is no value', async () => {
  await fresh(`<vera-progress>${VALUE}${bar(' value="10" max="100"')}</vera-progress>`);
  const control = $('progress');
  assert.equal(text(), '10%');
  control.value = 40;
  assert.equal(text(), '10%', 'not in the same task (the documented limit)');
  await Promise.resolve();
  assert.equal(text(), '40%', 'value as a property');
  control.max = 80;
  await Promise.resolve();
  assert.equal(text(), '50%', 'max as a property');
  control.setAttribute('value', '60');
  await Promise.resolve();
  assert.equal(text(), '75%', 'value as an attribute');
  control.setAttribute('max', '240');
  await Promise.resolve();
  assert.equal(text(), '25%', 'max as an attribute');
  control.removeAttribute('value');
  await Promise.resolve();
  assert.equal(text(), '', 'indeterminate');
  control.value = 240;
  await Promise.resolve();
  assert.equal(text(), '100%');
});

test('the value text is written into the text nodes there, which a framework may hold: none is removed (CONTROL: the text follows)', async () => {
  await fresh(`<vera-progress><span data-vera-part="value">a<!---->b</span>${bar(' value="10" max="100"')}</vera-progress>`);
  const part = $('[data-vera-part="value"]');
  const [first, , last] = part.childNodes;
  $('progress').value = 40;
  await Promise.resolve();
  assert.equal(text(), '40%', 'CONTROL');
  assert.deepEqual([part.childNodes[0] === first, part.childNodes[2] === last, last.data], [true, true, '']);
});

test('a value part that holds elements is left as written, and development says so', async () => {
  await fresh(`<vera-progress><span data-vera-part="value"><b>mine</b></span>${bar(' value="10" max="100"')}</vera-progress>`);
  $('progress').value = 40;
  await Promise.resolve();
  assert.equal($('[data-vera-part="value"]').innerHTML, '<b>mine</b>');
  advance(0);
  assert.deepEqual(codes(), isProduction ? [] : ['progress-value-markup']);
});

test('the ring\'s angle is written only where it differs (CONTROL: another value writes it)', async () => {
  await fresh(`<vera-progress shape="circle">${bar(' value="0.5"')}</vera-progress>`);
  const control = $('progress');
  const records = [];
  const watch = new MutationObserver((list) => records.push(...list));
  watch.observe(control, { attributes: true, attributeFilter: ['style'] });
  control.setAttribute('value', '0.5');
  await settle();
  assert.equal(watch.takeRecords().length + records.splice(0).length, 0, 'the same value');
  control.setAttribute('value', '0.75');
  await settle();
  watch.disconnect();
  assert.equal(control.style.getPropertyValue('--_vera-progress-at'), '0.75', 'CONTROL');
});

test('buffer: its share of max is written for the track, followed, dropped while busy and at release (CONTROL: none without it)', async () => {
  await fresh(`<vera-progress>${bar(' value="20" max="200"')}</vera-progress>`);
  const control = $('progress');
  const share = () => control.style.getPropertyValue('--_vera-progress-buffer');
  assert.equal(share(), '', 'CONTROL: no buffer');
  $('vera-progress').setAttribute('buffer', '100');
  await settle();
  assert.equal(share(), '0.5');
  $('vera-progress').setAttribute('buffer', '900');
  await settle();
  assert.equal(share(), '1', 'at most the whole bar');
  control.removeAttribute('value');
  await settle();
  assert.equal(share(), '', 'busy: none');
  control.setAttribute('value', '50');
  await settle();
  assert.equal(share(), '1', 'back');
  $('vera-progress').remove();
  await settle();
  assert.equal([share(), control.hasAttribute('style')].join(), ',false', 'given back');
});

test('a percentage is rounded down, so it is never "100%" early, and a value of exactly n% reads n', async () => {
  await fresh(`<vera-progress>${VALUE}${bar(' value="0.997"')}</vera-progress>`);
  assert.equal(text(), '99%');
  const control = $('progress');
  const wrong = [];
  for (let n = 0; n <= 100; n++) {
    control.value = n / 100;
    await Promise.resolve();
    if (text() !== `${n}%`) wrong.push([n, text()]);
  }
  assert.deepEqual(wrong, [], '0.29 * 100 is 28.999…: every whole percent reads itself');
  assert.equal(text(), '100%', 'CONTROL: the last was written');
});

test('the text is in the nearest language, through a shadow host, followed at the next value; a bad lang and none are the reader\'s own', async () => {
  const own = (n) => new Intl.NumberFormat(undefined, { style: 'percent' }).format(n);
  const of = (lang, n) => new Intl.NumberFormat(lang, { style: 'percent' }).format(n);
  assert.notEqual(of('de', 0.5), of('ar-EG', 0.5), 'CONTROL: the languages write it differently');
  assert.notEqual(of('de', 0.5), of('en', 0.5), 'CONTROL: so do these');
  await fresh(`<div lang="de"><vera-progress>${VALUE}${bar(' value="0.5"')}</vera-progress></div>`);
  assert.equal(text(), of('de', 0.5));
  $('div').setAttribute('lang', 'ar-EG');
  $('progress').value = 0.25;
  await settle();
  assert.equal(text(), of('ar-EG', 0.25));
  $('vera-progress').setAttribute('lang', 'de');
  await settle();
  assert.equal(text(), of('de', 0.25), 'a lang on the host is followed at once');
  $('vera-progress').setAttribute('lang', 'not a language');
  await settle();
  assert.equal(text(), own(0.25));
  await fresh('<div lang="ar-EG"></div>');
  const root = $('div').attachShadow({ mode: 'open' });
  root.innerHTML = `<vera-progress>${VALUE}${bar(' value="0.5"')}</vera-progress>`;
  await settle();
  assert.equal(root.querySelector('[data-vera-part="value"]').textContent, of('ar-EG', 0.5), 'from outside the shadow root');
});

test('unit writes the value in that unit, followed when it changes; one Intl does not know is a plain number, warned once', async () => {
  await fresh(`<div lang="de"><vera-progress unit="megabyte">${VALUE}${bar(' value="512.5" max="1200"')}</vera-progress></div>`);
  assert.equal(text(), new Intl.NumberFormat('de', { style: 'unit', unit: 'megabyte' }).format(512.5));
  assert.match(text(), /512,5/, 'CONTROL: the German comma');
  $('vera-progress').setAttribute('unit', 'second');
  await settle();
  assert.equal(text(), new Intl.NumberFormat('de', { style: 'unit', unit: 'second' }).format(512.5));
  assert.deepEqual(warned, []);
  $('vera-progress').setAttribute('unit', '<img src=x>');
  await settle();
  $('progress').value = 600.5;
  await settle();
  assert.equal(text(), '600,5');
  assert.equal($('img'), null);
  assert.deepEqual(codes(), isProduction ? [] : ['progress-bad-unit'], 'once, not once per value');
});

test('done-label is said once when a bar seen incomplete completes: no tick is said, nor a second completion', async () => {
  await fresh(`<vera-progress done-label=" Upload complete ">${VALUE}${bar(' value="0" max="100"')}</vera-progress>`);
  const control = $('progress');
  for (let n = 1; n < 100; n++) {
    control.value = n;
    await Promise.resolve();
  }
  advance(LATER);
  assert.equal(text(), '99%', 'CONTROL: every tick was followed');
  assert.deepEqual(said(), [], 'no tick is said');
  control.value = 100;
  await settle();
  advance(LATER);
  assert.deepEqual(said(), ['Upload complete']);
  control.value = 50;
  await settle();
  control.value = 100;
  await settle();
  advance(LATER);
  assert.deepEqual(said(), ['Upload complete'], 'at most once for one bar');
  const second = document.createElement('progress');
  second.setAttribute('aria-label', 'Upload');
  control.replaceWith(second);
  await settle();
  second.value = 1;
  await settle();
  advance(LATER);
  assert.deepEqual(said(), ['Upload complete', 'Upload complete'], 'a new bar is a new run');
});

test('nothing is said without done-label, nor for a bar served full', async () => {
  await fresh(`<vera-progress>${bar(' value="0"')}</vera-progress><vera-progress done-label="Full">${bar(' value="1"')}</vera-progress><vera-progress done-label="Control">${bar(' value="0"')}</vera-progress>`);
  const [plain, full, control] = document.querySelectorAll('progress');
  plain.value = 1;
  full.setAttribute('value', '1');
  control.value = 1;
  await settle();
  advance(LATER);
  assert.deepEqual(said(), ['Control'], 'CONTROL: only the third speaks');
});

test('a bar completed and removed in one task is said; a bar moved in its page after it was said, then written again, is not said again', async () => {
  await fresh(`<vera-progress id="a" done-label="First">${bar(' value="0"')}</vera-progress><vera-progress id="b" done-label="Second">${bar(' value="0"')}</vera-progress><div></div>`);
  $('#a progress').value = 1;
  $('#a').remove();
  await settle();
  advance(LATER);
  assert.deepEqual(said(), ['First']);
  $('#b progress').value = 1;
  await settle();
  $('div').append($('#b'));
  await settle();
  $('#b progress').setAttribute('value', '1');
  await settle();
  advance(LATER);
  assert.equal($('#b progress').hasAttribute('data-vera-progress'), true, 'CONTROL: still served where it moved');
  assert.deepEqual(said(), ['First', 'Second']);
});

test('a hostile done-label is text: no element is made from it', async () => {
  const hostile = '<img src=x onerror="globalThis.pwned=1">';
  await fresh(`<vera-progress>${bar(' value="0"')}</vera-progress>`);
  $('vera-progress').setAttribute('done-label', hostile);
  $('progress').value = 1;
  await settle();
  advance(LATER);
  assert.deepEqual(said(), [hostile]);
  assert.equal($('img'), null);
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<progress data-vera-progress/);
});

test('development warns for no bar, a bar with no name and a value text in a live region; every well-formed spelling is silent', async () => {
  await fresh(
    '<vera-progress></vera-progress><vera-progress><progress></progress></vera-progress>' +
      `<p role="status"><vera-progress>${VALUE}${bar()}</vera-progress></p>` +
      `<vera-progress><label for="p1">For</label><progress id="p1"></progress></vera-progress>` +
      '<vera-progress><label>Wrapped <progress></progress></label></vera-progress>' +
      `<p aria-live="off"><vera-progress>${VALUE}${bar()}</vera-progress></p>`,
  );
  assert.deepEqual(warned, [], 'not before the task a field around it would label it in');
  advance(0);
  assert.deepEqual(codes(), isProduction ? [] : ['progress-no-control', 'progress-no-name', 'progress-live-value'], warned.join(' | '));
  for (const line of warned) assert.match(line, /^\[vera\] /);
});
