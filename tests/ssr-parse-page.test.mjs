/**
 * **`parsePage`, against jsdom, page by page** (2026-12-17). The server DOM is audited by differential test, never by
 * reading (CLAUDE.md): each page in the corpus is parsed by `parsePage` and by jsdom, and the head's and the body's
 * trees are compared node by node — name, namespace, attributes in order, text, comment data. An interior kept whole
 * by this parser (`<template>`, `<svg>`, `<math>`) is compared by its markup. Then the promises the README makes: the
 * page comes back byte for byte (LF line breaks), every refusal throws its code and names the fallback, an edit lands
 * where it was made, and motion's server pass takes the parsed page.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { wire } from '@verajs/core';
import { parsePage } from '@verajs/ssr';
import { namedReferences } from '@verajs/ssr/named-references';
import { load } from './dist.mjs';

const { renderMotion } = await load('motion/ssr');
const { renderHostMotion } = await load('motion/host-ssr');
const { motionHost } = await load('motion/host');
const { intersection } = await load('motion/intersection');

/** The HTML Standard's whole table of names, as a page's own server would wire it: jsdom decodes every one of them. */
wire([namedReferences]);

const KEPT_WHOLE = new Set(['template', 'svg', 'math']);
/** A node as data: what a parser decided, in a form two DOMs can be compared in. */
const shape = (node) => {
  if (node.nodeType === 3) return ['#text', node.data];
  if (node.nodeType === 8) return ['#comment', node.data];
  const attributes = node.getAttributeNames().map((name) => [name, node.getAttribute(name)]);
  if (KEPT_WHOLE.has(node.localName)) return [node.localName, attributes, node.outerHTML];
  return [node.localName, node.namespaceURI, attributes, [...node.childNodes].map(shape)];
};
const trees = (doc) => ({ head: [...doc.head.childNodes].map(shape), body: [...doc.body.childNodes].map(shape) });
/**
 * jsdom's parse, read as an engine with scripting ON parses a served page: a `<noscript>`'s content is then one text
 * (HTML Standard, the "in head" and "in body" insertion modes). jsdom turns that flag on only with
 * `runScripts: 'dangerously'`, which would run the corpus's scripts, so its noscript elements are put back to their text.
 * **One documented difference is taken out:** the spec's after-body mode appends whitespace that follows `</body>` to
 * the body, where `parsePage` keeps it outside (and `toString` writes it back where it was); only that whitespace, by
 * its exact length once its line breaks are LF, is trimmed from jsdom's last body text.
 */
const realTrees = (html) => {
  const doc = new JSDOM(html).window.document;
  for (const element of doc.querySelectorAll('noscript')) element.textContent = element.innerHTML;
  const close = html.search(/<\/body[\t\n\f\r ]*>/i);
  const trailing = close < 0 ? '' : html.slice(close).replace(/<[^>]*>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\r\n?/g, '\n');
  const last = doc.body.lastChild;
  if (trailing && last?.nodeType === 3 && last.data.endsWith(trailing)) {
    last.data = last.data.slice(0, -trailing.length);
    if (last.data === '') last.remove();
  }
  return trees(doc);
};

const page = (head, body, { doctype = '<!doctype html>', html = '<html lang="en">' } = {}) =>
  `${doctype}${html}<head>${head}</head><body>${body}</body></html>`;

