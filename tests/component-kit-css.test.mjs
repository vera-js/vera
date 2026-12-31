/** The sheet of a `./kit` file: rules that say the same selectors become one, and only where nothing on the page changes by it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, write } from '../scripts/component-kit-css.mjs';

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

test('kit css: a property both say is said once, by the later one', () => {
  assert.deepEqual(lines(':host > a{color:red;margin:0}:host > a{color:blue}'), [':host > a {', '  margin: 0;', '  color: blue;', '}']);
});
