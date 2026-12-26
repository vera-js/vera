/**
 * **The Markdown commands over a plain object**, so it is proven that none knows a textarea: each one's text and selection, a second
 * press that gives the first back, Enter, an address pasted over words, what the caret's line says, and random texts.
 * `|` is the caret; `[[` and `]]` are the selection.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extendSeeds } from './fuzz-seeds.mjs';

/** The sources name each other as the build writes them. */
registerHooks({ resolve: (specifier, context, next) => next(specifier.startsWith('./') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context) });
const { entered, formatted, freed, marksAt, pastedLink } = await import('../packages/components/markdown-editor/src/markdown-editor/commands.ts');
const { COMMANDS } = await import('../packages/components/markdown-editor/src/markdown-editor/commands.ts');
const { NAMES: LISTED } = await import('../packages/components/markdown-editor/src/markdown-editor/names.ts');
const { GFM, parser: markdown } = await import('@lezer/markdown');
const GFM_PARSER = markdown.configure(GFM);
const { fencesOf } = await import('../packages/components/markdown-editor/src/markdown-editor/lines.ts');

const read = (marked) => {
  if (marked.includes('|')) return { text: marked.replace('|', ''), from: marked.indexOf('|'), to: marked.indexOf('|') };
  const from = marked.indexOf('[[');
  const text = marked.replace('[[', '');
  return { text: text.replace(']]', ''), from, to: text.indexOf(']]') };
};
const show = ({ text, from, to }) => (from === to ? `${text.slice(0, from)}|${text.slice(from)}` : `${text.slice(0, from)}[[${text.slice(from, to)}]]${text.slice(to)}`);
const after = (state, change) =>
  change === null ? state : { text: state.text.slice(0, change.from) + change.insert + state.text.slice(change.to), from: change.select[0], to: change.select[1] };

