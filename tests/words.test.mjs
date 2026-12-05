/**
 * **`words()`** keeps one plural rule and one number format per language for the page's life, so a kept one must answer
 * for its own language only: French puts 1.5 in "one" and writes 1 234,5; English puts it in "other" and writes 1,234.5.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

/** The sources name each other as the build writes them (`./language.js`): from a .ts, that is the .ts beside it. */
registerHooks({
  resolve: (specifier, context, next) => next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context),
});
const { words } = await import('../packages/components-utils/src/words.ts');

const { window } = new JSDOM('<div lang="en"><p id="en"></p></div><div lang="fr"><p id="fr"></p></div><p id="none"></p>');
const host = (id) => {
  const node = window.document.getElementById(id);
  node.setAttribute('said-one', 'one: {count}');
  node.setAttribute('said-other', 'other: {count}');
  return node;
};

test('each language keeps its own rules, whichever was asked first (CONTROL: English, then French, then English again)', () => {
  const said = (id) => words(host(id), 'said', ['{count}', '{count}'], { count: 1234.5 });
  const one = (id) => words(host(id), 'said', ['{count}', '{count}'], { count: 1.5 });
  assert.equal(one('en'), 'other: 1.5', 'CONTROL');
  assert.equal(one('fr'), 'one: 1,5');
  assert.equal(one('en'), 'other: 1.5', 'English after French');
  assert.equal(said('en'), 'other: 1,234.5');
  assert.equal(said('fr').replace(/\s/gu, ' '), 'other: 1 234,5');
});

test('no lang around the host is the reader\'s own, and a count of 1 in English is one', () => {
  assert.equal(words(host('en'), 'said', ['{count}', '{count}'], { count: 1 }), 'one: 1');
  assert.match(words(host('none'), 'said', ['{count}', '{count}'], { count: 2 }), /^(other|two|few|many): 2$/);
});
