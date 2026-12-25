/**
 * **<vera-range> in jsdom, through the built bundle, both builds**: the marks on the author's input and their release, the
 * fill's two ends, every way the value is followed and the one way it is not, the value text's language and unit,
 * `aria-valuetext`, the ticks, two thumbs kept in order, and the development warnings. Timers run on a clock the rows advance. jsdom is the
 * regression net: it does not snap a value to its step, nor correct one when `min` or `max` changes, so those, paint, keys
 * and the accessibility tree are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

/** The window's timers on a clock: `advance()` runs every timer queued by now, in order, including ones they queue. */
const queue = new Map();
let next = 0;
win.setTimeout = (fn) => (queue.set(++next, fn), next);
win.clearTimeout = (id) => void queue.delete(id);
const advance = () => {
  for (const [id, fn] of queue) {
    queue.delete(id);
    fn();
  }
};

const warned = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(range-tag-goes)') ? goes : warned).push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/range');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await Promise.resolve();
  }
};
/** A fresh page: no timers, no warnings. Every row starts here. */
const fresh = async (markup = '') => {
  document.body.innerHTML = '';
  await settle();
  queue.clear();
  warned.length = 0;
  document.body.innerHTML = markup;
  await settle();
};
const codes = () => warned.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);
const attrs = (el) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));
const $ = (selector) => document.querySelector(selector);
const VALUE = '<span data-vera-part="value"></span>';
const slider = (more = ' value="40"') => `<input type="range" aria-label="Volume"${more}>`;
/** The fill's two ends, as written. */
const fill = (el = $('input')) => ['from', 'to'].map((end) => el.style.getPropertyValue(`--_vera-range-${end}`));
const text = () => $('[data-vera-part="value"]').textContent;
const number = (lang, n, more) => new Intl.NumberFormat(lang, more).format(n);

test("the slider is the author's own node, marked while served from the host's attributes, followed, and released to what they wrote", async () => {
  await fresh();
  const host = document.createElement('vera-range');
  for (const [name, value] of [['scale', 'lg'], ['variant', 'neutral'], ['orientation', 'vertical'], ['unit', 'percent'], ['data-vera-look', 'none']]) host.setAttribute(name, value);
  host.innerHTML = slider(' name="volume" min="0" max="200" step="10" value="50"');
  const control = host.firstElementChild;
  const written = attrs(control);
  document.body.append(host);
  await settle();
  assert.equal(host.firstElementChild, control, 'the same node, where it was written');
  assert.equal(host.childNodes.length, 1, 'and nothing beside it');
  const { style, 'aria-valuetext': spoken, ...rest } = attrs(control);
  assert.deepEqual(rest, { ...written, 'data-vera-range': 'lg', 'data-vera-look': 'none', 'data-vera-variant': 'neutral', 'data-vera-orientation': 'vertical' });
  assert.match(style, /--_vera-range-to/, 'CONTROL: the fill is written');
  assert.equal(spoken, number(undefined, 50, { style: 'unit', unit: 'percent' }), 'CONTROL: so is the spoken value');
  for (const name of ['orientation', 'unit', 'data-vera-look']) host.removeAttribute(name);
  host.setAttribute('scale', 'sm');
  await settle();
  const { style: after, ...now } = attrs(control);
  assert.deepEqual(now, { ...written, 'data-vera-range': 'sm', 'data-vera-variant': 'neutral' }, 'the host changed, and the marks with it');
  assert.match(after, /--_vera-range-to/);
  host.remove();
  await settle();
  assert.deepEqual(attrs(control), written, 'released, with nothing left in style');
});

test('an opt-out, an inline style and an aria-valuetext the author wrote stay theirs through the serving and its release', async () => {
  await fresh(`<vera-range unit="percent">${slider(' value="50" style="width: 50px;" data-vera-look="mine" aria-valuetext="half"')}</vera-range>`);
  const control = $('input');
  assert.deepEqual(fill(), ['-1', '0.5'], 'CONTROL: it is served');
  assert.deepEqual([control.style.width, control.getAttribute('data-vera-look'), control.getAttribute('aria-valuetext')], ['50px', 'mine', 'half']);
  $('vera-range').remove();
  await settle();
  assert.deepEqual([control.getAttribute('style'), control.getAttribute('data-vera-look'), control.getAttribute('aria-valuetext')], ['width: 50px;', 'mine', 'half']);
});