/** Command, value, before, after; then the text after a second press: the first one's when left out, not asked when null. */
const CASES = [
  ['code', undefined, '[[x]]', '`[[x]]`'],
  ['code', undefined, '[[a `b` c]]', '``[[a `b` c]]``'],
  ['code', undefined, '[[a\nb]]', '```\n[[a\nb]]\n```'],
  ['link', undefined, 'see [[this]]', 'see [this]([[url]])', null],
  ['link', undefined, '[[https://a.b/c]]', '[|](https://a.b/c)', null],
  ['link', undefined, '[wo|rds](https://a.b)', 'wo|rds', null],
  ['link', undefined, '|', '[|](url)', null],
  ['link', 'https://x.y/z', '[wo|rds](https://a.b "T")', '[wo|rds](https://x.y/z "T")', null],
  ['link', 'https://x.y/(z', '[wo|rds](https://a.b)', '[wo|rds](<https://x.y/(z>)', null],
  ['link', '/a b', 'see [[this]]', 'see [[[this]]](</a b>)', null],
  ['link', 'https://x.y', '|', '[[[https://x.y]]](https://x.y)', null],
  ['link', '/?a&copy;', '|', '[[[/?a\\&copy;]]](/?a&amp;copy;)', null],
  ['heading', '2', 'ti|tle', '## ti|tle'],
  ['heading', '3', '# ti|tle', '### ti|tle', 'ti|tle'],
  ['heading', '2', '|', '## |'],
  ['heading', '2', 'Ti|tle\n===', '## Ti|tle', 'Ti|tle'],
  ['heading', '1', 'Ti|tle\n===\nb', 'Ti|tle\nb', null],
  ['heading', '0', 'Ti|tle\n---', 'Ti|tle', 'Ti|tle'],
  ['heading', '3', 'Title\n--|-', '### Title|', 'Title|'],
  ['heading', '3', '[[Title\n---]]', '### [[Title]]', '[[Title]]'],
  ['heading', '3', '> Ti|tle\n> ---', '> ### Ti|tle', '> Ti|tle'],
  ['heading', '3', '> Ti|tle\n---', '> ### Ti|tle\n---', '> Ti|tle\n---'],
  ['heading', '3', '- Ti|tle\n---', '- ### Ti|tle\n---', '- Ti|tle\n---'],
  ['heading', '3', 'Ti|tle\n\n---', '### Ti|tle\n\n---', 'Ti|tle\n\n---'],
  ['heading', '3', 'a\nTi|tle\n===', 'a\n### Ti|tle', 'a\nTi|tle'],
  ['heading', '2', '---\ntitle: x\nstatus: dr|aft\n---', '---\ntitle: x\nstatus: dr|aft\n---'],
  ['heading', '2', '---\ntitle: x\nstatus: draft\n-|--\nb', '---\ntitle: x\nstatus: draft\n-|--\nb'],
  ['heading', '2', '[[---\ntitle: x\nstatus: draft\n---\nb]]', '[[---\ntitle: x\nstatus: draft\n---\n## b]]', null],
  ['tasks', undefined, '[[---\ntitle: x\nstatus: draft\n---\nb]]', '[[---\ntitle: x\nstatus: draft\n---\n- [ ] b]]', null],
  ['quote', undefined, '[[---\ntitle: x\nstatus: draft\n---\nb]]', '[[---\ntitle: x\nstatus: draft\n---\n> b]]', null],
  ['heading', '3', '---\ntitle: x\nstatus: draft\n---\n\nstatus: dr|aft\n---', '---\ntitle: x\nstatus: draft\n---\n\n### status: dr|aft', '---\ntitle: x\nstatus: draft\n---\n\nstatus: dr|aft'],
  ['heading', '2', '---\n\na|b\n\n---', '---\n\n## a|b\n\n---'],
  ['tasks', undefined, '[[- [x] a\nb]]', '[[- [x] a\n- [ ] b]]', null],
  ['bullets', undefined, '[[* a\nb]]', '[[* a\n- b]]', null],
  ['numbers', undefined, '[[4. a\nb]]', '[[1. a\n2. b]]', null],
  ['heading', '2', '- ti|tle', '- ## ti|tle'],
  ['bullets', undefined, '[[a\n\nb]]', '- [[a\n\n- b]]'],
  ['bullets', undefined, '|', '- |'],
  ['numbers', undefined, '- [[a\n- b]]', '1. [[a\n2. b]]', '[[a\nb]]'],
  ['tasks', undefined, '- a|', '- [ ] a|', 'a|'],
  ['bullets', undefined, '> a|', '> - a|'],
  ['tick', undefined, '- [ ] a|', '- [x] a|'],
  ['tick', undefined, '> 2. [X] a|', '> 2. [ ] a|', '> 2. [x] a|'],
  ['tick', undefined, '[[- [x] a\n- b\n- [ ] c]]', '[[- [x] a\n- b\n- [x] c]]', '[[- [ ] a\n- b\n- [ ] c]]'],
  ['tick', undefined, '- a [ ] b|', '- a [ ] b|'],
  ['quote', undefined, '[[a\n\nb]]', '> [[a\n> \n> b]]'],
  ['indent', undefined, '- a|', '  - a|', '    - a|'],
  ['outdent', undefined, '  - a|', '- a|', '- a|'],
  ['divider', undefined, 'a|b', 'ab\n\n---\n|', null],
  ['divider', undefined, 'a\n|', 'a\n\n---\n|', null],
  ['divider', undefined, '- a|', '- a\n\n---\n|', null],
  ['table', undefined, 'a|b', 'ab\n\n| |   |    |\n| --- | --- |\n|    |    |\n', null],
  ['indent', undefined, 'plain|', 'plain|', 'plain|'],
];

test('each command leaves the text and the selection it should, and a second press takes it back', () => {
  assert.ok(new Set(CASES.map(([name]) => name)).size === 12, 'CONTROL: every command');
  for (const [name, value, before, want, back = before] of CASES) {
    const press = (marked) => show(after(read(marked), formatted(read(marked), name, value)));
    assert.equal(press(before), want, `${name}: ${before}`);
    if (back !== null) assert.equal(press(want), back, `${name} again: ${want}`);
  }
});

