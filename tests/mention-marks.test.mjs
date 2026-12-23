/**
 * **`mentionsIn`**, the scan the mention marks are drawn from: a trigger where one may begin (the start, a space, an opening
 * bracket or quote), and a known name after it, with the punctuation that ends the word left off. Read from source: it has no DOM.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({ resolve: (specifier, context, next) => next(specifier === '@verajs/components-utils' ? new URL('../packages/components-utils/src/before-trigger.ts', import.meta.url).href : specifier, context) });
const { mentionsIn } = await import('../packages/components/mention-input/src/mention-input/query.ts');

const NAMES = new Set(['@\nann', '@\nann.lee', '#\nbug', '@@\nteam']);
const known = (trigger, name) => NAMES.has(`${trigger}\n${name}`);
const marked = (value, triggers = ['@']) => mentionsIn(value, triggers, known).map(({ start, end }) => value.slice(start, end));

test('a known name after a trigger is marked (CONTROL: an unknown one is not)', () => {
  assert.deepEqual(marked('hi @ann and @zed'), ['@ann']);
  assert.deepEqual(marked('@zed'), [], 'CONTROL');
});

test('only where a trigger may begin: the start, a space, a line break, an opening bracket or quote; never in an address', () => {
  assert.deepEqual(marked('@ann\n@ann (@ann) "@ann" a@ann'), ['@ann', '@ann', '@ann', '@ann']);
});

test('punctuation that ends the word is left off, unless the name has it', () => {
  assert.deepEqual(marked('@ann, @ann. @ann.lee! @ann!?'), ['@ann', '@ann', '@ann.lee', '@ann']);
});

test('several triggers, the longer first at one place, each with its own names', () => {
  assert.deepEqual(marked('#bug @@team @ann #ann', ['@', '#', '@@']), ['#bug', '@@team', '@ann']);
});

test('the places are the text\'s own, and nothing is marked in an empty text', () => {
  assert.deepEqual(mentionsIn('x @ann', ['@'], known), [{ start: 2, end: 6 }]);
  assert.deepEqual(mentionsIn('', ['@'], known), []);
});
