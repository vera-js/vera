/**
 * **The server's style writer holds one value to one declaration**, by CSS's own reading of strings, comments, escapes and `url(`
 * (`readStyle` in `packages/ssr/src/vera/views.ts`): through `setProperty`, through a property, and for an attribute or a `cssText`
 * that is read and written back.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePage } from '@verajs/ssr';
import { isOneDeclaration } from './css-one-declaration.mjs';

const element = () => parsePage('<!doctype html><html><head></head><body><p></p></body></html>').querySelector('p');
const MORE = 'top: 9px';

const REFUSED = {
  'a second declaration': `red; ${MORE}`,
  'a string that a line feed ends': `"a\n; ${MORE}; --x: "`,
  'a string that a carriage return ends': `"a\r; ${MORE}; --x: "`,
  'a string that a form feed ends': `'a\f; ${MORE}; --x: '`,
  "a string that a line break after a hex escape's space ends": `"\\a \n; ${MORE}; --x: "`,
  'quotes in comments': `red /* " */; ${MORE} /* " */`,
  'a quote in an address without quotes': `url(a" ); ${MORE}; --x: url(")`,
  'a parenthesis in an address without quotes': `url(( ); ${MORE}; --x: )`,
  'a comment never closed': 'red /* a',
  'a backslash at the end': 'red\\',
  'brackets closed in the wrong order': '([)]',
  'an escaped function name': 'u\\72l(a)',
  'a name that ends in url after a character above U+007F': '\u00A0url(a)',
  'a name that ends in url after U+0000': '\0url(a)',
};
const TAKEN = {
  'a word': 'red',
  'an escaped line feed in a string': '"a\\\nb"',
  'an escaped CR LF in a string': '"a\\\r\nb"',
  'a hex escape that takes the line break after it': '"\\a\n; b"',
  'a hex escape that takes a CR LF': '"\\a\r\n; b"',
  'an escaped quote': `'a\\'; b'`,
  'an address with quotes': 'url("data:image/svg+xml;base64,a")',
  'an address without quotes': 'url( data:image/png;base64,a )',
  'a semicolon in a comment': 'red /* ; */',
  'a quote in a comment': 'red /* " */',
  'nested functions': 'calc(1px + (var(--a) * 2))',
  'an escaped space at the end': 'a\\ ',
  'an escaped parenthesis in a name': 'a\\(',
  'a character past U+FFFF, escaped': '\\\u{1F600}',
};
const WRITES = {
  setProperty: (el, value) => el.style.setProperty('--v', value),
  'a property': (el, value) => (el.style.color = value),
};

for (const [way, write] of Object.entries(WRITES)) {
  test(`${way}: a value that is more than one declaration, or would run into the next, sets nothing`, () => {
    for (const [name, value] of Object.entries(REFUSED)) {
      const el = element();
      write(el, value);
      assert.equal(el.getAttribute('style'), null, name);
    }
  });
  test(`${way}: a value that is one declaration is written as it is, and stays when others are written after it`, () => {
    for (const [name, value] of Object.entries(TAKEN)) {
      const el = element();
      write(el, value);
      el.style.setProperty('margin', '0');
      el.style.setProperty('gap', '1px');
      assert.equal(el.getAttribute('style'), `${way === 'setProperty' ? '--v' : 'color'}: ${value}; margin: 0; gap: 1px;`, name);
    }
  });
}

test('an attribute, or a cssText, that is read and written back keeps its sound declarations, each its own', () => {
  const rows = [
    [`color: "a\n; ${MORE}`, `${MORE}; gap: 1px;`],
    [`color: "a\r; ${MORE}`, `${MORE}; gap: 1px;`],
    [`color: "a\f; ${MORE}`, `${MORE}; gap: 1px;`],
    [`color: url(a" ); ${MORE}; --x: ")"`, `${MORE}; --x: ")"; gap: 1px;`],
    [`color: red /* " */; ${MORE}`, `color: red /* " */; ${MORE}; gap: 1px;`],
    [`--x: a\\ ; ${MORE}`, `--x: a\\ ; ${MORE}; gap: 1px;`],
    [`--x: a\\ !important; ${MORE}`, `--x: a\\  !important; ${MORE}; gap: 1px;`],
    [`--x: a\\!important; ${MORE}`, `--x: a\\!important; ${MORE}; gap: 1px;`],
    [`--x: {a;b}; ${MORE}`, `--x: {a;b}; ${MORE}; gap: 1px;`],
    [`${MORE}; background: url(a`, `${MORE}; gap: 1px;`],
    [`content: "\\a\n;"; ${MORE}`, `content: "\\a\n;"; ${MORE}; gap: 1px;`],
  ];
  for (const [text, want] of rows) {
    const attribute = element();
    attribute.setAttribute('style', text);
    attribute.style.gap = '1px';
    assert.equal(attribute.getAttribute('style'), want, `the attribute ${JSON.stringify(text)}`);
    const whole = element();
    whole.style.cssText = text;
    whole.style.gap = '1px';
    assert.equal(whole.getAttribute('style'), want, `cssText ${JSON.stringify(text)}`);
  }
});