test('a mark the page wrote over ours while it was served is left to the page (CONTROL: one it did not touch goes back)', async () => {
  await fresh(`<vera-range variant="neutral" data-vera-look="none">${slider(' data-vera-variant="theirs"')}</vera-range>`);
  const control = $('input');
  assert.equal(control.getAttribute('data-vera-variant'), 'neutral', 'CONTROL: served');
  control.setAttribute('data-vera-look', 'page');
  $('vera-range').remove();
  await settle();
  assert.deepEqual([control.getAttribute('data-vera-look'), control.getAttribute('data-vera-variant')], ['page', 'theirs']);
});

test("a slider inside another component is that component's; the first of the host's own is served, and one swapped in later too", async () => {
  await fresh(`<vera-range>${VALUE}<x-other>${slider(' value="90"')}</x-other><input type="text"><p>${slider(' value="20"')}</p></vera-range>`);
  const [other, typed, mine] = document.querySelectorAll('input');
  assert.deepEqual([other, typed, mine].map((el) => el.hasAttribute('data-vera-range')), [false, false, true], 'CONTROL: the third is served');
  assert.equal(text(), '20');
  const holder = document.createElement('div');
  holder.innerHTML = slider(' value="60"');
  const swapped = holder.firstElementChild;
  mine.replaceWith(swapped);
  await settle();
  assert.equal(swapped.hasAttribute('data-vera-range'), true);
  assert.equal(mine.hasAttribute('data-vera-range'), false, 'the old one is released');
  assert.equal(mine.hasAttribute('style'), false);
  assert.equal(text(), '60');
});

test("the fill runs from min to the thumb on the input's own scale, absent limits being 0 and 100; a scale with no length is empty", async () => {
  for (const [more, want] of [
    [' value="40"', ['-1', '0.4']],
    [' min="-50" max="50" value="-25"', ['-1', '0.25']],
    [' min="10px" max="nonsense" value="55"', ['-1', '0.5']],
    [' min="5" max="5" value="5"', ['-1', '0']],
  ]) {
    await fresh(`<vera-range>${slider(more)}</vera-range>`);
    assert.deepEqual(fill(), want, more);
  }
});

test('origin starts the fill elsewhere, either way from it; at an end it goes past it, to the end of the track', async () => {
  for (const [origin, value, want] of [
    ['0', '25', ['0.5', '0.75']],
    ['0', '-25', ['0.25', '0.5']],
    ['50', '-25', ['0.25', '2']],
    ['-50', '-25', ['-1', '0.25']],
    ['-900', '-25', ['-1', '0.25']],
    ['nonsense', '-25', ['-1', '0.25']],
  ]) {
    await fresh(`<vera-range origin="${origin}">${slider(` min="-50" max="50" value="${value}"`)}</vera-range>`);
    assert.deepEqual(fill(), want, `origin ${origin}, value ${value}`);
  }
  $('vera-range').setAttribute('origin', '0');
  await settle();
  assert.deepEqual(fill(), ['0.25', '0.5'], 'followed');
});

test('the value is followed in the input event, and in the microtask after an attribute is written', async () => {
  await fresh(`<vera-range>${VALUE}${slider()}</vera-range>`);
  const control = $('input');
  const read = () => [text(), fill()[1]];
  assert.deepEqual(read(), ['40', '0.4']);
  control.value = '50';
  control.dispatchEvent(new Event('input', { bubbles: true }));
  assert.deepEqual(read(), ['50', '0.5'], 'in the event');
  control.max = '200';
  assert.deepEqual(read(), ['50', '0.5'], 'not in the same task (the documented limit)');
  await Promise.resolve();
  assert.deepEqual(read(), ['50', '0.25'], 'max');
  control.min = '-100';
  await Promise.resolve();
  assert.deepEqual(read(), ['50', '0.5'], 'min');
  await fresh(`<vera-range>${VALUE}${slider()}</vera-range>`);
  $('input').setAttribute('value', '70');
  await Promise.resolve();
  assert.deepEqual(read(), ['70', '0.7'], 'the attribute, of a slider nobody moved');
});

