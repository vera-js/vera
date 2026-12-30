/**
 * **The SSR parser against parse5, over a corpus.**
 *
 * Markup assigned as a string now gets a node view, which means a parser — and a parser that builds
 * the *wrong* tree is worse than the empty answer it replaced, because it answers a query
 * confidently. So the rule is: **decline, or agree. Never disagree.**
 *
 * parse5 is the oracle and stays a devDependency; nothing ships it. Where our parser returns `null`
 * the input is recorded as declined and nothing is asserted about it beyond the fact that no tree
 * was served. Where it returns a tree, that tree must match parse5's element structure exactly.
 *
 * The second assertion is the one that protects the page: a parse is only *kept* by `nodes.js` if
 * re-serializing it reproduces the input byte for byte, so every accepted input here is also checked
 * for that here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultTreeAdapter, html as parse5Html, parseFragment as parse5Fragment } from 'parse5';
import { contentSpace, parseFragment } from '../packages/ssr/dist/vera/parse.js';
import { TextShim, CommentShim } from '../packages/ssr/dist/vera/nodes.js';
import '@verajs/ssr';
import { wire } from '@verajs/core';
import { namedReferences } from '@verajs/ssr/named-references';
import { printed } from './console-args.mjs';
import { extendSeeds } from './fuzz-seeds.mjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/**
 * **The unparsed-markup warning, one row per PROCESS** (4c, 2026-10-09). It is said once per process per component —
 * a server renders per request — so a row run after another row has already said it would see a silence that
 * proves nothing, and a QUIET row after any warning would pass for the same wrong reason. Each row is a child
 * process with nothing said yet.
 */
