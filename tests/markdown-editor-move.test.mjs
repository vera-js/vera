/**
 * **A block of Markdown one place up or down**, over a plain object: what counts as the block, where it may go, what a list's numbers become, and
 * random texts whose blocks CodeMirror's own parser reads before and after. `|` is the caret; `[[` and `]]` are the selection.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownLanguage } from '@codemirror/lang-markdown';
import { extendSeeds } from './fuzz-seeds.mjs';

/** The sources name each other as the build writes them. */
registerHooks({ resolve: (specifier, context, next) => next(specifier.startsWith('./') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context) });
const { movedBlock } = await import('../packages/components/markdown-editor/src/markdown-editor/move.ts');

const read = (marked) => {
  if (marked.includes('|')) return { text: marked.replace('|', ''), from: marked.indexOf('|'), to: marked.indexOf('|') };
  const from = marked.indexOf('[[');
  const text = marked.replace('[[', '');
  return { text: text.replace(']]', ''), from, to: text.indexOf(']]') };
};
const show = ({ text, from, to }) => (from === to ? `${text.slice(0, from)}|${text.slice(from)}` : `${text.slice(0, from)}[[${text.slice(from, to)}]]${text.slice(to)}`);
const after = (state, change) => ({ text: state.text.slice(0, change.from) + change.insert + state.text.slice(change.to), from: change.select[0], to: change.select[1] });
const moved = (marked, up) => {
  const change = movedBlock(read(marked), up);
  return change === null ? null : show(after(read(marked), change));
};

/** Before, up, down; null where it has no place to go. */
const CASES = [
  ['paragraphs, the blank lines stay', 'a\n\nb|\n\n\nc', 'b|\n\na\n\n\nc', 'a\n\nc\n\n\nb|'],
  ['a paragraph of two lines', 'a\n\nb|\nb2', 'b|\nb2\n\na', null],
  ['an item with all under it', '- a\n  - a1\n- b|\n  - b1\n- c', '- b|\n  - b1\n- a\n  - a1\n- c', '- a\n  - a1\n- c\n- b|\n  - b1'],
  ['an item stays in its list', '- a\n  - b|\n- c', null, null],
  ['several items', '- a\n- [[b\n- c]]\n- d', '- [[b\n- c]]\n- a\n- d', '- a\n- d\n- [[b\n- c]]'],
  ['items of two lists', '- a\n  - [[b\n- c]]\n- d', null, null],
  ['numbers count on', '1. a\n   x\n2. b|\n3. c', '1. b|\n2. a\n   x\n3. c', '1. a\n   x\n2. c\n3. b|'],
  ['a number one digit wider sets its lines in', '9. a\n10. b|\n    c\n11. d', '9. b|\n   c\n10. a\n11. d', '9. a\n10. d\n11. b|\n    c'],
  ['words that would join the item above get a blank line', 'para|\n- a\n- b', null, '- a\n- b\n\npara|'],
  ['words go past the whole list', '1. a\n2. b\n\npara|', 'para|\n\n1. a\n2. b', null],
  ['in a quote', '> a\n>\n> b|', '> b|\n>\n> a', null],
  ['a quote with one block goes as a whole', 'x\n\n> q|\n> r\n\ny', '> q|\n> r\n\nx\n\ny', 'x\n\ny\n\n> q|\n> r'],
  ['an item past the end of its list goes past the whole next one', '- a|\n\n1. b\n2. c', null, '1. b\n2. c\n\n- a|'],
  ['words under a heading in an item are not the item\'s', '- a\n  # b\nc|', 'c|\n- a\n  # b', null],
  ['an item over words that are not its own', '- a|\n  ***\nb', null, 'b\n- a|\n  ***'],
  ['a quote with a line that has no mark, from its last', '> a\nb\n> c|\n\nd', null, 'd\n\n> a\nb\n> c|'],
  ['a quote with a line that has no mark, under words', 'x\n\n> a\nb\n> c|', '> a\nb\n> c|\n\nx', null],
  ['two empty items are the same after it', '- |\n- ', null, null],
  ['a fence with its empty lines', '```\na|\n\nb\n```\n\np', null, 'p\n\n```\na|\n\nb\n```'],
  ['nothing goes past a fence that is open', 'p|\n\n```\nopen', null, null],
  ['a heading alone, and one with its underline', 'T|\n---\n\n# U\n\nw', null, '# U\n\nT|\n---\n\nw'],
  ['never above the front matter', '---\nt: x\n---\na|\n\nb', null, '---\nt: x\n---\nb\n\na|'],
  ['in the front matter', '---\nt: x|\n---\na', null, null],
  ['an empty line', 'a\n|\nb', null, null],
];

test('a block goes one place up or down among its own, and null where it cannot', () => {
  for (const [what, before, up, down] of CASES) assert.deepEqual([moved(before, true), moved(before, false)], [up, down], what);
});

