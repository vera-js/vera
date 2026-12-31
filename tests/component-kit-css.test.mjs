/** The sheet of a `./kit` file: rules that say the same selectors become one, and only where nothing on the page changes by it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastValues, parse, write } from '../scripts/component-kit-css.mjs';

const lines = (sheet, apart) => write(parse(sheet), [], undefined, '', apart).split('\n');
const heads = (sheet, apart) => lines(sheet, apart).filter((line) => line.endsWith('{')).map((line) => line.slice(0, -2));

test('kit css: two rules of one selector are one, at the first', () => {
  assert.deepEqual(lines(':host > a{color:red}:host > b{color:blue}:host > a{margin:0}'), [':host > a {', '  color: red;', '  margin: 0;', '}', ':host > b {', '  color: blue;', '}']);
});

test('kit css: a rule between them that the later one overrides sends the first down instead', () => {
  assert.deepEqual(lines(':host > a{padding:0}:host > [x]{color:red}:host > [y]{color:blue}:host > [x]{margin:0}'), [':host > a {', '  padding: 0;', '}', ':host > [x] {', '  color: red;', '  margin: 0;', '}', ':host > [y] {', '  color: blue;', '}'], 'CONTROL: nothing in the way');
  assert.deepEqual(heads(':host > [x]{padding:0}:host > [y]{color:blue}:host > [x]{color:red}'), [':host > [y]', ':host > [x]']);
});

test('kit css: they stay two where a rule between them competes with both, and it is said', () => {
  const apart = [];
  assert.deepEqual(heads(':host > [x]{color:red}:host > [y]{color:blue;margin:1px}:host > [x]{margin-top:0}', (each) => apart.push(each)), [':host > [x]', ':host > [y]', ':host > [x]']);
  assert.deepEqual(apart, [':host > [x]']);
  assert.deepEqual(heads(':host > [x]{color:red}:host > a[y]{color:blue;margin:1px}:host > [x]{margin-top:0}'), [':host > [x]', ':host > a[y]'], 'a heavier rule wins from either place');
});

test('kit css: a rule inside @media is in the way as any other', () => {
  assert.deepEqual(heads(':host > [x]{color:red}@media print{:host > [y]{color:blue;margin:1px}}:host > [x]{margin:0}').length, 4);
  assert.deepEqual(heads(':host > [x]{color:red}@media print{:host > [y]{padding:1px}}:host > [x]{margin:0}').length, 3);
});

test('kit css: a property both say is said once when it is said alike, and two values both stay in their order', () => {
  assert.deepEqual(lines(':host > a{color:red;margin:0}:host > a{color:red;top:0}'), [':host > a {', '  margin: 0;', '  color: red;', '  top: 0;', '}']);
  assert.deepEqual(lines(':host > a{height:100vh}:host > a{height:100dvb}'), [':host > a {', '  height: 100vh;', '  height: 100dvb;', '}'], 'the first is for an engine that does not know dvb');
});

/** Pairs of which one sets the other, or both name one thing: a rule between two with either is in the way of the other. */
const SAME = [
  ['font', 'line-height'], ['font', 'font-size'], ['place-items', 'align-items'], ['place-items', 'justify-items'], ['place-content', 'justify-content'], ['place-self', 'align-self'],
  ['gap', 'row-gap'], ['gap', 'column-gap'], ['grid-gap', 'row-gap'], ['columns', 'column-count'], ['flex-flow', 'flex-direction'], ['flex-flow', 'flex-wrap'], ['grid-area', 'grid-row-start'], ['grid-area', 'grid-column'],
  ['white-space', 'text-wrap'], ['word-wrap', 'overflow-wrap'], ['-webkit-user-select', 'user-select'], ['all', 'color'],
  ['min-width', 'min-inline-size'], ['max-height', 'max-block-size'], ['width', 'inline-size'], ['inset', 'top'], ['border', 'border-inline-start-color'], ['border-radius', 'border-start-end-radius'],
];
const OTHER = [['color', 'background-color'], ['row-gap', 'column-gap'], ['align-items', 'justify-items'], ['line-height', 'font-size'], ['width', 'border-width'], ['width', 'min-width'], ['flex-direction', 'flex-wrap'], ['all', '--x'], ['--x', '--x-y']];

test('kit css: a property that sets another is in the way of it, each way round', () => {
  /** Both moves are blocked when the rule between says a property of the first and one of the later: the first holds `one`, so does the later. */
  const count = (one, other) => heads(`:host > [x]{${one}:1}:host > [y]{${other}:2}:host > [x]{${one}:3}`).length;
  for (const [a, b] of SAME) assert.deepEqual([count(a, b), count(b, a)], [3, 3], `${a} and ${b}`);
  for (const [a, b] of OTHER) assert.deepEqual([count(a, b), count(b, a)], [2, 2], `${a} and ${b}`);
});

test('kit css: an at-rule with a name is no selector, and one that is not known is refused', () => {
  const slide = '@position-try --slide{position-area:none;inset-block-start:0}';
  assert.deepEqual(lines(`:host{top:0}@supports (top:0){${slide}:host > a{top:1px}}`), [':host {', '  top: 0;', '}', '@supports (top: 0) {', '  @position-try --slide {', '    position-area: none;', '    inset-block-start: 0;', '  }', '  :host > a {', '    top: 1px;', '  }', '}']);
  assert.throws(() => lines('@counter-style x{system:cyclic}'), /an at-rule this script doesn't know: @counter-style x/);
});

test('kit css: a mark is the tag once in a selector, and after that the same mark on a node inside', () => {
  const said = (selector, both) => write(parse(`${selector}{top:0}`), ['data-x'], both).split('\n').filter((line) => /[,{]$/.test(line)).map((line) => line.slice(0, line.endsWith(',') ? -1 : -2));
  assert.deepEqual(said('[data-x] :where([data-x] > a,b)::after'), [':host :where([data-x] > a, b)::after']);
  assert.deepEqual(said(':where([data-x]) [data-x]'), [':host [data-x]']);
  assert.deepEqual(said('[data-x]:hover > a'), [':host(:hover) > a'], 'CONTROL: the first is the tag');
  assert.deepEqual(said(':where([data-x] > a) b'), [':host > a b'], 'CONTROL: and inside a :where()');
});

test('kit css: of two values the last alone stays where every engine knows it, and both where one may not', () => {
  assert.equal(lastValues('a {\n  inline-size: .9em;\n  color: red;\n  inline-size: .45em;\n}'), 'a {\n  color: red;\n  inline-size: .45em;\n}');
  assert.equal(lastValues('@media print {\n  a {\n    border-width: 0 2px 2px 0;\n    border-width: 0;\n  }\n}'), '@media print {\n  a {\n    border-width: 0;\n  }\n}');
  for (const [first, second] of [['100vh', '100dvb'], ['.875em', 'round(.875em, 1px)'], ['-moz-available', 'stretch'], ['2em !important', '1em'], ['1px', 'var(--x)']]) {
    const rule = `a {\n  height: ${first};\n  height: ${second};\n}`;
    assert.equal(lastValues(rule), rule, `${first}, then ${second}`);
  }
  assert.equal(lastValues('a { content: "+"; content: "+" / ""; margin: 1px; margin-top: 2px }'), 'a { content: "+"; content: "+" / ""; margin: 1px; margin-top: 2px }');
});
