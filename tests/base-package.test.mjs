/**
 * **@vera-components/base, the file itself**: its colors are the shared tokens', every selector weighs nothing and is one an
 * engine reads, all of it is in the layer inside `vera`, and nothing in it is `!important`. What it does on a page is in
 * tests/browser/base.test.js.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ACCENT } from '../packages/components-utils/src/tokens.ts';
import { ROOT } from '../scripts/packages.mjs';
import { withoutCssComments } from './source-comments.mjs';

const css = withoutCssComments(readFileSync(`${ROOT}packages/base/base.css`, 'utf8'));
/** Each rule's selector list, the at-rules around it left out. */
const heads = [...css.matchAll(/([^{}]+)\{(?=[^{}]*\})/g)].map(([, head]) => head.trim());
/** The parts of a list at its commas, those inside a parenthesis or a bracket left alone. */
const partsOf = (list) => {
  const out = [''];
  let depth = 0;
  for (const letter of list) {
    if ('(['.includes(letter)) depth++;
    if (')]'.includes(letter)) depth--;
    if (letter === ',' && depth === 0) out.push('');
    else out[out.length - 1] += letter;
  }
  return out.map((one) => one.trim());
};
/** What is left of a selector once each `:where(…)` is taken out whole: anything there would have a weight. */
const weightOf = (selector) => {
  let out = '';
  for (let i = 0; i < selector.length; i++) {
    if (!selector.startsWith(':where(', i)) {
      out += selector[i];
      continue;
    }
    let depth = 0;
    for (i += ':where'.length; i < selector.length; i++) {
      if (selector[i] === '(') depth++;
      if (selector[i] === ')' && --depth === 0) break;
    }
  }
  return out.trim();
};

test('its fifteen rules are in the layer inside vera, and none is !important', () => {
  assert.match(css.trim(), /^@layer vera \{\s*@layer base \{[\s\S]*\}\s*\}$/);
  assert.equal(heads.length, 15);
  assert.ok(!css.includes('!important'));
});

/** A drop mark is drawn by a pseudo-element, which no `:where()` may hold: that alone may stand outside, and weighs as much as a type. */
test('every selector weighs nothing but its pseudo-element (CONTROL: one with a type or an attribute outside :where is seen)', () => {
  for (const head of heads) for (const part of partsOf(head)) assert.match(weightOf(part), /^(?:::before|::after)?$/, part);
  assert.equal(weightOf('td:where([a])'), 'td');
  assert.equal(weightOf(':where([a]) [b]'), '[b]');
});

test('the ring has the color of every other ring of ours', () => {
  const plain = (text) => text.replaceAll(/\s+/g, '');
  assert.ok(plain(css).includes(`var(--vera-focus,${plain(ACCENT)})`), ACCENT);
});
