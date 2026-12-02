/**
 * **Bold, italic and strikethrough on every selection** of texts that hold the awkward cases together. Examples picked by hand miss the cases
 * nobody thought of. The judge is the parser alone, read here and by nothing the source has: the same words are on the screen, links, code and lists stand,
 * no other style moved, each selected letter is as asked, and an unselected one is as it was.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GFM, parser as commonmark } from '@lezer/markdown';

/** The sources name each other as the build writes them. */
registerHooks({ resolve: (specifier, context, next) => next(specifier.startsWith('./') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context) });
const { emphasized } = await import('../packages/components/markdown-editor/src/markdown-editor/emphasis.ts');

const parser = commonmark.configure(GFM);
const parse = (text) => parser.parse(text);

const TEXTS = [
  'He wrote, **"plain** words," then _stopped_. **Good**!',
  '- A **red** door with *thin* and `a*b`\n> Quoted [a **door**](https://a.com/b_c) there',
  '# Title **bold** end\n***All*** and **bold _in_ side** 😀glad**tip**\n1. one\n2. two',
  'Only words, https://a.example/x and snake_case_name.',
  'a*b*c **x**y \\*not it\\* ~~old~~ **over two\nlines** end',
  '> - in **both** here\n> more\n\n```\ncode **not** it\n```\nafter',
  '💛 **so 💛** *🙏* 😊mid😊 and 💫',
  'Costs $9 (now) - "sure"? #tag @you **today**!',
  '| A | B |\n| --- | --- |\n| c | **D** |',
  '- [ ] **do** it\n![a *pic*](p.png) <https://a.co> &amp; *see [it](u)* now',
  '**First** 2 * 3 and 5*5 **last**\n## *Why* **so**',
  '***a** b* *c **d*** e * f',
  '**a * b\nc d** **one *two three\nfour* five**',
  '> quoted **one\n> two** e\u0301e\u0301 \u{1F468}\u{200D}\u{1F469}\u{200D}\u{1F467} \u{1F44D}\u{1F3FD}x \u{1D54F}y',
];
const NODE = { bold: 'StrongEmphasis', italic: 'Emphasis', strike: 'Strikethrough' };
const KINDS = Object.keys(NODE);
const HIDDEN = new Set(['EmphasisMark', 'StrikethroughMark', 'LinkMark']);
const KEPT = /^(?:Link|Image|InlineCode|Autolink|BulletList|OrderedList|ListItem|Blockquote|Task|Table.*|FencedCode|ATXHeading\d|Paragraph|HorizontalRule|Entity)$/;

/** Each character on the screen with its styles, and the structure around them. */
const look = (text) => {
  const hidden = new Set();
  const styles = Object.fromEntries(KINDS.map((kind) => [kind, new Set()]));
  const structure = [];
  const all = (set, from, to) => {
    for (let at = from; at < to; at++) set.add(at);
  };
  parse(text).iterate({
    enter: ({ name, from, to, node }) => {
      const kind = KINDS.find((each) => NODE[each] === name);
      if (kind !== undefined) all(styles[kind], from, to);
      if (HIDDEN.has(name) || (name === 'URL' && node.parent.name !== 'Paragraph' && /Link|Image/.test(node.parent.name))) all(hidden, from, to);
      if (name === 'Escape') hidden.add(from);
      if (KEPT.test(name)) structure.push(name);
      if (name === 'URL' || name === 'CodeText') structure.push(text.slice(from, to));
    },
  });
  const chars = [];
  for (let at = 0; at < text.length; ) {
    const char = String.fromCodePoint(text.codePointAt(at));
    if (!hidden.has(at)) chars.push({ char, at, ...Object.fromEntries(KINDS.map((kind) => [kind, styles[kind].has(at)])) });
    at += char.length;
  }
  return { chars, words: chars.map(({ char }) => char).join(''), structure: structure.join(' ') };
};
const isLetter = (char) => /[\p{L}\p{N}]/u.test(char);
const applied = (text, change) => (change === null ? text : text.slice(0, change.from) + change.insert + text.slice(change.to));

/** Where a style has nothing to say: a code block, a line's own sign (`1.`, `[ ]`), a table's bars. Letters there are nobody's to style. */
const untouchable = (text) => {
  const found = [];
  parse(text).iterate({ enter: ({ name, from, to }) => void (/^(?:FencedCode|ListMark|TaskMarker|HeaderMark|QuoteMark|TableDelimiter)$/.test(name) && found.push([from, to])) });
  return (at) => found.some(([from, to]) => at >= from && at < to);
};
/** What a style may take in whole: a link, another style's stretch, code, an address, an entity. */
const wholes = (text, kind) => {
  const found = [];
  parse(text).iterate({
    enter: ({ name, from, to }) => void ((/^(?:Link|Image|InlineCode|Autolink|Entity|URL|Escape)$/.test(name) || KINDS.some((other) => other !== kind && NODE[other] === name)) && found.push([from, to])),
  });
  return found;
};

