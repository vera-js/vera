/**
 * **<vera-format-number> in jsdom, through the built bundle, both builds**: the attributes as Intl's options, what Intl
 * refuses, values written as attributes and as properties, the language, the author's nodes and the development
 * warnings. jsdom is the regression net; the engines' own Intl is the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
const warned = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(format-number-tag-goes)') ? goes : warned).push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/format-number');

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
const host = (value, more = '') => `<vera-format-number${more}><data value="${value}">written</data></vera-format-number>`;
const text = () => $('data').textContent;
const codes = () => warned.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);
const of = (value, options = {}, lang = 'en') => new Intl.NumberFormat(lang, options).format(value);

test('each attribute is an Intl option; currency, unit and percent say the style, the first of them winning', async () => {
  const rows = [
    ['1234.5', '', '1,234.5'],
    ['1234.5', ' currency="USD"', '$1,234.50'],
    ['-5', ' currency="USD" currency-sign="accounting"', '($5.00)'],
    ['2', ' currency="USD" currency-display="name"', of(2, { style: 'currency', currency: 'USD', currencyDisplay: 'name' })],
    ['88', ' unit="kilometer-per-hour" unit-display="long"', of(88, { style: 'unit', unit: 'kilometer-per-hour', unitDisplay: 'long' })],
    ['0.25', ' percent', '25%'],
    ['0.25', ' percent sign-display="always" minimum-fraction-digits="1"', '+25.0%'],
    ['1234567', ' notation="compact"', '1.2M'],
    ['1234567', ' notation="compact" compact-display="long" maximum-significant-digits="3"', '1.23 million'],
    ['2.678', ' maximum-fraction-digits="1"', '2.7'],
    ['2', ' currency="USD" unit="meter" percent', '$2.00'],
    ['7', ' minimum-integer-digits="3"', '007'],
    ['5', ' minimum-significant-digits="3"', '5.00'],
    ['1234', ' use-grouping="min2"', '1234'],
    ['1.9', ' maximum-fraction-digits="0" rounding-mode="floor"', '1'],
    ['1.23', ' minimum-fraction-digits="2" maximum-fraction-digits="2" rounding-increment="5"', '1.25'],
    ['5', ' minimum-fraction-digits="2" trailing-zero-display="stripIfInteger"', '5'],
    ['1.2345', ' maximum-fraction-digits="1" maximum-significant-digits="3" rounding-priority="lessPrecision"', '1.2'],
  ];
  for (const [value, more, expected] of rows) {
    await fresh(host(value, more));
    assert.equal(text(), expected, more);
    assert.deepEqual(warned, [], more);
  }
});

test('one formatter where every option stands, and the trial only when Intl refuses one (CONTROL: then it takes more)', async () => {
  const Real = Intl.NumberFormat;
  let made = 0;
  Intl.NumberFormat = new Proxy(Real, {
    construct(target, args) {
      made++;
      return Reflect.construct(target, args);
    },
  });
  try {
    const counts = [];
    for (const more of [' currency="EUR"', ' currency="EURO" minimum-fraction-digits="3"']) {
      document.body.innerHTML = '';
      await settle();
      made = 0;
      document.body.innerHTML = host('2', more);
      flush();
      await Promise.resolve();
      flush();
      counts.push(made);
      await settle();
    }
    assert.equal(counts[0], 1, 'every option stands');
    assert.ok(counts[1] > 1, 'CONTROL: one refused');
  } finally {
    Intl.NumberFormat = Real;
  }
});

test('an option Intl refuses is named while the value is too bad to write (CONTROL: a good value, the same)', async () => {
  for (const value of ['5', 'five']) {
    await fresh(host(value, ' currency="EURO"'));
    const expected = isProduction ? [] : value === '5' ? ['format-number-bad-option'] : ['format-number-bad-value', 'format-number-bad-option'];
    assert.deepEqual(codes(), expected, value);
  }
});

test('a value is followed as an attribute and as a property, and reaches Intl as text, so no digit is lost first', async () => {
  await fresh(host('1'));
  const node = $('data').firstChild;
  assert.equal(text(), '1');
  $('data').value = '2500';
  await Promise.resolve();
  assert.equal(text(), '2,500');
  $('data').setAttribute('value', '3500');
  await Promise.resolve();
  assert.equal(text(), '3,500');
  assert.equal($('data').firstChild, node, 'in the node the parser made');
  $('vera-format-number').setAttribute('currency', 'EUR');
  await Promise.resolve();
  assert.equal(text(), '€3,500.00');
  const long = '12345678901234567890';
  assert.notEqual(of(Number(long)), '12,345,678,901,234,567,890', 'CONTROL: a double loses digits here');
  await fresh(host(long));
  assert.equal(text(), '12,345,678,901,234,567,890');
});

test('an option Intl refuses is left out and named once; the rest stand', async () => {
  await fresh(host('1234.5', ' currency="EURO" minimum-fraction-digits="3"'));
  assert.equal(text(), '1,234.500');
  assert.deepEqual(codes(), isProduction ? [] : ['format-number-bad-option']);
  if (!isProduction) assert.match(warned[0], /currency="EURO"/);
  $('data').value = '7';
  await settle();
  assert.equal(text(), '7.000', 'CONTROL: written again');
  assert.equal(warned.length, isProduction ? 0 : 1, 'and not said again');
  await fresh(host('1.23456', ' minimum-fraction-digits="4" maximum-fraction-digits="2"'));
  assert.equal(text(), '1.2346', 'the minimum stands and the maximum under it goes');
  if (!isProduction) assert.match(warned[0], /maximum-fraction-digits="2"/);
});

test("the language is the nearest lang, through a shadow host; the last text stays when the element goes", async () => {
  assert.notEqual(of(1234.5, {}, 'de'), of(1234.5), 'CONTROL');
  await fresh(`<div lang="de">${host('1234.5')}</div>`);
  const data = $('data');
  assert.equal(text(), of(1234.5, {}, 'de'));
  $('vera-format-number').lang = 'en';
  await settle();
  assert.equal(text(), '1,234.5');
  $('vera-format-number').remove();
  await settle();
  assert.equal(data.textContent, '1,234.5');
  data.textContent = 'mine again';
  await settle();
  assert.equal(data.textContent, 'mine again', 'released');
  await fresh('<div lang="de"></div>');
  const root = $('div').attachShadow({ mode: 'open' });
  root.innerHTML = host('1234.5');
  await settle();
  assert.equal(root.querySelector('data').textContent, of(1234.5, {}, 'de'));
});

test('development warns for each misuse and leaves the text; every well-formed spelling is silent', async () => {
  for (const [markup, code] of [
    ['<vera-format-number>5</vera-format-number>', 'format-number-no-data'],
    ['<vera-format-number><data>5</data></vera-format-number>', 'format-number-no-data'],
    [host('1,234.5'), 'format-number-bad-value'],
    [host(''), 'format-number-bad-value'],
    [host('Infinity'), 'format-number-bad-value'],
    ['<vera-format-number><data value="5"><b>5</b></data></vera-format-number>', 'format-number-markup'],
  ]) {
    await fresh(markup);
    assert.deepEqual(codes(), isProduction ? [] : [code], markup);
    if (!isProduction) assert.match(warned[0], /^\[vera\] /);
  }
  await fresh(host('1,234.5'));
  assert.equal(text(), 'written');
  await fresh(host('-0.5') + host(' 12 ', ' percent') + host('1e3', ' unit="byte"'));
  assert.deepEqual(warned, []);
  assert.equal(text(), '-0.5', 'CONTROL: they were served');
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<data data-vera-format-number/);
});
