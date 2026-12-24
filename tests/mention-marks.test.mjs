/**
 * **`queryAt`**, what is being typed at the caret, and **`mentionsIn`**, the scan the mention marks are drawn from: a trigger where one may begin (the start, a space, an opening
 * bracket or quote), and a known name after it, with the punctuation that ends the word left off. Read from source: it has no DOM.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extendSeeds } from './fuzz-seeds.mjs';

registerHooks({ resolve: (specifier, context, next) => next(specifier === '@verajs/components-utils' ? new URL('../packages/components-utils/src/before-trigger.ts', import.meta.url).href : specifier, context) });
const { mentionsIn, queryAt } = await import('../packages/components/mention-input/src/mention-input/query.ts');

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

/** The word at the caret as it was found before 2026-12-24, by a pattern over all of the text before it. The rest of the two is one. */
const BEFORE = /[\s\p{Ps}\p{Pi}"'\u200B]/u;
const byPattern = (value, caret, triggers) => {
  const word = value.slice(0, caret).search(/\S+$/);
  if (word < 0) return null;
  for (let start = caret - 1; start >= word; start--) {
    if (start > 0 && !BEFORE.test(value[start - 1])) continue;
    let found = '';
    for (const trigger of triggers) if (trigger.length > found.length && start + trigger.length <= caret && value.startsWith(trigger, start)) found = trigger;
    if (found !== '') return { trigger: found, text: value.slice(start + found.length, caret), start, end: caret };
  }
  return null;
};

test('the query at the caret is the one the pattern found: every kind of space, a caret everywhere', () => {
  const SPACES = ['\t', '\n', '\v', '\f', '\r', ' ', '\u00A0', '\u1680', '\u2000', '\u200A', '\u2028', '\u2029', '\u202F', '\u205F', '\u3000', '\uFEFF'];
  /** No space, though it looks like one or nearly is one: a zero-width space, the old Mongolian one, a control character. And half of an emoji. */
  const PIECES = [...SPACES, '\u200B', '\u180E', '\u0085', '@', '@', '@@', '#', '/', '(', '"', '\u201C', 'a', 'ann', '.', '\u{1F600}', '\uD83D'];
  let found = 0;
  let none = 0;
  for (const seed of extendSeeds([1, 2, 3, 4, 5, 6, 7, 8])) {
    let state = seed;
    const pick = (n) => ((state = (Math.imul(state, 1103515245) + 12345) >>> 0) >>> 8) % n;
    for (let i = 0; i < 400; i++) {
      const value = Array.from({ length: pick(12) }, () => PIECES[pick(PIECES.length)]).join('');
      for (let caret = 0; caret <= value.length; caret++) {
        const want = byPattern(value, caret, ['@', '#', '@@', '/']);
        assert.deepEqual(queryAt(value, caret, ['@', '#', '@@', '/']), want, `seed ${seed}: ${JSON.stringify(value)} at ${caret}`);
        if (want === null) none++;
        else found++;
      }
    }
  }
  assert.ok(found > 2000 && none > 2000, `CONTROL: ${found} with a query, ${none} with none`);
  for (const space of SPACES) assert.equal(queryAt(`@a${space}b`, 4, ['@']), null, `CONTROL: ${JSON.stringify(space)} ends a word`);
});

test('at a key only the word at the caret is read, however long the words before it are', () => {
  let reads = 0;
  /** A text that counts the characters asked of it. */
  const counted = (text) =>
    new Proxy(Object(text), {
      get: (_, key) => {
        if (key === 'length') return text.length;
        if (typeof key === 'string' && /^\d+$/.test(key)) reads++;
        else if (key === 'slice') return (from, to) => ((reads += text.slice(from, to).length), text.slice(from, to));
        else if (key === 'startsWith') return (part, at) => ((reads += part.length), text.startsWith(part, at));
        else throw new Error(`not counted: ${String(key)}`);
        return text[key];
      },
    });
  const long = `${'a'.repeat(5000)} @an`;
  assert.deepEqual(queryAt(counted(long), long.length, ['@']), { trigger: '@', text: 'an', start: 5001, end: 5004 });
  assert.ok(reads > 0 && reads <= 20, `${reads} characters read`);
  reads = 0;
  byPattern(counted(long), long.length, ['@']);
  assert.ok(reads > 5000, `CONTROL: the pattern was given ${reads}`);
});