/** Whether the plain signs at the selection's own edges say it exactly: then no other letter may change. Off, the signs that close and open around it. */
const SIGN = { bold: '**', italic: '*', strike: '~~' };
const plainly = (text, kind, from, to, before) => {
  const chosen = before.chars.filter(({ at, char }) => at >= from && at < to && !/\s/.test(char));
  if (chosen.length === 0) return false;
  const [low, high] = [chosen[0].at, chosen.at(-1).at + chosen.at(-1).char.length];
  const letters = chosen.filter(({ char }) => isLetter(char));
  const on = !letters.every((each) => each[kind]);
  const now = look(text.slice(0, low) + SIGN[kind] + text.slice(low, high) + SIGN[kind] + text.slice(high));
  if (now.words !== before.words || now.structure !== before.structure) return false;
  return before.chars.every((each, i) => KINDS.every((other) => now.chars[i][other] === (other === kind && each.at >= low && each.at < high ? on : each[other])));
};

const SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const judge = (text, kind, from, to) => {
  const before = look(text);
  const change = emphasized(text, from, to, kind, parse);
  const result = applied(text, change);
  const now = look(result);
  const held = (chars, low, high) => chars.filter(({ at, char }) => at >= low && at < high && isLetter(char)).map(({ char }) => char).join('');
  /** A selection that begins or ends inside a character as the reader sees it (an accent, an emoji's halves) holds it all. */
  const units = SEGMENTER.segment(text);
  const [first, last] = [units.containing(from), units.containing(to)];
  if (from !== to) [from, to] = [first?.index ?? from, last === undefined || last.index === to ? to : last.index + last.segment.length];
  if (change !== null && from !== to && held(now.chars, ...change.select) !== held(before.chars, from, to)) return `the selection holds other words: ${result}`;
  if (now.words !== before.words) return `the words changed: ${result}`;
  if (now.structure !== before.structure) return `the structure changed: ${result}`;
  const bars = untouchable(text);
  const taken = wholes(text, kind);
  /** In a whole the selection reaches into. */
  const whole = (at) => taken.some(([a, b]) => at >= a && at < b && a < to && b > from);
  const picked = before.chars.map((each, i) => ({ ...each, i })).filter(({ at, char }) => at >= from && at < to && isLetter(char) && !bars(at));
  if (before.chars.some((each, i) => KINDS.some((other) => other !== kind && now.chars[i][other] !== each[other]))) return `another style moved: ${result}`;
  if (from === to) return undefined;
  if (picked.length > 0) {
    const on = !picked.every((each) => each[kind]);
    if (picked.some(({ i }) => now.chars[i][kind] !== on)) return `${on ? 'not all on' : 'not all off'}: ${result}`;
  } else if (before.chars.some((each, i) => isLetter(each.char) && now.chars[i][kind] && !each[kind] && !whole(each.at))) return `only signs were chosen, and a letter gained it: ${result}`;
  const exact = plainly(text, kind, from, to, before);
  for (const [i, each] of before.chars.entries()) {
    if (each.at >= from && each.at < to) continue;
    if (!isLetter(each.char) || now.chars[i][kind] === each[kind]) continue;
    if (exact) return `unselected "${each.char}" at ${each.at} changed, where the plain signs do it alone: ${result}`;
    /** On only: the rest of a whole the selection reaches into, or of a word Markdown cannot cut there. */
    const beside = each.at < from ? text.slice(each.at, from) : text.slice(to, each.at + 1);
    if (now.chars[i][kind] && (whole(each.at) || !/\s/.test(beside))) continue;
    return `unselected "${each.char}" at ${each.at} changed: ${result}`;
  }
  if (change !== null && (change.select[0] > change.select[1] || change.select[1] > result.length)) return 'the selection is outside the text';
  return undefined;
};

for (const [index, text] of TEXTS.entries())
  for (const kind of KINDS)
    test(`text ${index + 1}, ${kind}: every selection`, () => {
      const found = [];
      let changed = 0;
      for (let from = 0; from <= text.length; from++)
        for (let to = from; to <= text.length; to++) {
          const problem = judge(text, kind, from, to);
          if (problem !== undefined) found.push(`${JSON.stringify(text.slice(0, from))} [${JSON.stringify(text.slice(from, to))}]: ${problem}`);
          if (emphasized(text, from, to, kind, parse) !== null) changed++;
        }
      assert.ok(changed > text.length, `CONTROL: the command changes the text (${changed})`);
      assert.equal(found.length, 0, `${found.length} of them, first: ${found.slice(0, 4).join('\n')}`);
    });