/** The stated limit: the property is not reflected. Each thing that does read it again is shown to. */
test("a script's value write alone is not followed; an input event that does not bubble, a change, focus and pageshow each read it", async () => {
  await fresh(`<vera-range>${VALUE}${slider()}</vera-range>`);
  const control = $('input');
  let n = 40;
  const heard = [];
  document.body.addEventListener('input', () => heard.push('input'), { once: true });
  for (const [name, tell] of [
    ['input', () => control.dispatchEvent(new Event('input'))],
    ['change', () => control.dispatchEvent(new Event('change'))],
    ['focusin', () => control.focus()],
    ['pageshow', () => win.dispatchEvent(new Event('pageshow'))],
  ]) {
    const before = text();
    control.value = String(++n);
    await settle();
    assert.equal(text(), before, `${name}: CONTROL: not followed by itself`);
    tell();
    assert.equal(text(), String(n), name);
    assert.deepEqual(fill(), ['-1', String(n / 100)], name);
  }
  assert.deepEqual(heard, [], "the page's own delegated listener was not called");
  $('input').dispatchEvent(new Event('input', { bubbles: true }));
  assert.deepEqual(heard, ['input'], 'CONTROL: it hears one that bubbles');
});

test("a reset of the input's form is followed a task later, a form joined by attribute included; another form's is not its", async () => {
  await fresh(`<form id="f"></form><form id="g"></form><vera-range>${VALUE}${slider()}</vera-range>`);
  const control = $('input');
  const move = () => {
    control.value = '90';
    control.dispatchEvent(new Event('input'));
  };
  control.setAttribute('form', 'f');
  move();
  assert.equal(text(), '90', 'CONTROL: moved');
  advance();
  $('#g').reset();
  assert.equal(queue.size, 0, "another form's reset queues nothing");
  $('#f').reset();
  assert.equal(queue.size, 1, 'CONTROL: its own does');
  advance();
  assert.deepEqual([text(), fill()[1]], ['40', '0.4']);
});

test("a connected element listens on the input's root and window, and leaving takes every listener off", async () => {
  const held = new Map();
  const restore = [];
  for (const target of [document, win]) {
    const { addEventListener, removeEventListener } = target;
    target.addEventListener = function (type, fn, ...rest) {
      if (type === 'reset' || type === 'pageshow') held.set(fn, type);
      return addEventListener.call(this, type, fn, ...rest);
    };
    target.removeEventListener = function (type, fn, ...rest) {
      held.delete(fn);
      return removeEventListener.call(this, type, fn, ...rest);
    };
    restore.push(() => {
      delete target.addEventListener;
      delete target.removeEventListener;
      if (target.addEventListener !== addEventListener) Object.assign(target, { addEventListener, removeEventListener });
    });
  }
  try {
    await fresh(`<vera-range>${slider()}</vera-range>`);
    assert.deepEqual([...held.values()].sort(), ['pageshow', 'reset'], 'CONTROL: both are held while connected');
    $('vera-range').remove();
    await settle();
    assert.deepEqual([...held.values()], []);
  } finally {
    for (const put of restore) put();
  }
});