const ENTERS = [
  ["- a|", "- a\n- |"],
  ["- a|b", "- a\n- |b"],
  ["1. a|", "1. a\n2. |"],
  ["9) a|", "9) a\n10) |"],
  ["- [x] a|", "- [x] a\n- [ ] |"],
  ["> a|", "> a\n> |"],
  ["> - a|", "> - a\n> - |"],
  ["- a\n- |", "- a\n\n|"],
  ["- a\n\n- |", "- a\n\n|"],
  ["# a\n- |", "# a\n|"],
  ["> a\n> |", "> a\n\n|"],
  ["> a\n>\n> |", "> a\n\n|"],
  ["> - a\n> - |", "> - a\n>\n> |"],
  ["1. a\n2. |\n3. c", "1. a\n\n|\n\n3. c"],
  ["- a\n- |\n- c", "- a\n\n|\n- c"],
  ["- a\n- |\n  - b\n\n    c\n- d", "- a\n\n|\n- b\n\n  c\n- d"],
  ["1. a\n2. |\n   2. b", "1. a\n\n|\n\n2. b"],
  ["- |\n---", "|\n\n---"],
  ["> 1. a\n> 2. |\n> 3. c", "> 1. a\n>\n> |\n>\n> 3. c"],
  ["> |", "|"],
  ["> - |", "> |"],
  ["a|", "a|"],
  ["---|", "---|"],
  ["|- a", "|- a"],
  ["```\n- a|\n```", "```\n- a|\n```"],
  ["  * a|", "  * a\n  * |"],
  ["- - -|", "- - -|"],
  ["2026.|", "2026.|"],
  ["We met in\n2026.|", "We met in\n2026.|"],
  ["-|", "-|"],
  ["- a\n  - |", "- a\n- |"],
  ["1. a\n   - b\n   - |", "1. a\n   - b\n2. |"],
  ["> - a\n>   - |", "> - a\n> - |"],
  ["  - |", "|"],
  ["* * *|", "* * *|"],
];

test('the list of names has every command once, and no other', () => {
  assert.deepEqual([...LISTED].sort(), ['bold', 'italic', 'strike', 'move-up', 'move-down', ...Object.keys(COMMANDS)].sort());
});

test('Enter starts the next item or line of a quote, ends an empty one, and is the browser\'s anywhere else', () => {
  for (const [before, want] of ENTERS) assert.equal(show(after(read(before), entered(read(before)))), want, before);
});

