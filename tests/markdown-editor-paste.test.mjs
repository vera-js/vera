/**
 * **A rich paste as Markdown** (`./paste`): what each HTML becomes, what is left to the browser's own paste, and where it goes in the text. From source,
 * in jsdom; the clipboard itself is the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

registerHooks({
  resolve: (specifier, context, next) => {
    const own = /^@verajs\/(components-utils|shared-utils)$/.exec(specifier);
    if (own !== null) return next(new URL(`../packages/${own[1]}/src/index.ts`, import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;
globalThis.window = new JSDOM('').window;
const { markdownOf, richPaste } = await import('../packages/components/markdown-editor/src/paste/paste.ts');
const { spansOf } = await import('../packages/components/markdown-editor/src/markdown-editor/inline.ts');

const says = (cases) => {
  for (const [html, markdown] of cases) assert.equal(markdownOf(html), markdown, html);
};

test('words and their looks, links and pictures; none of these is a plain paste', () => {
  says([
    ['<p>only words, 2 * 3 and [a]</p>', null],
    ['<div>one</div><div>two</div>', null],
    ['a <b>bold</b>, <em>italic</em>, <del>gone</del> and <code>co`de</code>', 'a **bold**, *italic*, ~~gone~~ and ``co`de``'],
    ['<b><i>both</i> one</b>', '***both* one**'],
    ['a<b> bold </b>b', 'a **bold** b'],
    ['<b>one</b><b>two</b>', '**onetwo**'],
    ['<b>Note:</b>the words', '**Note**:the words'],
    ['<b>Note:</b> the words', '**Note:** the words'],
    ['see <a href="https://a.b/c(d)">this <b>page</b></a>.', 'see [this **page**](<https://a.b/c(d)>).'],
    ['<a href="https://a.b">https://a.b</a>', 'https://a.b'],
    ['<b>x</b> <a href="javascript:alert(1)">y</a> <a href="/z">z</a>', '**x** y z'],
    ['<img src="https://a.b/p.png" alt="A [cat]"><img src="data:image/png;base64,AA" alt="no">', '![A \\[cat\\]](https://a.b/p.png)'],
    ['<b>a</b><br>b', '**a**\\\nb'],
    ['<b>x</b><script>no()</script><style>no{}</style>', '**x**'],
  ]);
});

test('what would be read as a sign is escaped, and nothing else is', () => {
  says([
    ['<b>x</b> snake_case, 2 * 3, a*b, _so_, [x], &lt;div&gt;, a &lt; b, &amp;amp; and \\*', '**x** snake_case, 2 * 3, a\\*b, \\_so\\_, \\[x\\], \\<div>, a < b, \\&amp; and \\\\\\*'],
    ['<b>x</b> https://a.b/c_d_*e', '**x** https://a.b/c_d_*e'],
    ['<h1>T</h1><p># no</p><p>1. no</p><p>- no</p><p>&gt; no</p><p>#tag 2026.</p>', '# T\n\n\\# no\n\n1\\. no\n\n\\- no\n\n\\> no\n\n#tag 2026.'],
  ]);
});

test('blocks: headings, lists in lists, tasks, quotes, code, a table, a divider', () => {
  says([
    ['<h2><b>Title</b> one</h2><p>a</p><hr><p>b</p>', '## **Title** one\n\na\n\n---\n\nb'],
    ['<h3><b>All bold</b></h3>', '### All bold'],
    ['<ul><li>a<ul><li>b</li></ul></li><li><p>c</p><p>d</p></li></ul>', '- a\n  - b\n- c\n\n  d'],
    ['<ol start="9"><li>a<ul><li>b</li></ul></li><li>c<pre>x\n\ny</pre></li></ol>', '9. a\n   - b\n10. c\n\n    ```\n    x\n\n    y\n    ```'],
    ['<ul><li>a</li><ul><li>b</li></ul></ul>', '- a\n  - b'],
    ['<ul><li><input type="checkbox" checked> a</li><li><input type="checkbox"> b</li></ul>', '- [x] a\n- [ ] b'],
    ['<blockquote><p>a</p><ul><li>b</li></ul></blockquote>', '> a\n> - b'],
    ['<pre><code class="language-js">if (a &lt; b) {\n  c();\n}\n</code></pre>', '```js\nif (a < b) {\n  c();\n}\n```'],
    ['<pre>a<br>```</pre>', '````\na\n```\n````'],
    ['<table><tr><th>a</th><th style="text-align:right">b|c</th></tr><tr><td><p>1</p><p>2</p></td></tr></table>', '| a | b\\|c |\n| --- | ---: |\n| 1 2 |  |'],
    ['<table><tr><td><h1>One cell</h1></td></tr></table>', '# One cell'],
  ]);
});

test('no word in sight is lost, and none out of sight comes in: beside a list\'s items, in a caption, in code, in a drawn emoji', () => {
  says([
    ['<ul><li>One</li>loose <b>words</b> here<li>Two</li></ul>', '- One\n- loose **words** here\n- Two'],
    ['<ol>first<li>One</li><p>a</p><div>b</div></ol>', '1. first\n2. One\n3. a\n4. b'],
    ['<ul>\n  <li>One</li>\n  <!-- no --><script>no()</script>\n  <li>Two</li>\n</ul>', '- One\n- Two'],
    ['<ul>a<ul><li>b</li></ul></ul>', '- a\n  - b'],
    ['<table><caption>This <b>week</b></caption><tr><th>Day</th></tr><tr><td>Mon</td></tr></table>', 'This **week**\n\n| Day |\n| --- |\n| Mon |'],
    ['<table><caption>One</caption><tr><td>cell</td></tr></table>', 'One\n\ncell'],
    ['<table><caption>Alone</caption></table>', 'Alone'],
    ['<table><tr><td><table><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></table></td><td>d</td></tr></table>', '| a b c | d |\n| --- | --- |'],
    ['<h2>A</h2><pre>b <script>no</script><style>no</style><svg><text>no</text></svg><button>Copy</button><span style="mso-list:Ignore">no</span>c</pre>', '## A\n\n```\nb c\n```'],
    ['<b>x</b> <button>Copy</button>', '**x**'],
    ['<h3><button aria-expanded="false">Why?</button></h3><p>So. <button>Share</button></p>', '### Why?\n\nSo.'],
    ['<h3>1. <button>Why?</button><style>no</style></h3><h3>Install <button>Copy link</button></h3>', '### 1. Why?\n\n### Install'],
    ['<dl><dt><button><b>Why?</b></button></dt><dd>So.</dd></dl>', '**Why?**\n\nSo.'],
    ['<pre><div>a</div><div><br></div><div><div>b</div></div>c<div>d\n</div><span>e</span><div>f</div></pre>', '```\na\n\nb\nc\nd\ne\nf\n```'],
    ['<pre><table><tbody>\n<tr><td>1</td> <td><div>a</div></td></tr>\n<tr><td></td><td>  b</td></tr>\n<tr><td><p>3</p></td><td>c</td></tr>\n</tbody></table>d</pre>', '```\n1\ta\n  b\n3\tc\nd\n```'],
    ['<pre>a<!----><div>b</div>c<div></div>d<span>e<div>f</div></span><!--no--><div>g</div>\n</pre>', '```\na\nb\nc\nde\nf\ng\n```'],
    ['<h3><button>Why?</button><button>Copy</button></h3><button><h3>How?</h3></button><button><b>Share</b></button>', '### Why? Copy\n\n### How?'],
    ['<h2><fieldset>a</fieldset>b</h2>', '## a b'],
    ['<details><summary>Sum</summary>body <b>x</b></details>', 'Sum\n\nbody **x**'],
    ['Hi <img alt="💛" src="https://a.b/e.png"><img alt=" 👩🏽‍💻 " src="data:,"> <img alt="🇫🇷1️⃣" src="/e.png">', 'Hi 💛👩🏽‍💻 🇫🇷1️⃣'],
    ['<img alt="1" src="https://a.b/1.png"> <img alt="💛 love" src="https://a.b/2.png">', '![1](https://a.b/1.png) ![💛 love](https://a.b/2.png)'],
  ]);
});

/** A page put together by chance, right or wrong, each word in it a number of its own; `no` is what nobody sees. */
const pageOf = (seed) => {
  let state = seed;
  const next = (n) => (state = (state * 48271) % 2147483647) % n;
  const of = (...kinds) => kinds[next(kinds.length)];
  const times = (most, make) => Array.from({ length: 1 + next(most) }, make).join('');
  let count = 0;
  const word = () => `w${++count}x`;
  const out = () => of('<script>no</script>', '<style>no</style>', '<template>no</template>', '<svg><title>no</title><text>no</text></svg>', '<button>no</button>', '<select><option>no</option></select>', '<span style="mso-list:Ignore">no</span>', '<!--no-->');
  const looked = () => {
    const tag = of('b', 'i', 's', 'code', 'span', 'a href="https://a.b/c"');
    return `<${tag}>${word()}</${tag.split(' ')[0]}>`;
  };
  /** Words of a line stand apart; what is around the line may touch it, so two blocks run together are seen. */
  const line = () => Array.from({ length: 1 + next(3) }, () => (next(8) === 0 ? out() + word() : next(3) === 0 ? looked() : word())).join(of(' ', ' ', '<br>'));
  /** Where a heading has no other words, its button's are the heading. */
  const titled = () => (next(4) === 0 ? `<button>${looked()} ${word()}</button>` : line());
  const list = (depth) => {
    const tag = of('ul', 'ol');
    return `<${tag}>${times(4, () => of(() => `<li>${part(depth)}${next(3) === 0 ? part(depth) : ''}</li>`, () => `<li>${line()}</li>`, () => `<li>${line()}</li>`, () => list(depth - 1), () => ` ${line()} `, () => `<div><li>${line()}</li></div>`, out)())}</${tag}>`;
  };
  const cell = (depth) => of(() => `<td>${part(depth)}</td>`, () => `<th>${line()}</th>`)();
  const part = (depth) =>
    depth <= 0
      ? `<p>${line()}</p>`
      : of(
          () => `<p>${line()}</p>`,
          () => list(depth - 1),
          () => list(depth - 1),
          () => `<table>${next(2) === 0 ? `<caption>${line()}</caption>` : ''}${times(3, () => `<tr>${times(3, () => cell(depth - 1))}</tr>`)}</table>`,
          () => `<blockquote>${times(2, () => part(depth - 1))}</blockquote>`,
          () => `<div>${line()}${part(depth - 1)}${line()}</div>`,
          () => `<b>${part(depth - 1)}</b>`,
          () => `<h2>${titled()}</h2>`,
          () => `<pre>${line()}</pre>`,
          () => `<pre>${times(3, () => `<div>${line()}</div>`)}${line()}</pre>`,
          () => `<pre><table>${times(3, () => `<tr><td>${word()}</td>\n<td><div>${line()}</div></td></tr>\n`)}</table></pre>`,
          () => `<button><h3>${looked()} ${word()}</h3></button>`,
          () => `<dl><dt>${titled()}</dt><dd>${part(depth - 1)}</dd></dl>`,
          () => `<details><summary>${line()}</summary>${line()}</details>`,
          () => `<figure>${part(depth - 1)}<figcaption>${line()}</figcaption></figure>`,
        )();
  return times(3, () => part(3));
};
test('every word in sight comes out once, in its order and apart from the next (seeded)', () => {
  const off = [];
  let words = 0;
  let plain = 0;
  const seeds = extendSeeds(Array.from({ length: 600 }, (_, i) => i + 1));
  for (const seed of seeds) {
    const html = pageOf(seed);
    /** The parser moves what is nested wrongly, so the order is the one it ends with. */
    const want = new window.DOMParser().parseFromString(html, 'text/html').body.textContent.match(/w\d+x/g);
    const markdown = markdownOf(html);
    if (markdown === null) {
      plain++;
      continue;
    }
    words += want.length;
    const got = markdown.match(/w\d+x/g) ?? [];
    const why = got.join() !== want.join() ? `${want.length} words, ${got.length} came` : /x(?:[*_~`]|\]\([^)]*\))*w\d/.test(markdown) ? 'two words touch' : /\bno\b/.test(markdown) ? 'what nobody sees' : '';
    if (why !== '') off.push([seed, why, html, markdown]);
  }
  assert.ok(words > seeds.length * 8, `CONTROL: ${words} words`);
  assert.ok(plain < seeds.length * 0.1, `CONTROL: ${plain} of ${seeds.length} say no more than their plain text`);
  assert.deepEqual(off.sort((a, b) => a[2].length - b[2].length).slice(0, 4), [], `${off.length} of ${seeds.length}`);
});

test("Google Docs' styles and wrapper, and Word's lists of paragraphs", () => {
  says([
    ['<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr"><span style="font-weight:400">a </span><span style="font-weight:700;font-style:italic">b</span></p><br><p><span style="text-decoration:line-through">c</span></p></b>', 'a ***b***\n\n~~c~~'],
    ['<b style="font-weight:normal"><p>only words</p></b>', null],
    [
      "<p class=MsoListParagraph style='text-indent:-18pt;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>·<span>&nbsp;&nbsp;</span></span><![endif]>One</p>" +
        "<p style='mso-list:l0 level2 lfo1'><span style='mso-list:Ignore'>1.<span>&nbsp;</span></span>Two</p><p style='mso-list:l0 level2 lfo1'><span style='mso-list:Ignore'>2.</span>Three</p><p style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>·</span>Four</p><p>After</p>",
      '- One\n  1. Two\n  2. Three\n- Four\n\nAfter',
    ],
  ]);
});

const data = (html, ...types) => ({ types: ['text/html', ...types], getData: (type) => (type === 'text/html' ? html : '') });
const pasted = (text, html, ...types) => {
  const [before, after = ''] = text.split('|');
  const change = richPaste().paste(data(html, ...types), { text: before + after, from: before.length, to: before.length });
  return change === null ? null : (before + after).slice(0, change.from) + change.insert + (before + after).slice(change.to);
};
test('where it goes: words into the line, blocks apart, in a quote or an item behind its signs, none in code', () => {
  for (const [text, html, want] of [
    ['one | two', '<b>x</b>', 'one **x** two'],
    ['one| two', '<h1>x</h1>', 'one\n\n# x\n\n two'],
    ['one\n|\ntwo', '<h1>x</h1><p>y</p>', 'one\n\n# x\n\ny\n\ntwo'],
    ['|', '<h1>x</h1><p>y</p>', '# x\n\ny'],
    ['> one|', '<ul><li>a</li><li>b</li></ul>', '> one\n>\n> - a\n> - b'],
    ['- one\n- |', '<ul><li>a</li><li>b</li></ul>', '- one\n- a\n- b'],
    ['- one|', '<p><b>a</b></p><p>b</p>', '- one\n\n  **a**\n\n  b'],
    ['```\n|\n```', '<b>x</b>', null],
  ])
    assert.equal(pasted(text, html), want, `${text} + ${html}`);
  assert.equal(pasted('|', '<div style="color:red"><b>x</b></div>', 'vscode-editor-data'), null, 'a code editor colors its text: the text alone');
});

/** Marks that touch each other and signs are where a hand-written table is too short. Read back by the editor's own reading of a line. */
test('any mix of bold, italic and struck words reads back as those words (seeded)', () => {
  let seed = 7;
  const next = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const WORDS = ['ab', 'cd.', ' e', 'f ', '(g)', 'h i', 'j,', 'k'];
  const TAGS = ['b', 'i', 's'];
  let read = 0;
  let whole = 0;
  const off = [];
  for (let n = 0; n < 3000; n++) {
    const runs = Array.from({ length: 1 + next(4) }, () => [WORDS[next(WORDS.length)], TAGS.filter(() => next(3) === 0)]);
    const html = runs.map(([text, tags]) => tags.reduceRight((inner, tag) => `<${tag}>${inner}</${tag}>`, text)).join('');
    const markdown = markdownOf(html);
    if (markdown === null) continue;
    read++;
    const spans = spansOf(markdown, 0, markdown.length);
    let plain = '';
    for (let at = 0; at < markdown.length; at++) if (!spans.some(({ open, close }) => (at >= open[0] && at < open[1]) || (at >= close[0] && at < close[1]))) plain += markdown[at];
    const want = runs.map(([text]) => text).join('').replace(/\s+/g, ' ').trim();
    if (plain !== want) off.push([html, markdown]);
    /** The looks of each letter, asked and got. */
    const got = [];
    for (let at = 0; at < markdown.length; at++) if (/[a-z]/.test(markdown[at])) got.push(spans.filter(({ open, close }) => at >= open[1] && at < close[0]).map(({ kind }) => kind[0]).sort().join(''));
    if (got.join() === runs.flatMap(([text, tags]) => [...text].filter((char) => /[a-z]/.test(char)).map(() => [...tags].sort().join(''))).join()) whole++;
  }
  assert.ok(read > 1500, `CONTROL: ${read} read`);
  /** Where words of several looks touch with no space, some looks have no signs that say them. */
  assert.ok(whole > read * 0.8, `${whole} of ${read} with every look`);
  assert.deepEqual(off.slice(0, 12), [], `${off.length} of ${read}`);
});