test('the text is in the nearest language, through a shadow host, followed at the next value; a bad lang is the reader\'s own', async () => {
  assert.notEqual(number('de', 0.5), number('ar-EG', 0.5), 'CONTROL: the languages write it differently');
  const half = slider(' step="0.1" value="1.5"');
  await fresh(`<div lang="de"><vera-range>${VALUE}${half}</vera-range></div>`);
  assert.equal(text(), '1,5');
  $('div').setAttribute('lang', 'ar-EG');
  $('input').value = '2.5';
  $('input').dispatchEvent(new Event('input'));
  assert.equal(text(), number('ar-EG', 2.5));
  $('vera-range').setAttribute('lang', 'de');
  await settle();
  assert.equal(text(), '2,5', 'a lang on the host is followed at once');
  $('vera-range').setAttribute('lang', 'not a language');
  await settle();
  assert.equal(text(), number(undefined, 2.5));
  await fresh('<div lang="ar-EG"></div>');
  const root = $('div').attachShadow({ mode: 'open' });
  root.innerHTML = `<vera-range>${VALUE}${half}</vera-range>`;
  await settle();
  assert.equal(root.querySelector('span').textContent, number('ar-EG', 1.5), 'from outside the shadow root');
});

test("a small step's value is written in full, and 0.1 stays 0.1", async () => {
  await fresh(`<vera-range lang="en">${VALUE}${slider(' max="1" step="0.0001" value="0.1234"')}</vera-range>`);
  assert.equal(text(), '0.1234');
  const wrong = [];
  for (let n = 0; n <= 100; n++) {
    $('input').value = String(n / 100);
    $('input').dispatchEvent(new Event('input'));
    if (text() !== String(n / 100)) wrong.push([n / 100, text()]);
  }
  assert.deepEqual(wrong, []);
  assert.equal(text(), '1', 'CONTROL: the last was written');
});

test('unit is in the text and in aria-valuetext, which agree at every read; with no unit nothing is written to speak', async () => {
  const degrees = (n) => number('de', n, { style: 'unit', unit: 'degree' });
  await fresh(`<div lang="de"><vera-range unit="degree">${VALUE}${slider()}</vera-range></div>`);
  const read = () => [text(), $('input').getAttribute('aria-valuetext')];
  assert.deepEqual(read(), [degrees(40), degrees(40)]);
  $('input').value = '50';
  $('input').dispatchEvent(new Event('input'));
  assert.deepEqual(read(), [degrees(50), degrees(50)]);
  $('span').remove();
  $('input').value = '60';
  $('input').dispatchEvent(new Event('input'));
  await settle();
  assert.equal($('input').getAttribute('aria-valuetext'), degrees(60), 'without a value text too');
  $('vera-range').removeAttribute('unit');
  await settle();
  assert.equal($('input').hasAttribute('aria-valuetext'), false);
});

test('elements in the value part are replaced, never left showing an old value, and development says so (CONTROL: a part that holds only text says nothing)', async () => {
  await fresh(`<vera-range>${slider()}<span data-vera-part="value"><b>7</b></span></vera-range>`);
  const part = $('[data-vera-part="value"]');
  assert.equal(part.innerHTML, number(undefined, 40));
  assert.deepEqual(codes(), isProduction ? [] : ['range-value-markup']);
  warned.length = 0;
  part.innerHTML = `<font><font>${number(undefined, 40)}</font></font>`;
  await settle();
  assert.equal(part.childElementCount, 1, 'CONTROL: a wrapped text that says the value is left');
  assert.deepEqual(codes(), [], 'and nothing is said of it');
  $('input').value = '41';
  $('input').dispatchEvent(new win.Event('input', { bubbles: true }));
  assert.equal(part.innerHTML, number(undefined, 41), 'a wrapped text does not keep the old value');
  assert.deepEqual(codes(), [], 'said once a host, not at each step a translator wraps again');
  await fresh(`<vera-range>${slider()}<span data-vera-part="value">7</span></vera-range>`);
  assert.equal(text(), number(undefined, 40), 'CONTROL: written');
  assert.deepEqual(codes(), [], 'CONTROL');
});

test('a unit Intl does not know is a plain number, warned once, and a hostile one is only text', async () => {
  await fresh(`<vera-range lang="de">${VALUE}${slider(' step="0.5" value="40.5"')}</vera-range>`);
  $('vera-range').setAttribute('unit', '<img src=x>');
  await settle();
  $('input').value = '41.5';
  $('input').dispatchEvent(new Event('input'));
  assert.equal(text(), '41,5');
  assert.equal($('img'), null);
  assert.deepEqual(codes(), isProduction ? [] : ['range-bad-unit'], 'once, not once per value');
});

