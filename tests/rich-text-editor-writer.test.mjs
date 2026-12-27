/**
 * **How the rich text editor writes its document**, in jsdom, from source: marks nested as the page had them, an element of the page's never doubled, a holder's
 * first words with no `<p>`, a name the platform's own `setAttribute` refuses, and the last lock on what may be written. The schema here is a plain one with a
 * place for what is the page's own, so the writer is read alone. That it is written in a document no window shows is the browser suite's too: a picture that
 * loads and an element that is made are the engine's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/components-utils') return next(new URL('../packages/components-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;
const { window: win } = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
const { DOMSerializer, Schema } = await import('prosemirror-model');
const { writerOf } = await import(new URL('../packages/components/rich-text-editor/src/live/writer.ts', import.meta.url).href);

const own = { own: { default: null } };
const holder = (tag, content) => ({ attrs: own, content, group: 'block', toDOM: () => [tag, 0] });
const drawn = (tag) => ({ attrs: own, excludes: '', toDOM: () => [tag, 0] });
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: holder('p', 'inline*'),
    quote: holder('blockquote', 'block+'),
    item: holder('li', 'paragraph block*'),
    figure: { keeps: { inner: ['img', 'figcaption'] }, attrs: { ...own, src: {} }, content: 'inline*', group: 'block', toDOM: (node) => ['figure', ['img', { src: node.attrs.src }], ['figcaption', 0]] },
    text: { group: 'inline' },
  },
  /** The span's rank is after the bold's: the two nestings cannot both be the schema's. */
  marks: {
    link: { attrs: { ...own, href: {}, rel: { default: null } }, toDOM: (mark) => ['a', { href: mark.attrs.href, rel: mark.attrs.rel }, 0] },
    strong: { ...drawn('strong'), keeps: { tags: ['b'] } },
    span: drawn('span'),
    alone: { attrs: own, spanning: false, toDOM: () => ['kbd', 0] },
  },
});
const { nodes } = schema;
const writer = writerOf(DOMSerializer.fromSchema(schema), win.document);
const mark = (name, bag = null, rest = {}) => schema.marks[name].create({ own: bag, ...rest });
const text = (words, ...marks) => schema.text(words, marks.reduce((set, each) => each.addToSet(set), []));
const p = (...children) => nodes.paragraph.create(null, children);
const with_ = (...attributes) => ({ attributes });
const count = (html, part) => html.split(part).length - 1;

test('the mark that goes on longest is the outer one, so an element of the page\'s is written once', () => {
  const bold = mark('strong', with_(['id', 's']));
  const span = mark('span', with_(['class', 'x'], ['id', 'x']));
  assert.equal(writer.html(p(text('some ', bold), text('in', bold, span), text(' more', bold))), '<p><strong id="s">some <span class="x" id="x">in</span> more</strong></p>');
  assert.equal(writer.html(p(text('some ', span), text('in', bold, span), text(' more', span))), '<p><span class="x" id="x">some <strong id="s">in</strong> more</span></p>');
  /** They begin together, and the one whose rank is the lower ends first. */
  assert.equal(writer.html(p(text('in', bold, span), text(' more', span))), '<p><span class="x" id="x"><strong id="s">in</strong> more</span></p>');
  /** CONTROL: the engine's serializer nests by the rank, and writes the span of that text three times. */
  const theirs = win.document.createElement('div');
  theirs.append(DOMSerializer.fromSchema(schema).serializeNode(p(text('some ', span), text('in', bold, span), text(' more', span)), { document: win.document }));
  assert.equal(count(theirs.innerHTML, '<span>'), 3);
});

test('two that end together keep the schema\'s order, two of one kind their own, and a crossing splits the shorter', () => {
  const bold = mark('strong');
  const [outer, inner] = [mark('span', with_(['class', 'outer'])), mark('span', with_(['class', 'inner']))];
  assert.equal(writer.html(p(text('a', mark('span'), bold))), '<p><strong><span>a</span></strong></p>');
  assert.equal(writer.html(p(text('a', outer, inner))), '<p><span class="outer"><span class="inner">a</span></span></p>');
  assert.equal(writer.html(p(text('a ', outer), text('b', outer, inner), text(' c', outer))), '<p><span class="outer">a <span class="inner">b</span> c</span></p>');
  assert.equal(writer.html(p(text('a', bold), text('b', bold, outer), text('c', outer))), '<p><strong>a<span class="outer">b</span></strong><span class="outer">c</span></p>');
  assert.equal(writer.html(p(text('a', mark('alone')), text('b', mark('alone'), bold))), '<p><kbd>a</kbd><strong><kbd>b</kbd></strong></p>', 'a mark that spans no two children');
});

test('a tag of the page\'s is the one written, with what is on it', () => {
  assert.equal(writer.html(p(text('a', mark('strong', { tag: 'b', attributes: [['class', 'x']] })), text(' b', mark('strong')))), '<p><b class="x">a</b><strong> b</strong></p>');
});