/** The blocks a page makes of a text: each with its words, the sign of the item it is in, and how many quotes. */
const blocksOf = (text) => {
  const found = [];
  const walk = (node, item, quotes) => {
    const { name, from, to } = node;
    if (/^(?:Paragraph|Task|(?:ATX|Setext)Heading\d|FencedCode|CodeBlock|HorizontalRule)$/.test(name)) found.push({ from, says: `${name === 'Task' ? 'Paragraph' : name}|${text.slice(from, to).replace(/^\[ \] /, '').replace(/\n[ >]*/g, '\n')}|${item}|${quotes}` });
    else for (let child = node.firstChild; child !== null; child = child.nextSibling) walk(child, name === 'ListItem' ? text.slice(node.from, node.getChild('ListMark').to).replace(/\d+/, '1') : name === 'Blockquote' ? '' : item, quotes + (name === 'Blockquote' ? 1 : 0));
  };
  walk(GFM_PARSER.parse(text).topNode, '', 0);
  return found;
};
test('words an item or a quote is taken off are a paragraph of their own on a page, and every other block is what it was', () => {
  const seeds = extendSeeds([3, 1911, 70707]);
  const seen = { above: 0, under: 0, beside: 0, quoted: 0 };
  for (const seed of seeds) {
    let state = seed;
    const below = (n) => (state = (state * 48271) % 2147483647) % n;
    for (let i = 0; i < 1500; i++) {
      let word = 0;
      const lines = [];
      const items = [];
      /** Items at up to three depths, each after its own kind's sign, some with a paragraph under them, in no quote or in one. */
      const quote = below(3) === 0 ? '> ' : '';
      const list = (inset, depth) => {
        const kind = below(3);
        for (let count = 1 + below(3), number = depth === 0 ? 1 + below(2) : 1; count > 0; count--, number++) {
          const sign = kind === 0 ? '- ' : kind === 1 ? `${number}. ` : '- [ ] ';
          items.push([lines.length, quote.length, quote.length + inset.length + sign.length]);
          lines.push(`${quote}${inset}${sign}w${word++}`);
          const within = inset + ' '.repeat(kind === 1 ? 3 : 2);
          if (below(5) === 0) lines.push(quote.trimEnd(), `${quote}${within}w${word++}`);
          if (depth < 2 && below(3) === 0) list(within, depth + 1);
        }
      };
      if (below(2) === 0) lines.push(`${quote}${below(2) === 0 ? '# ' : ''}w${word++}`, quote.trimEnd());
      list('', 0);
      if (below(2) === 0) lines.push(quote.trimEnd(), `${quote}w${word++}`);
      const text = lines.join('\n');
      const [at, from, to] = items[below(items.length)];
      const start = lines.slice(0, at).join('\n').length + (at > 0 ? 1 : 0);
      const its = lines[at].slice(to);
      const edits = freed(text, start + from, start + to);
      let made = text;
      for (const edit of [...edits].reverse()) made = made.slice(0, edit.from) + edit.insert + made.slice(edit.to);
      if (edits[0].insert !== '') seen.above++;
      if (edits.some((edit) => edit.from > start + to && edit.insert === '')) seen.under++;
      if (edits.some((edit) => edit.from > start + to && edit.insert !== '')) seen.beside++;
      if (quote !== '') seen.quoted++;
      const says = (blocks) => blocks.map((block) => block.says);
      const was = says(blocksOf(text));
      const now = says(blocksOf(made));
      const which = `seed ${seed}: ${JSON.stringify(text)} freed of ${its} made ${JSON.stringify(made)}`;
      const words = (block) => block.split('|')[1];
      assert.deepEqual(now.map(words), was.map(words), which);
      const own = now.find((block) => words(block) === its);
      assert.equal(own, `Paragraph|${its}||${quote === '' ? 0 : 1}`, which);
      /** An item stays an item of its kind; a second paragraph of the freed one is in no item now. */
      const isItem = (block) => lines.some((line) => /(?:-|\d\.|\]) w\d+$/.test(line) && line.endsWith(` ${words(block)}`));
      for (const [index, block] of was.entries()) if (words(block) !== its && isItem(block)) assert.equal(now[index], block, which);
    }
  }
  assert.ok(Object.values(seen).every((count) => count > 100 * seeds.length), `CONTROL: ${JSON.stringify(seen)}`);
});

const PASTES = [
  ["x [[w]] y", "https://a.b", "x [w](https://a.b)| y"],
  ["[[w]]", "plain", "[[w]]"],
  ["|w", "https://a.b", "|w"],
  ["`[[w]]`", "https://a.b", "`[[w]]`"],
  ["[[w]]", "https://a.b/(x)", "[w](<https://a.b/(x)>)|"],
  ["[[w]]", "javascript:alert(1)", "[[w]]"],
];

test('an address pasted over words is their link; any other paste is left alone', () => {
  for (const [before, pasted, want] of PASTES) assert.equal(show(after(read(before), pastedLink(read(before), pasted))), want, `${pasted} on ${before}`);
});