test("one tick for each of the datalist's options on the scale, in order; followed when they change; none without a list", async () => {
  const option = (value) => `<option value="${value}"></option>`;
  await fresh(`<vera-range>${slider(' list="l" min="0" max="200"')}<datalist id="l">${['150', '50', 'fifty', '', '300', '-1'].map(option).join('')}</datalist></vera-range>`);
  const ticks = () => $('input').style.getPropertyValue('--_vera-range-ticks');
  /** Each tick names its share twice: its two edges. */
  const shares = () => [...ticks().matchAll(/\+ ([\d.]+)\*\(100%/g)].map((match) => match[1]);
  assert.deepEqual(shares(), ['0.25', '0.25', '0.75', '0.75']);
  $('datalist').insertAdjacentHTML('beforeend', option('200'));
  await settle();
  assert.deepEqual(shares(), ['0.25', '0.25', '0.75', '0.75', '1', '1'], 'an option added');
  $('option').setAttribute('value', '100');
  await settle();
  assert.deepEqual(shares(), ['0.25', '0.25', '0.5', '0.5', '1', '1'], 'an option changed');
  $('input').removeAttribute('list');
  await settle();
  assert.equal(ticks(), '');
});

/** Two sliders, the low end and the high, with what each has beside its name. */
const two = (low, high, host = '') => `<vera-range${host}>${VALUE}<input type="range" aria-label="Lowest"${low}><input type="range" aria-label="Highest"${high}></vera-range>`;
const ends = () => [...document.querySelectorAll('input')].map((el) => el.value);
const move = (el, value, type = 'input') => {
  el.value = value;
  el.dispatchEvent(new Event(type, { bubbles: true }));
};

test('two sliders are one: each is marked with its end, both have the fill between the thumbs, and all of it is given back (CONTROL: one slider has none of it)', async () => {
  await fresh(`<vera-range>${slider()}</vera-range>`);
  assert.deepEqual(Object.keys(attrs($('vera-range'))), [], 'CONTROL');
  assert.equal($('input').hasAttribute('data-vera-range-end'), false, 'CONTROL');
  assert.equal($('input').style.getPropertyValue('--_vera-range-cut'), '', 'CONTROL');
  await fresh(two(' value="20"', ' value="80"', ' scale="lg" variant="neutral" unit="percent"'));
  const host = $('vera-range');
  const [low, high] = document.querySelectorAll('input');
  assert.equal(host.hasAttribute('data-vera-range-pair'), true);
  for (const [el, end] of [[low, 'low'], [high, 'high']]) {
    assert.deepEqual(['data-vera-range', 'data-vera-range-end', 'data-vera-variant'].map((name) => el.getAttribute(name)), ['lg', end, 'neutral']);
    assert.deepEqual(fill(el), ['0.2', '0.8']);
    assert.equal(el.style.getPropertyValue('--_vera-range-cut'), '0.5');
  }
  host.remove();
  await settle();
  assert.deepEqual([low, high].map(attrs), [
    { type: 'range', 'aria-label': 'Lowest', value: '20' },
    { type: 'range', 'aria-label': 'Highest', value: '80' },
  ]);
  assert.deepEqual(Object.keys(attrs(host)).sort(), ['scale', 'unit', 'variant']);
});

test('neither thumb passes the other: a page listener on the input or above it reads the value it stopped at, in input and in change', async () => {
  await fresh(two(' value="20"', ' value="80"'));
  const [low, high] = document.querySelectorAll('input');
  const heard = [];
  const early = [];
  const outside = (event) => early.push(event.target.value);
  const above = (event) => heard.push(event.target.value);
  for (const el of [low, high]) for (const type of ['input', 'change']) el.addEventListener(type, () => heard.push(el.value));
  document.addEventListener('input', outside, true);
  document.addEventListener('input', above);
  try {
    move(low, '95');
    assert.deepEqual([ends(), heard.splice(0), early.splice(0)], [['80', '80'], ['80', '80'], ['95']], 'low; and the documented exception, a capture listener above');
    move(low, '30');
    assert.deepEqual([ends(), heard.splice(0)], [['30', '80'], ['30', '30']], 'CONTROL: one that passes nothing is left');
    move(high, '10', 'change');
    assert.deepEqual([ends(), heard.splice(0)], [['30', '30'], ['30']], 'high');
    assert.deepEqual([fill(low), fill(high)], [['0.3', '0.3'], ['0.3', '0.3']]);
  } finally {
    document.removeEventListener('input', outside, true);
    document.removeEventListener('input', above);
  }
});

test('a thumb held at the other is told by one change once it is let go, where the engine fires none, as WebKit does (CONTROL: not beside the engine\'s own, nor for one that was not held)', async () => {
  await fresh(two(' value="20"', ' value="80"'));
  const [low] = document.querySelectorAll('input');
  const heard = [];
  document.querySelector('vera-range').addEventListener('change', (event) => heard.push([event.target === low, event.target.value]));
  const letGo = (type) => {
    document.dispatchEvent(new win.Event(type, { bubbles: true }));
    advance();
    return heard.splice(0);
  };
  for (const type of ['pointerup', 'pointercancel', 'keyup']) {
    move(low, '95');
    assert.deepEqual(letGo(type), [[true, '80']], type);
    assert.deepEqual(letGo(type), [], 'once');
  }
  move(low, '95');
  move(low, '95', 'change');
  assert.deepEqual(letGo('pointerup'), [[true, '80']], 'CONTROL: the engine\'s own alone');
  move(low, '30');
  assert.deepEqual(letGo('pointerup'), [], 'CONTROL: not held');
});

test('values in the wrong order with nobody to say which moved trade places: as served, at a reset, at focus', async () => {
  await fresh(`<form>${two(' value="80"', ' value="20"')}</form>`);
  const [low, high] = document.querySelectorAll('input');
  assert.deepEqual(ends(), ['20', '80'], 'as served');
  assert.deepEqual([low, high].map((el) => el.getAttribute('value')), ['80', '20'], 'the attributes are as written');
  move(low, '50');
  advance();
  $('form').reset();
  assert.deepEqual(ends(), ['80', '20'], 'CONTROL: the reset put them back');
  advance();
  assert.deepEqual([ends(), fill(low), text()], [['20', '80'], ['0.2', '0.8'], new Intl.NumberFormat().formatRange(20, 80)], 'a reset');
  low.value = '90';
  low.focus();
  assert.deepEqual(ends(), ['80', '90'], 'focus');
});

test('of two thumbs at one end of the track, the one that can move has all of it', async () => {
  const cut = async (low, high) => {
    await fresh(two(` value="${low}"`, ` value="${high}"`));
    return [...document.querySelectorAll('input')].map((el) => el.style.getPropertyValue('--_vera-range-cut'));
  };
  assert.deepEqual(await cut(0, 0), ['-1', '-1'], 'the high end');
  assert.deepEqual(await cut(100, 100), ['2', '2'], 'the low end');
  assert.deepEqual(await cut(50, 50), ['0.5', '0.5'], 'CONTROL: elsewhere each has its side');
  assert.deepEqual(await cut(0, 100), ['0.5', '0.5'], 'CONTROL');
});

test('the value text is both, as the language writes a range, and one number when they are equal; each aria-valuetext is its own', async () => {
  const percent = new Intl.NumberFormat('de', { style: 'unit', unit: 'percent' });
  assert.notEqual(percent.formatRange(50, 50), percent.format(50), 'CONTROL: a range of one number is written as about that number');
  await fresh(two(' value="20"', ' value="80"', ' lang="de" unit="percent"'));
  const [low, high] = document.querySelectorAll('input');
  const spoken = () => [low, high].map((el) => el.getAttribute('aria-valuetext'));
  assert.deepEqual([text(), spoken()], [percent.formatRange(20, 80), [percent.format(20), percent.format(80)]]);
  move(low, '99');
  assert.deepEqual([text(), spoken()], [percent.format(80), [percent.format(80), percent.format(80)]]);
  $('vera-range').removeAttribute('unit');
  await settle();
  assert.deepEqual(spoken(), [null, null]);
  await fresh(two(' value="20"', ' value="80" aria-valuetext="eighty"', ' lang="de" unit="percent"'));
  assert.deepEqual([...document.querySelectorAll('input')].map((el) => el.getAttribute('aria-valuetext')), [percent.format(20), 'eighty'], "the author's own is left");
});

test('with the look off, on the element or on one input, nothing is laid over anything, and they still stop at each other', async () => {
  for (const [host, high] of [[' data-vera-look="none"', ''], ['', ' data-vera-look="none"']]) {
    await fresh(two(' value="20"', ` value="80"${high}`, host));
    assert.equal(document.querySelectorAll('[data-vera-range-end],[data-vera-range-pair]').length, 0);
    move($('input'), '95');
    assert.deepEqual(ends(), ['80', '80']);
  }
});

test('a second slider added later is served and one removed is given back; the one left is a slider of one thumb', async () => {
  await fresh(`<vera-range>${VALUE}${slider(' value="20"')}</vera-range>`);
  const host = $('vera-range');
  host.insertAdjacentHTML('beforeend', slider(' value="80"'));
  await settle();
  const [low, high] = document.querySelectorAll('input');
  assert.deepEqual([low, high].map((el) => el.getAttribute('data-vera-range-end')), ['low', 'high']);
  low.remove();
  await settle();
  assert.deepEqual(attrs(low), { type: 'range', 'aria-label': 'Volume', value: '20' }, 'given back');
  assert.deepEqual([high.hasAttribute('data-vera-range-end'), host.hasAttribute('data-vera-range-pair'), high.style.getPropertyValue('--_vera-range-cut')], [false, false, '']);
  assert.deepEqual([fill(high), text()], [['-1', '0.8'], number(undefined, 80)], 'the one left fills from min');
});

test("the ticks are one list's on both sliders: the first's, or else the second's", async () => {
  await fresh(`${two(' value="20"', ' value="80" list="l"')}<datalist id="l"><option value="50"></option></datalist>`);
  const drawn = [...document.querySelectorAll('input')].map((el) => el.style.getPropertyValue('--_vera-range-ticks'));
  assert.match(drawn[0], /0\.5\*/);
  assert.equal(drawn[0], drawn[1]);
});

test('development warns for no slider, no name, a third slider, two with different limits, a value text in a live region and one in a label; every well-formed spelling is silent', async () => {
  await fresh(
    '<vera-range></vera-range><vera-range><input type="range"></vera-range>' +
      `<vera-range>${slider()}${slider()}${slider()}</vera-range>` +
      `<vera-range>${slider(' max="50" value="10"')}${slider()}</vera-range>` +
      `<vera-range>${slider(' min="0" max="100" step="5"')}${slider()}</vera-range>` +
      `<vera-range><output data-vera-part="value"></output>${slider()}</vera-range>` +
      '<vera-range><label for="r1">For</label><input type="range" id="r1"></vera-range>' +
      '<vera-range><label>Wrapped <input type="range"></label></vera-range>' +
      `<vera-range><output aria-live="off" data-vera-part="value"></output>${slider()}</vera-range>` +
      `<vera-range>${slider()}<x-other>${slider()}</x-other></vera-range>` +
      '<vera-range><label>Volume <span data-vera-part="value"></span><input type="range"></label></vera-range>',
  );
  assert.deepEqual(warned, [], 'not before the task a field around it would label it in');
  advance();
  assert.deepEqual(codes(), isProduction ? [] : ['range-no-control', 'range-no-name', 'range-third-input', 'range-two-scales', 'range-live-value', 'range-value-in-label'], warned.join(' | '));
  for (const line of warned) assert.match(line, /^\[vera\] /);
  assert.deepEqual(
    [...document.querySelectorAll('vera-range')[2].children].map((el) => el.hasAttribute('data-vera-range')),
    [true, true, false],
    'the third slider is left as written',
  );
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<input type="range" data-vera-range/);
});