/** The corpus: what a page template holds in practice, each row a part of the grammar the split or the parse meets. */
const CORPUS = {
  'minimal': page('', ''),
  'title with entities and a <': page('<title>A &amp; B &lt; C</title>', '<p>x</p>'),
  'meta, link, base': page('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/a.css"><base href="/">', '<main>m</main>'),
  'a script whose string holds </head> and <body>': page('<script>const s = "</head><body>"; if (a < b) go();</script>', '<p>after</p>'),
  'a style with a > and a string': page('<style>a > b { content: "</p>"; }</style>', '<p>s</p>'),
  'a script in the body': page('', '<p>a</p><script>document.title = "<b>";</script><p>b</p>'),
  'comments everywhere': page('<!-- head note --><title>t</title>', '<!-- body note --><p>x</p><!---->'),
  'a comment before <head>': '<!doctype html><!-- built --><html><!-- x --><head></head><body><p>x</p></body></html>',
  'html and body attributes': '<!doctype html><html lang="fr" class="no-js"><head></head><body class="home" data-page="1"><p>x</p></body></html>',
  'no doctype': '<html><head><title>t</title></head><body><p>x</p></body></html>',
  'an old doctype': page('<title>t</title>', '<p>x</p>', { doctype: '<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.01//EN" "http://www.w3.org/TR/html4/strict.dtd">' }),
  'uppercase tags': '<!DOCTYPE HTML><HTML><HEAD><TITLE>t</TITLE></HEAD><BODY><P>x</P></BODY></HTML>',
  'whitespace between the parts': '<!doctype html>\n<html>\n  <head>\n    <title>t</title>\n  </head>\n  <body>\n    <p>x</p>\n  </body>\n</html>\n',
  'noscript in the head': page('<noscript><link rel="stylesheet" href="/nojs.css"></noscript>', '<p>x</p>'),
  'noscript in the body': page('', '<noscript><p>enable JS</p></noscript><p>x</p>'),
  'a template': page('', '<template id="row"><tr><td>c</td></tr></template><p>x</p>'),
  'an svg icon': page('', '<button><svg viewBox="0 0 10 10"><path d="M0 0L10 10"></path></svg>Go</button>'),
  'math': page('', '<p><math><mi>x</mi><mo>=</mo><mn>1</mn></math></p>'),
  'void elements': page('', '<p>a<br>b<img src="/i.png" alt="i"><input value="v"></p><hr>'),
  'entities in text and attributes': page('', '<p title="a &quot;b&quot; &amp; c">&copy; 2026 &mdash; &#x27;q&#x27;</p>'),
  'whitespace-only texts': page('\n  ', '\n  <div>\n    <span>x</span>\n  </div>\n'),
  'a custom element and data attributes': page('', '<app-shell data-vd-motion="{ keyframes: { opacity: \'0% 0, 100% 1\' } }"><p slot="a">x</p></app-shell>'),
  'a table': page('', '<table><thead><tr><th>h</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>'),
  'a textarea and a title in the body': page('', '<textarea>a </body> b</textarea><p>x</p>'),
  'a large article': page('<title>Article</title>', `<article>${Array.from({ length: 200 }, (_, i) => `<p id="p${i}">Paragraph ${i} with <a href="/l${i}">a link</a> &amp; <em>emphasis</em>.</p>`).join('\n')}</article>`),
};

test('the corpus is the size it says (a page dropped from it is a change made here)', () => {
  assert.equal(Object.keys(CORPUS).length, 25);
});

for (const [name, html] of Object.entries(CORPUS)) {
  test(`${name}: the head and the body parse as jsdom parses them, and the page comes back as written`, () => {
    const parsed = parsePage(html);
    assert.deepEqual(trees(parsed), realTrees(html));
    assert.equal(String(parsed), html);
  });
}

test('PLANTED: a tree that differs by one attribute reads as different', () => {
  const parsed = parsePage(CORPUS['html and body attributes']);
  const real = realTrees(CORPUS['html and body attributes']);
  real.body[0][2].push(['data-planted', '']);
  assert.throws(() => assert.deepEqual(trees(parsed), real), /data-planted/);
});

test('a CRLF page comes back with LF line breaks, and parses as jsdom parses it', () => {
  const html = '<!doctype html>\r\n<html>\r\n<head>\r\n<script>a();\r\nb();</script>\r\n</head>\r\n<body>\r\n<p>x\ry</p>\r\n</body>\r\n</html>\r\n';
  const parsed = parsePage(html);
  assert.equal(String(parsed), html.replace(/\r\n?/g, '\n'));
  assert.deepEqual(trees(parsed), realTrees(html));
});

/** Each refusal: the page, and the words its reason must carry. */
const REFUSED = {
  'no <head>': ['<!doctype html><html><body><p>x</p></body></html>', /explicit <head>/],
  'no <body>': ['<!doctype html><html><head></head><p>x</p></html>', /explicit <head>/],
  'no </head>': ['<!doctype html><html><head><title>t</title><body><p>x</p></body></html>', /explicit <head>/],
  'a second <body>': [page('', '<p>x</p></body><body><p>y</p>'), /more than one <body>/],
  'text between </head> and <body>': ['<!doctype html><html><head></head>stray<body></body></html>', /between <\/head> and <body>/],
  'an element before <head>': ['<!doctype html><html><p>x</p><head></head><body></body></html>', /before <head>/],
  'content after </body>': [page('', '<p>x</p>').replace('</html>', '<p>late</p></html>'), /follows <\/body>/],
  'a script never closed': ['<!doctype html><html><head><script>a()</head><body></body></html>', /<script> is never closed/],
  'a stray end tag in the body': [page('', '<p>x</p></div>'), /more than this parser will guess at/],
  'not a string': [null, /not a string/],
};

for (const [name, [html, why]] of Object.entries(REFUSED)) {
  test(`refused: ${name}, with its code and the way out`, () => {
    assert.throws(() => parsePage(html), (error) => {
      assert.match(error.message, /\(ssr-page-declined\)/);
      assert.match(error.message, why);
      assert.match(error.message, /jsdom/);
      return true;
    });
  });
}

