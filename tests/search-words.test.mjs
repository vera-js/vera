/**
 * **The words people look for a component by** (`scripts/sync-search-words.mjs`): every component has some in its `keywords`, a word that leads
 * to several says which is for what, and the list in `llms.txt` is what the packages say.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APART, byWord, problemsOf, searchWords, withWords } from '../scripts/sync-search-words.mjs';
import { ROOT } from '../scripts/packages.mjs';

const list = searchWords();

test('every public component has words, in one form, and a word that leads to several says which is for what', () => {
  assert.ok(list.length >= 85, `only ${list.length} components found: the scan is broken`);
  assert.deepEqual(problemsOf(list), []);
  const leads = new Map(byWord(list).map(({ word, names }) => [word, names]));
  assert.deepEqual(leads.get('segmented control'), ['radio-group']);
  assert.deepEqual(leads.get('dropdown'), ['menu', 'select']);
});

test('CONTROL: each fault is seen', () => {
  const faults = (planted, apart = {}) => problemsOf(planted, apart);
  assert.match(faults([{ name: 'a', words: [] }]).join(), /a: no word/);
  assert.match(faults([{ name: 'a', words: ['Big'] }]).join(), /not in lower case/);
  assert.match(faults([{ name: 'a', words: ['x', 'x'] }]).join(), /"x" twice/);
  assert.match(faults([{ name: 'a', words: ['date picker'] }, { name: 'date-picker', words: ['y'] }]).join(), /another component's own name/);
  assert.match(faults([{ name: 'a', words: ['x'] }, { name: 'b', words: ['x'] }]).join(), /"x" leads to a and b: APART says nothing/);
  assert.match(faults([{ name: 'a', words: ['x'] }], { x: { a: '', b: '' } }).join(), /leads to one component at most/);
});

test('the list in llms.txt is what the packages say', () => {
  const text = readFileSync(`${ROOT}llms.txt`, 'utf8');
  assert.equal(withWords(text, list), text, 'run: node scripts/sync-search-words.mjs');
  assert.notEqual(withWords(text, list.slice(1)), text, 'CONTROL: a component less is seen');
  for (const [word, each] of Object.entries(APART)) for (const what of Object.values(each)) assert.ok(text.includes(what), `${word}: ${what}`);
});