test('CONTROL: a command that takes in the whole word is refused, where the plain signs would do', () => {
  const before = look('ab cdef gh');
  assert.equal(plainly('ab cdef gh', 'bold', 4, 6, before), true, 'c[de]f can be said');
  assert.equal(plainly('x"a"', 'bold', 1, 4, look('x"a"')), false, 'x**"a"** cannot');
  assert.equal(plainly('**abcdef**', 'bold', 4, 6, look('**abcdef**')), true, 'and off, ab**cd**ef');
});

test('a long list costs by its lines and not by its square; a press with a line that cannot be said ends in time', () => {
  const of = (lines, line) => Array.from({ length: lines }, () => line).join('\n');
  const parsed = (text) => {
    let chars = 0;
    const change = emphasized(text, 0, text.length, 'bold', (part) => ((chars += part.length), parse(part)));
    return { chars, change };
  };
  const [small, large] = [parsed(of(100, '- an item of *some* words')), parsed(of(1000, '- an item of *some* words'))];
  assert.ok(small.change !== null && large.change !== null, 'CONTROL: both are changed');
  assert.ok(large.chars < small.chars * 12, `characters parsed: ${small.chars} for 100 lines, ${large.chars} for 1,000`);
  const [short, long] = [parsed(of(100, 'some words and *more* of them')), parsed(of(1000, 'some words and *more* of them'))];
  assert.ok(short.change !== null && long.change !== null, 'CONTROL: a paragraph of that many lines is changed too');
  assert.ok(long.chars < short.chars * 12, `characters parsed, one paragraph: ${short.chars} for 100 lines, ${long.chars} for 1,000`);
  /** Counted, not timed: no line may cost more than its cap, and the press has one of its own. */
  const worst = parsed(of(1000, '- `a` <b>\\*"*"*__"*"__'));
  assert.ok(worst.chars < 2_000_000, `characters parsed: ${worst.chars}`);
});

test('CONTROL: the judge sees a mark that shows, a style that moved, and a command that did nothing', () => {
  assert.notEqual(look('x**"a**').words, look('x"a').words);
  assert.equal(look('a **b** c').words, 'a b c');
  assert.deepEqual(look('*a **b***').chars.map(({ char, bold, italic }) => [char, bold, italic]), [['a', false, true], [' ', false, true], ['b', true, true]]);
  assert.notEqual(look('- a').structure, look('a').structure);
});

const show = (marked, kind) => {
  const [from, rest] = [marked.indexOf('['), marked.replace('[', '')];
  const caret = marked.indexOf('|');
  const [text, a, b] = caret >= 0 ? [marked.replace('|', ''), caret, caret] : [rest.replace(']', ''), from, rest.indexOf(']')];
  const change = emphasized(text, a, b, kind, parse);
  if (change === null) return null;
  const result = applied(text, change);
  const [c, d] = change.select;
  return c === d ? `${result.slice(0, c)}|${result.slice(c)}` : `${result.slice(0, c)}[${result.slice(c, d)}]${result.slice(d)}`;
};
for (const [kind, before, after] of [
  ['bold', 'a [word] b', 'a **[word]** b'],
  ['bold', 'a [ word ]b', 'a  **[word]** b'],
  ['bold', 'a wo|rd b', 'a **wo|rd** b'],
  ['bold', 'a | b', null],
  ['bold', 'a **two wo|rds** b', 'a two wo|rds b'],
  ['bold', '**ab[cd]ef**', '**ab**[cd]**ef**'],
  ['bold', '**ab**[cd]', '**ab[cd]**'],
  ['italic', 'a [word] b', 'a *[word]* b'],
  ['strike', '[gone]', '~~[gone]~~'],
  ['bold', '[x **in** y]', '**[x in y]**'],
  ['bold', '[one\ntwo]', '**[one**\n**two]**'],
  ['bold', 'ab[cd]ef', 'ab**[cd]**ef'],
  ['bold', '\u{1D54F}y| z', '**\u{1D54F}y|** z'],
  ['bold', 'a [e]\u0301 b', 'a **[e\u0301]** b'],
  ['bold', '**1. o|ne**', null],
])
  test(`${kind}: ${JSON.stringify(before)}`, () => assert.equal(show(before, kind), after));