test('seeded pieces: a value is written exactly when it is one declaration', () => {
  const PIECES = ['"', "'", '(', ')', '(', ')', '[', ']', '{', ';', '!', '/*', '*/', '/* " */', '\\', '\\a\n', '\\a ', '\\\n', '\\\r\n', '\n', '\r', '\f', ' ',
    'url(', 'url("', 'url("a")', 'URL(', 'u\\72l(', '\u00E9url(', '#url(', '--url(', '\0url(', '5url(', '<!--', '-->', '\0', 'a', 'red', 'calc(', '\\)', '\\"', '/', '*', '\u{1F600}', '\u00A0', '\\ '];
  let seed = 7;
  const rand = (n) => Math.floor(((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n);
  const el = element();
  const seen = { taken: 0, refused: 0 };
  for (let i = 0; i < 20_000; i++) {
    const value = `a${Array.from({ length: 1 + rand(9) }, () => PIECES[rand(PIECES.length)]).join('')}`;
    el.setAttribute('style', '');
    el.style.setProperty('--v', value);
    const taken = el.getAttribute('style') !== '';
    assert.equal(taken, isOneDeclaration(value), JSON.stringify(value));
    seen[taken ? 'taken' : 'refused']++;
  }
  /** CONTROL: both outcomes. */
  assert.ok(seen.taken > 1000 && seen.refused > 1000, JSON.stringify(seen));
});

test('a value twice as long takes no more than about twice as long, whatever it holds', () => {
  const rows = [
    ...['"', '/*', '/* ', 'url(', '(', '\\', '\\111111', 'a\\a ', '"a\n', '!', 'a: b;', "url(a' "].map((piece) => ['', piece, '']),
    ['', '\\\\', 'a\\ '],
    ['', '\\\\', 'a !important'],
    ['', '\\\\', '\\!important'],
    ['', '! ', 'important'],
    ['url(', '\\11111 ', '"'],
    ['url(', '\\111111', ' a)'],
  ];
  for (const [before, piece, after] of rows) {
    const time = (length) => {
      const value = before + piece.repeat(Math.ceil(length / piece.length)) + after;
      let least = Infinity;
      for (let i = 0; i < 3; i++) {
        const el = element();
        const from = performance.now();
        el.style.setProperty('--v', value);
        el.setAttribute('style', `--v: ${value}; top: 0`);
        el.style.gap = '1px';
        least = Math.min(least, performance.now() - from);
      }
      return least;
    };
    const once = time(100_000);
    const twice = time(200_000);
    assert.ok(twice < once * 4 + 50, `${JSON.stringify([before, piece, after])}: ${once.toFixed(0)} ms, then ${twice.toFixed(0)} ms`);
  }
});

test('setProperty with an empty value, or null, removes the property, and undefined is a word', () => {
  for (const empty of ['', null]) {
    const el = element();
    el.style.setProperty('color', empty);
    assert.equal(el.getAttribute('style'), null, 'one that is not there');
    el.setAttribute('style', 'color: red; --x: 1; top: 0;');
    el.style.setProperty('color', empty);
    assert.equal(el.getAttribute('style'), '--x: 1; top: 0;');
    el.style.setProperty('--x', empty, 'important');
    assert.equal(el.getAttribute('style'), 'top: 0;', 'a custom property');
    el.style.setProperty('left', empty);
    assert.equal(el.getAttribute('style'), 'top: 0;', 'one that is not there beside another');
    el.style.setProperty('top', empty);
    assert.equal(el.getAttribute('style'), '');
  }
  const el = element();
  el.style.setProperty('--x', undefined);
  assert.equal(el.getAttribute('style'), '--x: undefined;');
});