const BUILDS = {
  alone: (host) => { host.innerHTML = '<p>x</b>'; },
  mixed: (host) => { host.innerHTML = '<p>x</b>'; host.appendChild(document.createElement('b')); },
  twice: (host) => { host.innerHTML = '<p>x</b>'; void host.children.length; const other = document.createElement('div'); other.innerHTML = '<i>y</b>'; void other.children.length; },
  'well-formed markup': (host) => { host.innerHTML = '<b>good</b>'; },
  'markup plus an appended element': (host) => { host.innerHTML = '<b>good</b>'; host.appendChild(document.createElement('i')); },
  'append() with plain text': (host) => { host.append('plain text'); },
  'append() with a string that looks like markup': (host) => { host.append('<p>x</b>'); },
};
const ROW = process.env.VERA_PARSE_ROW;
if (ROW) {
  const { markup, build } = JSON.parse(ROW);
  const said = [];
  console.warn = (...args) => said.push(printed(args).join(' '));
  const host = document.createElement('div');
  if (markup !== undefined) host.innerHTML = markup;
  else BUILDS[build](host);
  const children = host.children.length;
  process.stdout.write(JSON.stringify({ said: said.filter((line) => /could not be parsed/.test(line)), children }));
  process.exit(0);
}
const row = (spec) => {
  const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
    encoding: 'utf8',
    /** No seeds of the run's: `fuzz-seeds.mjs` prints them as it loads, in front of the answer. */
    env: { ...process.env, VERA_FUZZ_ROTATE: '', VERA_FUZZ_SEEDS: '', VERA_PARSE_ROW: JSON.stringify(spec) },
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

/**
 * Element structure, attributes, AND every text and comment value. Values were not compared until 2026-10-06, and the
 * 67-row corpus was clean only because of that: the parser kept CR where the input stream normalizes it, left RCDATA
 * (`<textarea>`, `<title>`) undecoded, and kept the line feed a `<pre>`/`<listing>`/`<textarea>` start tag takes — so
 * a server component READING its content saw what no browser holds, while every tree matched.
 */
/**
 * **Foreign content is compared all the way down** (2026-11-18). `<svg>` and `<math>` are opaque boundaries to the
 * parser — each interior is kept as one chunk and parsed in its own namespace when a node view of it is asked for
 * (`contentSpace`) — so here every chunk is parsed the same way and compared with what parse5 built: namespace, the
 * case-adjusted tag (`linearGradient`), the attributes by qualified name (`viewBox`, `xlink:href`) and the children.
 * Until 2026-11-18 the comparison stopped at the boundary, so nothing in foreign parsing had an oracle — and the
 * interior was parsed as HTML (a self-closing `<circle/>` declined, every element in the HTML namespace).
 *
 * An interior the parser DECLINES makes the whole input declined (`null`), which is allowed and never counted as
 * agreement. `<template>` is still compared at its boundary, for the reason below.
 *
 * **`<template>` is compared the same way**, and for a reason that is about the question this
 * parser answers rather than about convenience: a real DOM does not match template content from the
 * host, so `host.querySelector('b')` never finds a `<b>` inside a `<template>` — an opaque chunk and
 * parse5's content fragment agree on everything a selector can see. The parse used to refuse such
 * markup outright, which cost a component with a `<template>` anywhere in it its entire node view.
 */
const factories = {
  element: (name, namespace) => (namespace ? document.createElementNS(namespace, name) : document.createElement(name)),
  text: (data) => new TextShim(data),
  comment: (data) => new CommentShim(data),
};
/** Our entries as a tree, each opaque interior parsed in its own space; `null` when any interior declined. */
const ours = (entries) => {
  const out = [];
  for (const element of entries) {
    if (typeof element === 'string') continue;
    if (element instanceof TextShim) out.push({ text: element.data });
    else if (element instanceof CommentShim) out.push({ comment: element.data });
    else if (element.localName === 'template' && element.namespaceURI === 'http://www.w3.org/1999/xhtml') out.push({ tag: 'template', foreign: true });
    else {
      let kids = [];
      for (const entry of element._entries)
        if (typeof entry === 'string') {
          const parsed = parseFragment(entry, factories, contentSpace(element));
          if (parsed === null) return null;
          const tree = ours(parsed);
          if (tree === null) return null;
          kids.push(...tree);
        } else {
          const tree = ours([entry]);
          if (tree === null) return null;
          kids.push(...tree);
        }
      out.push({ tag: element.localName, ns: element.namespaceURI, attrs: [...element._attributes].sort(([x], [y]) => (x < y ? -1 : 1)), children: kids });
    }
  }
  return out;
};

const theirs = (nodes) =>
  nodes.map((node) =>
    node.nodeName === '#text'
      ? { text: node.value }
      : node.nodeName === '#comment'
        ? { comment: node.data }
        : node.tagName === 'template' && node.namespaceURI === 'http://www.w3.org/1999/xhtml'
          ? { tag: 'template', foreign: true }
          : {
              tag: node.tagName,
              ns: node.namespaceURI,
              attrs: node.attrs.map((a) => [a.prefix ? `${a.prefix}:${a.name}` : a.name, a.value]).sort(([x], [y]) => (x < y ? -1 : 1)),
              children: theirs(node.childNodes ?? []),
            }
  );

const CORPUS = [
  /* Ordinary, well-formed. */
  '<b>x</b>',
  '<div class="a"><span id="s">t</span></div>',
  '<p>one</p><p>two</p>',
  'plain text',
  'text <b>bold</b> tail',
  '<div\n  class="a"\n  id="b"\n>x</div>',
  '<div class=unquoted>x</div>',
  "<div class='single'>x</div>",
  '<input value="a" disabled>',
  '<div data-x="1" data-y="2"><i></i><u></u></div>',
  '<!-- a comment --><b>after</b>',
  '<b>before</b><!-- c -->',

  /* Void elements. */
  '<br>',
  '<img src="a.png"><hr>',
  '<div><br><br></div>',

  /* Implied end tags — the part of the spec well-formed markup actually leans on. */
  '<ul><li>a<li>b</ul>',
  '<ul><li>a</li><li>b</li></ul>',
  '<ol><li>one<li>two<li>three</ol>',
  '<dl><dt>a<dd>b<dt>c<dd>d</dl>',
  '<select><option>a<option>b</select>',
  '<p>one<p>two',
  '<p>text<div>block</div>',

  /* Raw text. */
  '<style>.a { color: red }</style>',
  '<script>var a = "<b>";</script>',
  '<textarea>a < b</textarea>',
  '<title>t</title>',

  /* Entities. */
  '<p title="a &amp; b">t</p>',
  '<p>a &amp; b</p>',
  '<p title="a &#38; b">t</p>',

  /* Foreign content, compared all the way down (2026-11-18). */
  '<svg viewBox="0 0 8 8"><circle cx="4" /></svg>',
  '<svg><circle r="1"/><rect width="2"/><g><path d="M0 0"/></g></svg>',
  '<svg viewbox="0 0 1 1"><lineargradient gradientunits="userSpaceOnUse" spreadmethod="pad"><stop offset="0"/></lineargradient><clippath id="c"/></svg>',
  '<svg><foreignObject><p>x</p><b>y</b></foreignObject><desc><b>d</b></desc><title>t &amp; u</title></svg>',
  '<svg><style>.a{fill:red}</style><script>go()</script><title>a &amp; b</title></svg>',
  '<svg><svg><circle/></svg><math><mi>x</mi></math></svg>',
  '<svg><circle></CIRCLE><RECT/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#a"/></svg>',
  '<svg><text>a<tspan>b</tspan>c</text><!--note--></svg>',
  '<div><svg><g/></svg><b>after</b></div>',
  '<math><mrow><mi>x</mi><mo>+</mo><mn>1</mn></mrow><msup><mi>a</mi><mn>2</mn></msup></math>',
  '<math definitionurl="u"><mi mathvariant="bold">x</mi><mspace width="1em"/></math>',
  '<math><semantics><mi>x</mi><annotation-xml encoding="text/html"><p>h</p></annotation-xml></semantics></math>',
  '<math><annotation-xml encoding="image/svg+xml"><svg><circle r="1"/></svg></annotation-xml></math>',
  '<math><mtext><b>bold</b> text</mtext></math>',
  '<div class="card"><svg viewBox="0 0 8 8"><circle cx="4"/></svg><h2>T</h2></div>',
  '<p>before</p><svg><g><path d="M0 0"/></g></svg><p>after</p>',
  '<math><mi>x</mi></math>',

  /* Markup of the shape components actually emit. */
  '<button type="button" class="btn btn-primary" aria-pressed="false">Save</button>',
  '<div class="card"><header><h2>Title</h2></header><p>Body text.</p></div>',
  '<nav><ul><li><a href="/a">A</a></li><li><a href="/b">B</a></li></ul></nav>',
  '<form><label for="n">Name</label><input id="n" name="n" required></form>',
  '<select name="s"><option value="1" selected>One</option><option value="2">Two</option></select>',
  '<table><thead><tr><th>H</th></tr></thead><tbody><tr><td>C</td></tr></tbody></table>',
  '<picture><source srcset="a.webp" type="image/webp"><img src="a.png" alt="a"></picture>',
  '<details><summary>More</summary><p>Hidden</p></details>',
  '<slot name="header"></slot><slot></slot>',
  '<my-component prop="1"><span slot="title">T</span></my-component>',
  '<div data-a="1" data-b data-c="">flags</div>',
  '<p>Text with <strong>nesting</strong> and <em>more <code>deep</code></em>.</p>',
  '<div\n><span\n  class="x"\n  >y</span\n></div>',
  '<blockquote cite="https://example.com/a?b=1&amp;c=2">q</blockquote>',
  '<pre>  spaced\n  lines  </pre>',
  '<dl><dt>a<dd>b</dl>',
  '<ruby>base<rt>note</rt></ruby>',
  '<video controls muted playsinline><source src="a.mp4"></video>',
  '<div>&lt;not a tag&gt;</div>',
  '<span>5 &gt; 3 &amp;&amp; 2 &lt; 4</span>',
  '<div title="quotes \'inside\'">x</div>',
  "<div title='double \"inside\"'>x</div>",
  '<input value="">',
  '<div></div><div></div><div></div>',
  '<a href="#">#</a>',
  '<h1>a</h1><h2>b</h2><h3>c</h3>',

  /* Things it is expected to decline rather than guess at. */
  '<div><span>never closed',
  '<b><i></b></i>',
  '<div/>',
  '<table><tr><td>a</td></tr></table>',
  '<table><tbody><tr><td>a</td></tr></tbody></table>',
  '<table><tbody><tr><td>a<td>b</tr></tbody></table>',
  '<template><b>x</b></template>',
  '</stray>',

  /* Values: what the parser makes of the bytes (compared since 2026-10-06). */
  '<textarea>a &amp; b</textarea>',
  '<title>a &amp; b &#60;</title>',
  '<p>a\r\nb\rc</p>',
  '<p>a&#13;b</p>',
  '<p title="a\r\nb">x</p>',
  '<!--a\r\nb--><i></i>',
  '<script>a\r\nb</script>',
  '<pre>\nabc</pre>',
  '<pre>\n\nabc</pre>',
  '<pre>\r\nabc</pre>',
  '<pre>\rabc</pre>',
  '<pre>&#10;abc</pre>',
  '<pre>&#x0A;abc</pre>',
  '<pre>&#100;</pre>',
  '<pre> \nabc</pre>',
  '<pre class="x">\nabc</pre>',
  '<textarea>\nabc</textarea>',
  '<listing>\nabc</listing>',
  '<div>\nabc</div>',
  '<p>&#38 &#x26 a&#10b</p>',
  '<p title="&#38">x</p>',
  /* A NUL in an attribute value is U+FFFD, written raw or as a reference (2026-11-23). */
  '<p title="a\0b" id=c\0d>x</p>',
  '<p title="&#0;">x</p>',
  /* And in a tag name or an attribute name: the element `p\uFFFDq` and the attribute `a\uFFFDb`, closed by its own end tag. */
  '<p a\0b="1">x</p>',
  '<p\0q id=t>x</p\0q>',
];

/**
 * **An end tag HTML lets an author leave out, and what ends the element then.** Each row parses (none may be declined),
 * agrees with parse5 and reproduces its input. The rule is asked by the open element's name: asked by the new tag's, an
 * `<option>` ends the `<optgroup>` around it.
 */
const IN_DIV = defaultTreeAdapter.createElement('div', parse5Html.NS.HTML, []);
const LEFT_OUT = [
  '<optgroup label="G"><option value="a">A</option><option value="b" selected>B</option></optgroup>',
  '<optgroup label="G"><option>a<option>b</optgroup><option>c</option>',
  '<optgroup label="G"><optgroup label="H"><option>a</option></optgroup></optgroup>',
  '<select><optgroup label="G"><option>a</option></optgroup></select>',
  '<select><optgroup label="G"><option>a<optgroup label="H"><option>b</select>',
  '<select><option>a<hr><option>b</select>',
  '<table><thead><tr><th>a<tbody><tr><td>b<tfoot><tr><td>c</table>',
  '<table><thead><tr><th>a</th></tr><tbody><tr><td>b</td></tr></table>',
  '<table><tbody><tr><td>a<tbody><tr><td>b</table>',
  '<table><caption>c<colgroup><col><thead><tr><th>a</table>',
  '<table><tbody><tr><td><p>a<td>b<tr><td><p>c</table>',
  '<table><tbody><tr><td><li>a<td><dt>b<dd>c<th><option>d<tr><td><rt>e</table>',
  '<table><caption><p>a<colgroup><col><tbody></table>',
  '<table><tbody><tr><td>a<caption>b</table>',
  '<ruby>a<rt>b<rp>c<rt>d</ruby>',
  '<ruby><p>a<rt>b</ruby>',
  '<ruby><li>a<rt>b</ruby>',
  '<p>a<hr>b',
  /** No `<ruby>` around them: nothing ends the first. */
  '<rt>a<rt>b',
  '<ul><li><p>a<li><p>b</ul>',
  '<dl><dt>a<dd><p>b<dt>c<dd>d</dl>',
];

test('an end tag left out: the open element is ended by the tags HTML names, and by no other', () => {
  for (const markup of LEFT_OUT) {
    const parsed = parseFragment(markup, factories);
    assert.notEqual(parsed, null, `declined ${JSON.stringify(markup)}`);
    assert.deepEqual(ours(parsed), theirs(parse5Fragment(IN_DIV, markup).childNodes), markup);
    assert.equal(parsed.map((entry) => (typeof entry === 'string' ? entry : entry.markup())).join(''), markup);
  }
});

/** A table's part whose parent the author left out: a browser makes one, and this parser can only decline. */
test('a table\'s part directly where the part around it is missing is declined', () => {
  for (const markup of ['<table><tr><td>a</table>', '<table><td>a</table>', '<table><col></table>', '<table><tbody><td>a</table>', '<table><tfoot><th>a</table>', '<table><caption>a<col></table>'])
    assert.equal(parseFragment(markup, factories), null, markup);
});

/** A tag's name is the author's, and the parser looks its rules up by it. */
test('a tag named as a member every object has parses as any other', () => {
  const markup = '<div><constructor>x<b>y</b></constructor></div>';
  assert.deepEqual(ours(parseFragment(markup, factories)), theirs(parse5Fragment(markup).childNodes));
});

/** Mulberry32: the same strings on every machine for a seed. */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/**
 * The same rules over strings nobody chose: start and end tags of one family, in any order. Every tree given is parse5's.
 * The floors hold that trees are given at all: a parser that declined everything would pass the rest. Every table is given one.
 * CI adds a seed no run has had, so each floor stands six standard deviations under the mean of 271 seeds (761, 745, 279, 600 and 666
 * trees of 2,000, in the order below). A parser that declines every end tag left out gives at most 57 in any of them (61 seeds).
 */
test('start and end tags of one family in any order: a tree is the one parse5 builds, or none', () => {
  const FAMILIES = [
    { names: ['option', 'optgroup'], around: '', floor: 620 },
    { names: ['option', 'optgroup'], around: 'select', floor: 620 },
    { names: ['li', 'ul', 'p'], around: 'ul', floor: 190 },
    { names: ['dt', 'dd', 'p'], around: 'dl', floor: 470 },
    { names: ['rt', 'rp'], around: 'ruby', floor: 530 },
  ];
  /** A table by its grammar, for in any order nearly every string breaks it: each end tag a page may leave out is, or isn't. */
  const table = (random) => {
    const pick = (list) => list[Math.floor(random() * list.length)];
    const maybe = (text) => (random() < 0.4 ? text : '');
    const some = (most, each) => Array.from({ length: 1 + Math.floor(random() * most) }, each).join('');
    const inside = () => pick(['a', '<li>a', '<p>a', '<dt>a<dd>b', '<option>a', '<optgroup><option>a', '<rt>a', '<ruby>a<rt>b<rp>c</ruby>', '<ul><li>a<li><p>b</ul>', '<select><option>a<option>b</select>']);
    const cell = () => { const name = pick(['td', 'th']); return `<${name}>${inside()}${maybe(`</${name}>`)}`; };
    const section = () => { const name = pick(['thead', 'tbody', 'tfoot']); return `<${name}>${some(2, () => `<tr>${some(3, cell)}${maybe('</tr>')}`)}${maybe(`</${name}>`)}`; };
    return `<table>${maybe(`<caption>${inside()}${maybe('</caption>')}`)}${maybe(`<colgroup><col>${maybe('</colgroup>')}`)}${some(2, section)}</table>`;
  };
  for (const seed of extendSeeds([7])) {
    const random = seeded(seed);
    for (const { names, around, floor } of FAMILIES) {
      let given = 0;
      for (let n = 0; n < 2000; n++) {
        let inside = '';
        for (let left = 2 + Math.floor(random() * 7); left > 0; left--) {
          const name = names[Math.floor(random() * names.length)];
          inside += random() < 0.68 ? `<${name}>${random() < 0.4 ? 'x' : ''}` : `</${name}>`;
        }
        const markup = around ? `<${around}>${inside}</${around}>` : inside;
        const parsed = parseFragment(markup, factories);
        if (parsed === null) continue;
        given++;
        assert.deepEqual(ours(parsed), theirs(parse5Fragment(IN_DIV, markup).childNodes), `seed ${seed}: ${markup}`);
      }
      assert.ok(given >= floor, `seed ${seed}, ${names.join('/')}${around && ` in ${around}`}: ${given} trees of 2000`);
    }
    for (let n = 0; n < 1000; n++) {
      const markup = table(random);
      const parsed = parseFragment(markup, factories);
      assert.notEqual(parsed, null, `seed ${seed}, declined: ${markup}`);
      assert.deepEqual(ours(parsed), theirs(parse5Fragment(IN_DIV, markup).childNodes), `seed ${seed}: ${markup}`);
    }
  }
});

/**
 * **Every named reference of the HTML Standard, read by its tokenizer's rules** (2026-11-25; the table was a gap here
 * from 2026-10-06 until it shipped as `@verajs/ssr/named-references`, wired here). Names past the six this parser always knew; a legacy name
 * without its `;` in text (`&amp`); the same in an attribute value before `=` or a letter, where it is no reference
 * (`&ampx=1`, a query string's shape); the longest-name rule (`&notin;` is one name, `&notin` in text is `not` then
 * `in`, `&notit;` is `not` then `it;`); and a decoded `&amp;` that must come back as it was written. Each parses, agrees
 * with parse5 and reproduces its input.
 */
test('named references: the whole table, the legacy names, and the attribute exception', () => {
  wire([namedReferences]);
  const cases = [
    '<p>&copy; &hellip; &mdash; &Tab;|&NewLine;|</p>',
    '<p>&amp</p>',
    '<p title="&ampx=1">x</p>',
    '<p title="&amp=1&amp;b&amp">x</p>',
    '<p>&notin; &notin &notit;</p>',
    '<p>&amp;amp; &CounterClockwiseContourIntegral; &unknown; &</p>',
    '<p title="x&valueOf;y&constructor">A&constructor;B &valueOf; &hasOwnProperty; &toString; &__proto__; &constructor</p>',
  ];
  for (const markup of cases) {
    const parsed = parseFragment(markup, factories);
    assert.notEqual(parsed, null, `declined ${JSON.stringify(markup)}`);
    assert.deepEqual(ours(parsed), theirs(parse5Fragment(markup).childNodes), markup);
    let round = '';
    for (const entry of parsed) round += typeof entry === 'string' ? entry : entry.markup();
    assert.equal(round, markup, `did not round-trip ${JSON.stringify(markup)}`);
  }
});

test('never disagrees with parse5 — it matches or it declines', () => {
  const declined = [];
  let agreed = 0;

  for (const markup of CORPUS) {
    const parsed = parseFragment(markup, factories);
    const mine = parsed === null ? null : ours(parsed);
    if (mine === null) {
      declined.push(markup);
      continue;
    }
    const oracle = theirs(parse5Fragment(markup).childNodes);
    assert.deepEqual(mine, oracle, `disagreed with parse5 about ${JSON.stringify(markup)}`);

    /** And the parse must reproduce its input, or `nodes.js` throws it away. */
    let round = '';
    for (const entry of parsed) round += typeof entry === 'string' ? entry : entry.markup();
    assert.equal(round, markup, `did not round-trip ${JSON.stringify(markup)}`);
    agreed++;
  }

  /**
   * Coverage is reported rather than asserted at a threshold — a number that moves with every
   * corpus entry would put a doc edit in the way of adding a case. What is asserted is that the
   * parser is doing real work rather than declining everything, which is the way a green run here
   * could otherwise mean nothing at all.
   */
  console.log(`      parsed ${agreed}/${CORPUS.length}, declined ${declined.length}`);
  /** Foreign content must be PARSED, not declined: a decline here would let every foreign row pass while comparing nothing. */
  assert.deepEqual(declined.filter((markup) => /<(svg|math)\b/.test(markup)), [], 'no foreign input in the corpus declined');
  for (const markup of declined) console.log(`      declined: ${JSON.stringify(markup)}`);
  assert.ok(agreed >= CORPUS.length * 0.6, `only ${agreed} of ${CORPUS.length} parsed — too many declines to be useful`);
});

test('a row in a process of its own answers alone, also where the run has seeds to print (as in CI)', () => {
  const { VERA_FUZZ_SEEDS: before } = process.env;
  process.env.VERA_FUZZ_SEEDS = '5';
  try {
    assert.deepEqual(row({ markup: '<b>x</b>' }), { said: [], children: 1 });
  } finally {
    if (before === undefined) delete process.env.VERA_FUZZ_SEEDS;
    else process.env.VERA_FUZZ_SEEDS = before;
  }
});

/**
 * **The warning for unparsed markup has to describe the parser that exists.**
 *
 * It said "markup assigned as a string is not parsed on the server", which was true before this
 * parser and is now false for almost everything — nested elements, attributes, void elements,
 * comments, an unclosed tag, a table fragment and raw text all parse. Only markup the parser cannot
 * re-serialize byte-identically is declined.
 *
 * The distinction changes what the reader does next. "Not parsed" sends them to rewrite working code
 * with `createElement`; the truth is that one piece of markup was refused and making it well-formed
 * is usually the fix.
 *
 * Asserted as *when it fires* rather than by its words, which is the mistake `core-hook-lifecycle`
 * made with the bare-`render()` message: a literal match pins the wording and leaves the meaning
 * free to drift away from it.
 */
test('the unparsed-markup warning fires only for markup this DOM declines', () => {
  const warnsFor = (markup) => {
    const { said, children } = row({ markup });
    return { warned: said.length > 0, children };
  };

  /** Everything the parser handles must be quiet *and* produce children. */
  for (const markup of [
    '<b>x</b>',
    '<div><p><i>x</i></p></div>',
    '<a href="/x" class="y">z</a>',
    '<br><img src="x">',
    'lead<b>x</b>tail',
    '<!-- c --><b>x</b>',
    '<p>unclosed',
    '<td>cell</td>',
    '<script>var a = 1;</script>',
  ]) {
    const { warned, children } = warnsFor(markup);
    assert.equal(warned, false, `${markup} warned, but it parses`);
    assert.ok(children > 0, `${markup} produced no children`);
  }

  /** And the declined case warns, with advice that matches why it was declined. */
  const declined = warnsFor('<p>x</b>');
  assert.equal(declined.warned, true, 'a mismatched close should be declined and reported');
  assert.equal(declined.children, 0);

  /**
   * A MALFORMED TAG NAME declines too — it must not throw. `TAG_NAME` is loose enough that
   * `<p<div>` yields the name `p<div`, which createElement refuses with a DOMException; before the
   * guard that took the whole render down naming createElement, not the component (run-26). Now it
   * lands on the same decline-and-warn path as a stray close tag.
   */
  for (const bad of ['<p<div>x</p>', '<div=>x</div>', '<p<>x']) {
    const r = warnsFor(bad);
    assert.equal(r.warned, true, `${bad} should decline-and-warn, not throw`);
    assert.equal(r.children, 0, `${bad} should produce no children`);
  }
});

test('and the warning does not claim markup is never parsed', () => {
  const message = row({ markup: '<p>x</b>' }).said[0] ?? '';
  assert.ok(message, 'the warning did not fire');
  assert.doesNotMatch(
    message,
    /is not parsed|never parsed|not parsed on the server/,
    `the warning claims markup is not parsed, and almost all of it is: ${message}`
  );
});

/**
 * **The warning has to survive the container having other children.**
 *
 * It was guarded on `!nodes.length`, so a container holding both parsed nodes and a declined chunk
 * answered `children` with only the nodes, said **nothing**, and still emitted the declined markup
 * into the output. Some content visible and some invisible is harder to diagnose than none visible,
 * and it was precisely the half with no warning.
 *
 * Dropping that guard is safe because a surviving string entry means exactly one thing. Asserted
 * below rather than argued: markup that parses becomes nodes, `append('text')` becomes a text node,
 * and `append('<p>x</b>')` becomes a text node too — a string argument is text, not markup. So the
 * only entry still a string after parsing is a chunk the parser declined.
 */
test('a declined chunk is reported even when the element has other children', () => {
  const warningsFor = (build) => row({ build });

  /** Declined on its own — the case the warning was originally written for. */
  const alone = warningsFor('alone');
  assert.equal(alone.said.length, 1, 'a declined chunk on its own should warn');

  /** Declined alongside a real node — the case that used to be silent. */
  const mixed = warningsFor('mixed');
  assert.equal(mixed.children, 1, 'the appended element should be visible');
  assert.equal(
    mixed.said.length,
    1,
    'a declined chunk went unreported because the element had another child — the harder case, not the easier one'
  );

  /** Said once per process: a second declined container in the same process adds no second line. */
  assert.equal(warningsFor('twice').said.length, 1, 'the same key twice is ONE line — a server renders per request');

  /** And nothing legitimate triggers it — each row in its own process, so a silence means something. */
  for (const name of ['well-formed markup', 'markup plus an appended element', 'append() with plain text', 'append() with a string that looks like markup']) {
    const quiet = warningsFor(name);
    assert.equal(quiet.said.length, 0, `${name} should not warn — a string argument is text, not declined markup`);
  }
});

/**
 * **What foreign parsing DECLINES** (2026-11-18): each of these a real parser recovers from in a way this parser does
 * not reproduce — an HTML element written in foreign content breaks out of it, `</p>` and `</br>` too, `<font>` with a
 * presentational attribute, CDATA, a MathML element inside a MathML text integration point, an end tag that is not the
 * open element's. Declined means no tree at all for the interior, never a different one.
 */
const DECLINED = [
  '<svg><div>x</div></svg>',
  '<svg><g><p>x</p></g></svg>',
  '<svg><b>x</b></svg>',
  '<svg></p></svg>',
  '<svg></br></svg>',
  '<svg><font color="red">x</font></svg>',
  '<svg><![CDATA[x]]></svg>',
  '<math><mi><mglyph/></mi></math>',
  '<svg><g></rect></g></svg>',
  '<svg><g><circle></rect></g></svg>',
  '<svg><g></p></g></svg>',
  '<math><mi>x<img src="y"></mi></math>'.replace('<img src="y">', '') + '<svg><img/></svg>',
];
test('foreign content: every shape a real parser recovers from is declined, never parsed differently', () => {
  const parsedAtAll = [];
  for (const markup of DECLINED) {
    const parsed = parseFragment(markup, factories);
    if (parsed !== null && ours(parsed) !== null) parsedAtAll.push(markup);
  }
  assert.deepEqual(parsedAtAll, []);
});
test('CONTROL: foreign content the parser must parse, all the way down, against parse5', () => {
  const markup = '<svg><circle r="1"/><lineargradient gradientunits="x"/></svg>';
  const parsed = parseFragment(markup, factories);
  const tree = parsed && ours(parsed);
  assert.ok(tree !== null, 'parsed, interior included');
  assert.equal(tree[0].children[1].tag, 'linearGradient', 'the tag case-adjusted');
  assert.deepEqual(tree, theirs(parse5Fragment(markup).childNodes));
});

/**
 * **The same interiors, parsed in their CONTEXT** (2026-11-18): parse5 given the context element itself (an `<svg>`, a
 * `<math>`, a `<foreignObject>`), the way a lazily parsed interior is parsed here — not a whole document wrapped by hand,
 * which would compare two wrappers. Each chunk must agree in its space, and a breakout in it must decline.
 */
const CONTEXTS = [
  ['svg', parse5Html.NS.SVG, 'svg', ['<circle r="1"/><rect/>', '<lineargradient gradientunits="x"><stop/></lineargradient>', '<foreignObject><p>x</p></foreignObject>', '<style>.a{}</style><title>t</title>']],
  ['math', parse5Html.NS.MATHML, 'math', ['<mi>x</mi><mo>=</mo><mspace/>', '<annotation-xml encoding="text/html"><p>h</p></annotation-xml>']],
  ['foreignObject', parse5Html.NS.SVG, 'html', ['<p>x</p><b>y</b>', '<div><svg><circle/></svg></div>']],
];
test('foreign interiors in their context element agree with parse5 given the same context', () => {
  let compared = 0;
  for (const [name, namespace, space, chunks] of CONTEXTS)
    for (const chunk of chunks) {
      const context = defaultTreeAdapter.createElement(name, namespace, []);
      const parsed = parseFragment(chunk, factories, space);
      const tree = parsed && ours(parsed);
      assert.ok(tree !== null, `${name}: ${chunk} parsed`);
      assert.deepEqual(tree, theirs(parse5Fragment(context, chunk).childNodes), `${name}: ${chunk}`);
      compared++;
    }
  assert.equal(compared, 8);
  assert.equal(parseFragment('<div>x</div>', factories, 'svg'), null, 'a breakout in svg context declines');
});