test('CONTROL: the same pages, repaired, parse', () => {
  assert.doesNotThrow(() => parsePage('<!doctype html><html><head></head><body><p>x</p></body></html>'));
  assert.doesNotThrow(() => parsePage(page('', '<p>x</p>')));
});

test('an edit lands where it was made, and nothing else moves', () => {
  const html = page('<title>t</title>', '<main><p>x</p></main>');
  const parsed = parsePage(html);
  const meta = parsed.createElement('meta');
  meta.setAttribute('name', 'x');
  parsed.head.appendChild(meta);
  parsed.querySelector('p').setAttribute('class', 'lead');
  assert.equal(String(parsed), page('<title>t</title><meta name="x">', '<main><p class="lead">x</p></main>'));
  assert.equal(parsed.querySelectorAll('title, p').length, 2, 'queries walk the head, then the body');
  assert.equal(parsed.querySelectorAll('title, p').item(1)?.localName, 'p', "a page's query answers with a collection, item() included");
  assert.equal(parsed.nodeType, 9);
});

test("a <noscript>'s content is text, as in a browser with scripting on: no query finds an element in it", () => {
  const html = page('', '<noscript><p>enable JS</p></noscript><p>x</p>');
  const parsed = parsePage(html);
  assert.equal(parsed.querySelector('noscript').textContent, '<p>enable JS</p>');
  assert.equal(parsed.querySelectorAll('p').length, 1, 'CONTROL: the paragraph beside it is found, and it alone');
  parsed.querySelector('p').setAttribute('id', 'x');
  assert.equal(String(parsed), html.replace('<p>x', '<p id="x">x'), 'an edit beside it leaves it as written');
});

test('an edit rewrites what it touched: the texts beside it, and the interior nobody edited, keep their own bytes', () => {
  const html = page('<title>&copy; A</title>', '<p>&mdash; x</p>');
  const parsed = parsePage(html);
  assert.equal(String(parsed), html, 'CONTROL: unedited, the entities come back as written');
  parsed.querySelector('p').setAttribute('id', 'x');
  assert.equal(String(parsed), page('<title>&copy; A</title>', '<p id="x">&mdash; x</p>'));
  assert.equal(parsed.querySelector('p').textContent, '\u2014 x', 'the text itself reads decoded');
  parsed.querySelector('p').textContent = '\u2014 y';
  assert.equal(String(parsed), page('<title>&copy; A</title>', '<p id="x">\u2014 y</p>'), 'a text that is written is serialized');
});

test("a registered component's tag in the page constructs nothing; createElement does (CONTROL)", () => {
  /** A page is markup to edit, not a render: its custom elements stay inert, as innerHTML's parse leaves them. */
  let made = 0;
  customElements.define('page-spy-el', class extends HTMLElement {
    constructor() {
      super();
      made++;
    }
  });
  const parsed = parsePage(page('', '<page-spy-el><p>x</p></page-spy-el>'));
  assert.equal(made, 0, 'the parse ran the constructor');
  assert.equal(parsed.querySelectorAll('page-spy-el').length, 1, 'the element is in the tree');
  parsed.createElement('page-spy-el');
  assert.equal(made, 1, 'CONTROL: createElement constructs it, so the spy can see a construction');
});

test('two parses share nothing, and the global document is untouched', () => {
  /** The server's own `document.head` holds no nodes: it takes appended styles into the render. So its calls are counted. */
  const { head } = globalThis.document;
  const real = head.appendChild;
  let taken = 0;
  head.appendChild = (node) => (taken++, node);
  try {
    const a = parsePage(page('<title>a</title>', '<p>a</p>'));
    const b = parsePage(page('<title>b</title>', '<p>b</p>'));
    a.head.appendChild(a.createElement('style'));
    assert.equal(String(a), page('<title>a</title><style></style>', '<p>a</p>'), 'CONTROL: the edit is in its own page');
    assert.equal(String(b), page('<title>b</title>', '<p>b</p>'));
    assert.equal(taken, 0);
    globalThis.document.head.appendChild(a.createElement('style'));
    assert.equal(taken, 1, 'CONTROL: a style given to the global head is counted');
  } finally {
    head.appendChild = real;
  }
});

test("motion's server pass takes the parsed page: the element is marked and the sheet lands in its head", () => {
  const parsed = parsePage(CORPUS['a custom element and data attributes']);
  const report = renderMotion(parsed);
  assert.equal(report.rendered, 1, 'CONTROL: one element rendered, so a pass that did nothing cannot read as one');
  assert.equal(report.problems.length, 0);
  const out = String(parsed);
  assert.match(out, /^<!doctype html><html lang="en"><head><style data-vm-sheet="motion">/);
  assert.match(out, /<app-shell data-vd-motion="[^"]*" data-vm-motion="[^"]+">/);
});