/** The words of each block with the blocks it is in, sorted: what a move must leave as it is. */
const NESTS = new Set(['Document', 'Blockquote', 'BulletList', 'OrderedList', 'ListItem']);
const shapeOf = (text) => {
  const found = [];
  const path = [];
  markdownLanguage.parser.parse(text).iterate({
    enter: ({ name, from, to }) => {
      if (NESTS.has(name)) return void path.push(name);
      found.push(`${path.join('/')} ${name}: ${text.slice(from, to).match(/w\d+/g)?.join() ?? ''}`);
      return false;
    },
    leave: ({ name }) => void (NESTS.has(name) && path.pop()),
  });
  /** Signs only: a quote's marks are as many as its lines. */
  return found.filter((line) => !/ (?:QuoteMark|ListMark): $/.test(line)).sort();
};

test('random lines, well formed or not: every word is there once after a move, and the place is in the text', () => {
  const STARTS = ['', '', '', '- ', '* ', '1. ', '2. ', '10. ', '2) ', '> ', '>', '  ', '   ', '    ', '\t', '# ', '### ', '---', '***', '===', '```', '~~~', '| ', '|-|', '- [ ] '];
  let count = 0;
  for (const seed of extendSeeds([5, 77, 4321])) {
    let state = seed;
    const below = (n) => (state = (state * 48271) % 2147483647) % n;
    for (let i = 0; i < 20000; i++) {
      const lines = Array.from({ length: 1 + below(9) }, (_, at) => STARTS[below(25)] + (below(2) === 0 ? STARTS[below(25)] : '') + (below(4) === 0 ? '' : `w${at}`));
      const text = lines.join('\n');
      const from = below(text.length + 1);
      const to = below(3) === 0 ? Math.min(text.length, from + below(20)) : from;
      const up = below(2) === 0;
      const change = movedBlock({ text, from, to }, up);
      if (change === null) continue;
      count++;
      const now = after({ text }, change);
      const which = `seed ${seed}, ${up ? 'up' : 'down'}, ${from} to ${to}\n${text}\n=>\n${now.text}`;
      assert.deepEqual(now.text.match(/w\d/g)?.sort(), text.match(/w\d/g)?.sort(), which);
      assert.ok(now.from >= 0 && now.from <= now.to && now.to <= now.text.length && now.text !== text, which);
    }
  }
  assert.ok(count > 6000, `CONTROL: ${count} moves`);
});

test('random texts: every block is still what it was, with the same words in the same kind of place, and the selection is on its words', () => {
  let count = 0;
  let back = 0;
  for (const seed of extendSeeds([7, 99, 1234])) {
    let state = seed;
    const below = (n) => (state = (state * 48271) % 2147483647) % n;
    let words = 0;
    const word = () => `w${words++}`;
    const set = (text, by) => text.split('\n').map((line) => (line === '' ? by.trimEnd() : by + line)).join('\n');
    const fence = () => `\`\`\`\n${word()}\n\n- ${word()}\n\`\`\``;
    const list = (depth) => {
      const first = below(2) === 0 ? 0 : depth > 0 ? 1 : 1 + below(12);
      const items = Array.from({ length: 1 + below(3) }, (_, i) => {
        const sign = first === 0 ? '- ' : `${first + i}. `;
        let body = word();
        if (below(3) === 0) body += `\n${word()}`;
        if (depth < 2 && below(3) === 0) body += `\n${list(depth + 1)}`;
        if (below(5) === 0) body += `\n\n${word()}`;
        if (below(8) === 0) body += `\n\n${fence()}`;
        return sign + set(body, ' '.repeat(sign.length)).slice(sign.length);
      });
      return items.join(below(4) === 0 ? '\n\n' : '\n');
    };
    const block = (depth) =>
      [
        () => (below(2) === 0 ? word() : `${word()}\n${word()}`),
        () => `${'#'.repeat(1 + below(3))} ${word()}`,
        fence,
        () => list(0),
        () => ['***', `${word()}\n---`, `${word()}\n===`][below(3)],
        () => set(page(1), '> '),
        () => `| ${word()} | b |\n| - | - |\n| c | d |`,
      ][below(depth === 0 ? 7 : 5)]();
    const page = (depth) => Array.from({ length: 1 + below(depth === 0 ? 5 : 3) }, () => block(depth)).join('\n\n');
    for (let i = 0; i < 1500; i++) {
      const text = page(0);
      const from = below(text.length + 1);
      const to = below(3) === 0 ? Math.min(text.length, from + below(30)) : from;
      const up = below(2) === 0;
      const change = movedBlock({ text, from, to }, up);
      if (change === null) continue;
      count++;
      const now = after({ text }, change);
      const which = `seed ${seed}, ${up ? 'up' : 'down'}, ${from} to ${to}\n${text}\n=>\n${now.text}`;
      assert.deepEqual(shapeOf(now.text), shapeOf(text), which);
      assert.deepEqual(now.text.slice(now.from, now.to).match(/w\d+/g), text.slice(from, to).match(/w\d+/g), which);
      const again = movedBlock(now, !up);
      if (again !== null && after(now, again).text === text) back++;
    }
    assert.ok(count > 0 && shapeOf('a w1\n\n- w2').length === 2, 'CONTROL: the parser is read');
  }
  assert.ok(count > 1500 && back > count * 0.85, `CONTROL: ${count} moves, ${back} taken back by the opposite one`);
});