const MARKS = [
  ["Ti|tle\n===", "heading"],
  ["Ti|tle\n\n---", ""],
  ["---\nstatus: dr|aft\n---", ""],
  ["**a|**", "bold"],
  ["***a|***", "bold,italic"],
  ["snake_ca|se_x", ""],
  ["2 * 3 | * 4", ""],
  ["\\*a|\\*", ""],
  ["- [x] **a|**", "bold,tasks,tick"],
  ["- [ ] a|", "tasks"],
  ["`**a|**`", "code"],
  ["# a|", "heading"],
  ["```\n**a|**", "code"],
  ["[a|](b_c_d)", "link"],
  ["![a|](b)", ""],
  ["> a|", "quote"],
];

test('what the caret\'s line says', () => {
  for (const [marked, want] of MARKS) {
    const state = read(marked);
    assert.equal([...marksAt(state, fencesOf(state.text)).on].sort().join(), want, marked);
  }
});

test('a long line of quote marks, and one of marks that pair with nothing, are read in no time (CONTROL: the fence is found)', () => {
  const quoted = `\`\`\`\na\n\`\`\`\n${'> '.repeat(26)}x`;
  const began = performance.now();
  assert.deepEqual(fencesOf(quoted), [[0, 9]], 'CONTROL');
  assert.ok(performance.now() - began < 100, `${performance.now() - began} ms`);
  assert.deepEqual(fencesOf(quoted.replace('x', '> '.repeat(5000))), [[0, 9]]);
  const text = '*a _b '.repeat(16000);
  const from = performance.now();
  marksAt({ text, from: 9, to: 9 }, []);
  assert.ok(performance.now() - from < 50, `${performance.now() - from} ms a frame`);
});

test('a fence set in deep, in a list in a list, is one; a line set in by four in a fence does not end it', () => {
  const text = '- a\n  - b\n    - c\n\n      ```\n      # d\n      ```\n';
  assert.deepEqual(fencesOf(text).map(([from, to]) => text.slice(from, to).trim().split('\n').length), [3]);
  assert.equal(formatted({ text, from: text.indexOf('d'), to: text.indexOf('d') }, 'heading', '3'), null);
  const shown = '```\n    ```\n```';
  assert.deepEqual(fencesOf(shown), [[0, shown.length]]);
});

const BITS = ['a', 'bc', ' ', '\n', '*', '**', '_', '~~', '`', '```', '- ', '1. ', '> ', '# ', '[', '](u)', '\\','  ', '- [ ] ', '---'];
const NAMES = [...new Set(CASES.map(([name]) => name))];

test('random texts: a change lies in the text, and its selection in the new one', () => {
  const seeds = extendSeeds([7, 1848, 90210]);
  let changed = 0;
  for (const seed of seeds) {
    let state = seed;
    const below = (n) => (state = (state * 48271) % 2147483647) % n;
    for (let i = 0; i < 3000; i++) {
      let text = '';
      for (let left = below(12); left >= 0; left--) text += BITS[below(BITS.length)];
      const ends = [below(text.length + 1), below(text.length + 1)].sort((a, b) => a - b);
      const before = { text, from: ends[0], to: ends[1] };
      for (const name of [...NAMES, 'enter']) {
        const change = name === 'enter' ? entered(before) : formatted(before, name);
        if (change === null) continue;
        changed++;
        const which = `seed ${seed}: ${name} on ${JSON.stringify(before)}`;
        const next = after(before, change);
        assert.ok(change.from <= change.to && change.to <= text.length, which);
        assert.ok(next.from >= 0 && next.from <= next.to && next.to <= next.text.length, which);
      }
    }
  }
  assert.ok(changed > 20000 * seeds.length, `CONTROL: ${changed} changes`);
});

test('link takes no address that would run something, nor one of two lines (CONTROL: the same press with a safe one)', () => {
  const state = read('see [[this]]');
  for (const address of ['javascript:alert(1)', ' JavaScript:x', 'java\tscript:x', '\u0001javascript:x', 'data:text/html,x', 'vbscript:x', 'a\nb']) assert.equal(formatted(state, 'link', address), null, JSON.stringify(address));
  assert.notEqual(formatted(state, 'link', 'x/y:z'), null, 'CONTROL');
});