/**
 * **The page's own `wire`, and the string served again.** The page object has no `<html>` to carry the root's served mark, so
 * each element's own is read: the same call over its own output changes nothing, and another server call over it leaves the
 * elements as they are and names it once.
 */
test("the lean host's server pass takes the parsed page, converges on its own output, and is not served over", () => {
  const FADE = `<p data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</p>`;
  const wire = [motionHost({ play: 0.6 }), intersection];
  const first = parsePage(page('<title>t</title>', FADE + FADE));
  const report = renderHostMotion(first, { wire });
  assert.equal(report.rendered, 2, `CONTROL: both elements are served, ${JSON.stringify(report.problems)}`);
  const once = String(first);
  assert.match(once, /<style data-vm-sheet="host">[^<]*opacity/);
  /** In the tags only: the sheet's selectors write the same words. */
  assert.equal(once.match(/<p [^>]*data-vm-motion="vm[0-9a-z]{14}"/g)?.length, 2);

  const again = parsePage(once);
  assert.equal(renderHostMotion(again, { wire }).rendered, 2);
  assert.equal(String(again), once, 'a second run converges');

  const other = parsePage(once);
  /** Without its report, which the refused call would add to the page as a script. */
  const over = renderMotion(other, { diagnostics: false });
  assert.deepEqual([over.rendered, over.problems.map(({ code }) => code)], [0, ['motion-ssr-served-twice']]);
  assert.equal(String(other), once, 'what the first call served is left as it is');
});

/**
 * **A full document parsed from that string is known as served**: it has no mark on `<html>`, so the pass goes by the sheet
 * in its head. Both orders of the two calls; CONTROL: the same page never served is served.
 */
test('a pass over the served string as a full document leaves it as it is, and names the first call', () => {
  const FADE = `<p data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</p>`;
  const wire = [motionHost({ play: 0.6 }), intersection];
  const plain = page('<title>t</title>', FADE);
  const full = (html) => new JSDOM(html).window.document;
  const read = ({ rendered, problems }) => [rendered, problems.map(({ code }) => code)];
  assert.deepEqual([read(renderMotion(full(plain))), read(renderHostMotion(full(plain), { wire }))], [[1, []], [1, []]], 'CONTROL');

  const byHost = parsePage(plain);
  renderHostMotion(byHost, { wire });
  assert.deepEqual(read(renderMotion(full(String(byHost)))), [0, ['motion-ssr-served-twice']]);
  const byKinetics = parsePage(plain);
  renderMotion(byKinetics);
  assert.deepEqual(read(renderHostMotion(full(String(byKinetics)), { wire })), [0, ['motion-ssr-served-twice']]);
});

/**
 * **Many comments and a stray character are declined at once**, at each of the three places. The planted pattern is the one
 * this had: it tries every way to end each comment, so 24 of them already cost it more than 5,000 cost the page.
 */
test('5,000 comments with something stray after them are declined promptly, wherever they are', () => {
  const many = '<!--a-->'.repeat(5000);
  const at = (before, between, after) => `<!doctype html>${before}<html><head></head>${between}<body><p>a</p></body>${after}</html>`;
  assert.equal(String(parsePage(at(many, many, many))), at(many, many, many), 'CONTROL: the comments alone are fine');
  const time = (run) => {
    const start = performance.now();
    run();
    return performance.now() - start;
  };
  let slowest = 0;
  for (const html of [at(`${many}x`, '', ''), at('', `${many}x`, ''), at('', '', `${many}x`)]) {
    slowest = Math.max(slowest, time(() => assert.throws(() => parsePage(html), /ssr-page-declined/)));
  }
  assert.ok(slowest < 1000, `each is declined within a second (${slowest.toFixed(1)} ms)`);
  const PLANT = /^(?:\s|<!--(?:>|->|[\s\S]*?--!?>))*$/;
  /** Once unmeasured first: an engine reads a new pattern slowly before it compiles it, which flattered the longer one. */
  PLANT.test(`${'<!--a-->'.repeat(16)}x`);
  /** The quickest of five: the shorter one takes a sixth of a millisecond, and one pause of a busy machine's outlasts it a hundred times. */
  const grown = [14, 22].map((n) => Math.min(...Array.from({ length: 5 }, () => time(() => PLANT.test(`${'<!--a-->'.repeat(n)}x`)))));
  assert.ok(grown[1] > grown[0] * 8, `PLANT: eight more comments cost the pattern far more (${grown.map((ms) => ms.toFixed(2))} ms)`);
});