test('a holder\'s first words are written with no <p> where the page had none, unless another paragraph follows', () => {
  const bare = { bare: true, attributes: [] };
  const item = (bag, ...children) => writer.html(nodes.item.create({ own: bag }, children));
  assert.equal(item(bare, p(text('a'))), '<li>a</li>');
  assert.equal(item(bare, p()), '<li></li>');
  assert.equal(item(bare, p(text('a')), nodes.quote.create(null, p(text('b')))), '<li>a<blockquote><p>b</p></blockquote></li>');
  assert.equal(item(bare, p(text('a')), p(text('b'))), '<li><p>a</p><p>b</p></li>');
  assert.equal(item(bare, nodes.paragraph.create({ own: with_(['class', 'x']) }, text('a'))), '<li><p class="x">a</p></li>', 'a paragraph with something of its own keeps its tag');
  assert.equal(item(null, p(text('a'))), '<li><p>a</p></li>', 'CONTROL');
});

test('any name the parser reads is written as it was, and its value escaped', () => {
  const names = [['@click', 'go()'], [':class', '{ a: b }'], ['x-on:click.prevent', ''], ['_', 'on click'], ['v-if', 'a > b'], ['title', '"quoted" & <b>'], ['"odd"', '1']];
  assert.throws(() => win.document.createElement('p').setAttribute('@click', ''), 'CONTROL: the platform\'s own call refuses the first of them');
  const html = writer.html(nodes.paragraph.create({ own: with_(...names) }));
  const back = win.document.createElement('div');
  back.innerHTML = html;
  assert.deepEqual([...back.firstChild.attributes].map(({ name, value }) => [name, value]), names);
  /** A copy each: one element's value is not the next one's. */
  const two = (value) => nodes.paragraph.create({ own: with_(['@click', value]) });
  assert.equal(writer.html(nodes.quote.create(null, [two('a'), two('b')])), '<blockquote><p @click="a"></p><p @click="b"></p></blockquote>');
});

test('what the drawing writes stays, with the page\'s other words beside it, and an element inside has its own', () => {
  const link = mark('link', with_(['rel', 'me nofollow'], ['href', '/other'], ['title', 't']), { href: '/x', rel: 'nofollow' });
  assert.equal(writer.html(p(text('a', link))), '<p><a href="/x" rel="nofollow me" title="t">a</a></p>');
  const figure = nodes.figure.create({ src: '/x.png', own: { attributes: [['class', 'f']], inner: { img: [['width', '3'], ['src', '/other.png']], figcaption: [['id', 'c']] } } }, text('words'));
  assert.equal(writer.html(figure), '<figure class="f"><img src="/x.png" width="3"><figcaption id="c">words</figcaption></figure>');
});

test('the last lock: an attribute that runs is left out and named, whatever made the document', () => {
  const heard = [];
  const was = console.warn;
  console.warn = (line) => heard.push(String(line));
  try {
    const bag = { attributes: [['onclick', 'x()'], ['a b onclick', ''], ['class', 'x'], ['data-href', 'javascript:x()']], inner: { img: [['onerror', 'x()'], ['alt', 'a']] } };
    assert.equal(writer.html(nodes.figure.create({ src: '/x.png', own: bag })), '<figure class="x"><img src="/x.png" alt="a"><figcaption></figcaption></figure>');
    assert.deepEqual(['onclick', 'a b onclick', 'data-href', 'onerror'].filter((name) => !heard.some((line) => line.includes(` ${name} on <`))), []);
  } finally {
    console.warn = was;
  }
});

test('a tag is one of the node\'s or the mark\'s own, and an element inside one its drawing has: any other is not written, and none is asked for', () => {
  for (const tag of ['script', 'iframe', 'svg', 'a b', 'i']) assert.equal(writer.html(p(text('a', mark('strong', { tag, attributes: [['class', 'x']] })))), '<p><strong class="x">a</strong></p>', tag);
  assert.equal(writer.html(nodes.paragraph.create({ own: { tag: 'script', attributes: [] } }, text('a'))), '<p>a</p>');
  assert.equal(writer.html(p(text('a', mark('strong', { tag: 'b', attributes: [] })))), '<p><b>a</b></p>', 'CONTROL');
  /** `[` is no selector: asked for, it throws. */
  const figure = nodes.figure.create({ src: '/x.png', own: { attributes: [], inner: { '[': [['id', 'a']], '*': [['id', 'b']], img: [['id', 'c']] } } });
  assert.equal(writer.html(figure), '<figure><img src="/x.png" id="c"><figcaption></figcaption></figure>');
});

test('it is written in a document with no window', () => {
  assert.equal(writer.tree(p(text('a')).content).ownerDocument.defaultView, null);
  assert.equal(win.document.createElement('p').ownerDocument.defaultView === null, false, 'CONTROL');
});
