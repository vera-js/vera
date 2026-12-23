/**
 * **What changed between two texts, and where two people's changes meet**, pure, from source: the edits make the one text of the other, far ones stay
 * apart, and what does not meet can go in together. The editors' own use of it is `tests/field-editor-outside.test.mjs`'s.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ChangeSet, Text } from '@codemirror/state';
import { extendSeeds } from './fuzz-seeds.mjs';

registerHooks({ resolve: (specifier, context, next) => next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context) });
const { changesBetween, mergeOf } = await import(new URL('../packages/field-editor/src/merge.ts', import.meta.url).href);

const mulberry32 = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const textOf = (text) => Text.of(text.split('\n'));
const applied = (text, edits) => ChangeSet.of(edits, text.length).apply(textOf(text)).toString();
/** Theirs beside mine, or null where they meet. */
const merged = (base, theirs, mine) => {
  const { edits } = mergeOf(base, mine, theirs);
  return edits === undefined ? null : applied(mine, edits);
};

test('two far edits are two, and in a line only what differs is one', () => {
  assert.deepEqual(changesBetween('one\ntwo\nthree\nfour', 'One!\ntwo\nthree\nfoxr'), [
    { from: 0, to: 1, insert: 'O' },
    { from: 3, to: 3, insert: '!' },
    { from: 16, to: 17, insert: 'x' },
  ]);
  assert.deepEqual(changesBetween('a\nb', 'a\nx\nb'), [{ from: 2, to: 2, insert: 'x\n' }]);
  assert.deepEqual(changesBetween('a\nb', 'a\nb\nc'), [{ from: 3, to: 3, insert: '\nc' }]);
  assert.deepEqual(changesBetween('a\nb\nc', 'a\nc'), [{ from: 2, to: 4, insert: '' }]);
  assert.deepEqual(changesBetween('same', 'same'), []);
  /** Signs put around a word, and taken off. */
  assert.deepEqual(changesBetween('a word', 'a **word**'), [{ from: 2, to: 2, insert: '**' }, { from: 6, to: 6, insert: '**' }]);
  assert.deepEqual(changesBetween('a **word**', 'a word'), [{ from: 2, to: 4, insert: '' }, { from: 8, to: 10, insert: '' }]);
  assert.deepEqual(changesBetween('hi', '(HI)').length, 4, 'in capitals too');
});

test('the lines that meet are told as they stand in the person\'s text, each once', () => {
  assert.deepEqual(mergeOf('a\nb\nc', 'new\na\nby\nc', 'x\nbx\nc').clashes, [{ from: 6, to: 8 }]);
  assert.deepEqual(mergeOf('a\nb', 'one\ntwo', 'three\nfour').clashes, [{ from: 0, to: 3 }, { from: 4, to: 7 }]);
  assert.deepEqual(mergeOf('a', 'b', 'b'), { edits: [] }, 'CONTROL: changed alike');
});

test('past its limit a run is one edit, and still makes the text', () => {
  const [a, b] = ['a', 'b'].map((name) => Array.from({ length: 800 }, (_, i) => (i % 2 ? `${name}${i}` : 'same')).join('\n'));
  const edits = changesBetween(a, b);
  assert.equal(edits.length, 1);
  assert.equal(applied(a, edits), b);
  assert.ok(changesBetween(a, a.replace('a1\n', 'x\n').replace('a799', 'y')).length === 2, 'CONTROL');
});

test('what meets: one line changed by both, lines put at one place, a line changed that the other took out', () => {
  const base = 'a\nb\n\nd';
  for (const [theirs, mine] of [
    ['a\nbx\n\nd', 'a\nby\n\nd'],
    ['a\nx\nb\n\nd', 'a\ny\nb\n\nd'],
    ['a\n\nd', 'a\nby\n\nd'],
    ['a\nx\nx\nd', 'a\nb\ny\nd'],
    ['a\nb\n\nd\nx', 'a\nb\n\ndy'],
  ])
    assert.equal(merged(base, theirs, mine), null, `${JSON.stringify(theirs)} and ${JSON.stringify(mine)}`);
  for (const [theirs, mine, both] of [
    ['x\nb\n\nd', 'a\ny\n\nd', 'x\ny\n\nd'],
    ['a\nx\nb\n\nd', 'a\nyb\n\nd', 'a\nx\nyb\n\nd'],
    ['a\nyb\n\nd', 'a\nx\nb\n\nd', 'a\nx\nyb\n\nd'],
    ['b\n\nd', 'a\nyb\n\nd', 'yb\n\nd'],
    ['a\nb\n\nx', 'a\nb\ny\nd', 'a\nb\ny\nx'],
  ])
    assert.equal(merged(base, theirs, mine), both, 'CONTROL');
});

test('fuzz: the edits are in order, none over another, and make the text', () => {
  let several = 0;
  for (const seed of extendSeeds([1, 2, 3])) {
    const random = mulberry32(seed);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const text = () => Array.from({ length: Math.floor(random() * 14) }, () => pick(['a', 'A', 'b', '\n', '\n', 'ab\n'])).join('');
    for (let i = 0; i < 3000; i++) {
      const [before, now] = [text(), text()];
      const edits = changesBetween(before, now);
      const named = `seed ${seed}: ${JSON.stringify([before, now, edits])}`;
      assert.equal(applied(before, edits), now, named);
      assert.ok(edits.every(({ from, to }, at) => from <= to && (at === 0 || edits[at - 1].to <= from)), named);
      if (edits.length > 1) several++;
    }
  }
  assert.ok(several > 1000, `CONTROL: ${several} with more than one`);
});

/** Each side changes lines of its own; which lines and how is drawn first, so what both together make is known without the code under test. */
test('fuzz: changes to different lines never clash and are both in; one to the same line always does', () => {
  let read = 0;
  for (const seed of extendSeeds([1, 2, 3])) {
    const random = mulberry32(seed);
    for (let i = 0; i < 2000; i++) {
      const lines = Array.from({ length: 3 + Math.floor(random() * 8) }, (_, at) => `line ${at}`); // no two alike: which of two equal ones was changed cannot be read
      /** By line: whose, and what: another text, no line, or a line in front. The last line is only ever changed. */
      const plan = lines.map((_, at) => ({ who: Math.floor(random() * 3), how: at === lines.length - 1 ? 0 : Math.floor(random() * 3) }));
      const side = (all) =>
        lines
          .flatMap((line, at) => {
            const { who, how } = plan[at];
            if (who === 0 || !all.includes(who)) return [line];
            return how === 0 ? [`${line} by ${who} at ${at}`] : how === 1 ? [] : [`new at ${at}`, line];
          })
          .join('\n');
      const base = lines.join('\n');
      const named = `seed ${seed}: ${JSON.stringify([base, side([1]), side([2])])}`;
      assert.equal(merged(base, side([1]), side([2])), side([1, 2]), named);
      const at = plan.findIndex(({ who, how }) => who === 1 && how === 0);
      if (at < 0) continue;
      const mine = lines.map((line, k) => (k === at ? `${line} also` : line)).join('\n');
      assert.equal(merged(base, side([1]), mine), null, `same line, ${named}`);
      read++;
    }
  }
  assert.ok(read > 2000, `CONTROL: ${read} read`);
});
