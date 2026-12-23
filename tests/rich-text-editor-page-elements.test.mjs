/**
 * **Elements of the page's that no command makes**, in the live rich text module in jsdom, from source: a `span` and its like around words, a `div` and its like around
 * blocks. They come back where they were, one in another too; a paste makes none; where the schema has no place for one the textarea is kept, as it was before; and
 * a command on a block inside a `div` leaves the `div` whole. Then seeded texts of everything the page may write, read and written back.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/components-utils') return next(new URL('../packages/components-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'DOMParser', 'getSelection'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { NodeSelection, TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive, isKept } = await import(new URL('live/live.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const make = (html, given = {}) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT, ...given });
  field.after(live.view.dom);
  const view = live.prose;
  const caret = (text) => {
    let found = -1;
    view.state.doc.descendants((node, pos) => {
      if (found === -1 && node.isText && node.text.includes(text)) found = pos + node.text.indexOf(text) + text.length;
    });
    assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, found)));
  };
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { field, live, view, caret, done };
};
/** The value after a letter in a last paragraph, without that paragraph: every block is written. */
const written = (html, given) => {
  const { view, field, done } = make(`${html}\n<p>end</p>`, given);
  view.dispatch(view.state.tr.insertText('!', view.state.doc.content.size - 1));
  const { value } = field;
  assert.ok(value.endsWith('\n<p>end!</p>'), `CONTROL: the letter is in ${value}`);
  done();
  return value.slice(0, -'\n<p>end!</p>'.length);
};
const keptOf = (html, given) => {
  try {
    make(html, given).done();
    return null;
  } catch (error) {
    if (!isKept(error)) throw error;
    return error.kept;
  }
};
const INLINE = ['span', 'small', 'sub', 'sup', 'u', 'mark', 'abbr', 'cite', 'kbd', 'q', 'time', 'var', 'samp', 'dfn', 'ins', 'a'];
const HOLDERS = ['div', 'section', 'article', 'aside', 'header', 'footer', 'main', 'nav', 'address'];

test('each element comes back with what is on it, and is drawn as itself', () => {
  for (const tag of INLINE) assert.equal(written(`<p>a <${tag} class="x" id="i" title="t">b</${tag}> c</p>`), `<p>a <${tag} class="x" id="i" title="t">b</${tag}> c</p>`);
  for (const tag of HOLDERS)
    for (const inside of ['<h2>a</h2><p>b</p>', 'words <b>and</b> more', '', 'words<ul><li>a</li></ul>', '<div><p>a</p></div>']) assert.equal(written(`<${tag} class="x" id="i">${inside}</${tag}>`), `<${tag} class="x" id="i">${inside}</${tag}>`);
  const { view, done } = make('<section class="x" id="i"><p>a <mark class="y" id="j">b</mark></p></section>');
  assert.equal(view.dom.innerHTML, '<section class="x"><p>a <mark class="y">b</mark></p></section>');
  done();
});

test('one in another stays two, whichever is the outer one', () => {
  for (const text of [
    '<p><span class="a">a <span class="b">b</span> c</span></p>',
    '<p><span class="a">a <strong id="s">b</strong> c</span></p>',
    '<p><strong id="s">a <span class="a">b</span> c</strong></p>',
    '<p><span id="a">a <sup id="b">b <a id="c">c</a></sup></span> <a href="/x" id="d">d <u id="e">e</u></a></p>',
    '<ul><li><div>a</div></li><li>b<section><p>c</p></section></li></ul>',
    '<blockquote><div class="x">a</div></blockquote>',
    '<ul><li><h3 id="h">a</h3></li><li><ul><li>b</li></ul></li><li><pre><code>c</code></pre></li></ul>',
  ])
    assert.equal(written(text), text);
});

test('where the schema has no place for one, the textarea is kept and names it', () => {
  for (const [text, lost] of [
    ['<p><code>a <span class="x">b</span></code></p>', ['<span>']],
    ['<pre><code><span class="k">let</span> a</code></pre>', ['<span>']],
    ['<figure><div class="x"></div><img src="/x.png" alt=""></figure>', ['<div>']],
    ['<p>a<span class="icon"></span></p>', ['<span>']],
    ['<p><a id="top"></a>a</p>', ['<a>']],
  ])
    assert.deepEqual(keptOf(text), lost, text);
  /** CONTROL: a link is no anchor, and one a plugin calls harmless may go. */
  assert.equal(keptOf('<p><a href="/x">a</a></p>'), null);
  assert.equal(keptOf('<p>a<span></span></p>', { plugins: [{ name: 'word', harmless: ['span'] }] }), null);
});

test('a plugin that reads one of these has it first, whatever it draws', () => {
  const glow = { name: 'glow', marks: { glow: { parseDOM: [{ tag: 'mark' }], toDOM: () => ['strong', { class: 'glow' }, 0] } } };
  assert.equal(written('<p>a <mark id="i">b</mark></p>', { plugins: [glow] }), '<p>a <strong class="glow" id="i">b</strong></p>');
  assert.equal(written('<p>a <mark id="i">b</mark></p>'), '<p>a <mark id="i">b</mark></p>', 'CONTROL');
  const quiet = { name: 'quiet', nodes: { quiet: { group: 'block', content: 'inline*', toDOM: () => ['p', 0], parseDOM: [{ tag: 'nav', ignore: true }] } } };
  assert.equal(written('<p>a</p><nav></nav>', { plugins: [quiet] }), '<p>a</p>', 'and one that says it may go');
});

test('nobody makes one: a paste\'s go and its words stay, and words copied out of a div do not bring it', () => {
  const paste = (html, at = 4) => {
    const { view, field, done } = make('<p>one</p>');
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)));
    view.pasteHTML(html, new win.Event('paste'));
    const { value } = field;
    done();
    return value;
  };
  assert.equal(paste('<div class="x"><section><p> two <span style="color:red">three</span></p></section><div>four</div></div>'), '<p>onetwo three</p>\n<p>four</p>');
  const from = (name) => paste(`<p data-pm-slice="1 1 [&quot;${name}&quot;,null]">two</p>`, 1);
  assert.equal(from('box'), '<p>twoone</p>');
  assert.equal(from('quote'), '<blockquote><p>twoone</p></blockquote>', 'CONTROL: what is named there is made, and a quote comes along');
  const { live, done } = make('<p>a</p>');
  assert.deepEqual([live.has('box'), live.has('element'), live.has('div')], [false, false, false]);
  done();
});

test('a command on a block in a div leaves the div whole, in a list or a quote too', () => {
  const run = (html, name, value) => {
    const { live, field, caret, done } = make(html);
    caret('x');
    const on = live.isOn('turn', 'paragraph');
    assert.equal(live.format(name, value), true, `${name} in ${html}`);
    done();
    return [on, field.value];
  };
  for (const [open, close] of [['<div class="d">', '</div>'], ['<ul><li><div class="d">', '</div></li></ul>'], ['<blockquote><div class="d">', '</div></blockquote>']]) {
    const inside = (html) => `${open}${html}${close}`;
    assert.deepEqual(run(inside('<p>x</p>'), 'turn', 'heading-2'), [true, inside('<h2>x</h2>')]);
    assert.deepEqual(run(inside('<p>x</p>'), 'bullets'), [true, inside('<ul><li><p>x</p></li></ul>')]);
    assert.deepEqual(run(inside('<p>x</p>'), 'quote'), [true, inside('<blockquote><p>x</p></blockquote>')]);
    assert.deepEqual(run(inside('<ul><li><p>x</p></li></ul>'), 'turn', 'paragraph'), [false, inside('<p>x</p>')]);
    assert.deepEqual(run(inside('<ul><li><p>x</p></li></ul>'), 'numbers'), [false, inside('<ol><li><p>x</p></li></ol>')]);
  }
});

test('a div moves whole, and its blocks among themselves', () => {
  const { live, field, view, caret, done } = make('<p>a</p>\n<div id="d"><p>b</p><p>c</p></div>');
  caret('b');
  assert.equal(live.format('move-up'), true);
  assert.equal(field.value, '<div id="d"><p>b</p><p>c</p></div>\n<p>a</p>');
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 1)));
  assert.equal(live.format('move-down'), true);
  assert.equal(field.value, '<div id="d"><p>c</p><p>b</p></div>\n<p>a</p>');
  done();
});

/** A text of everything the page may write, from a seed. No two neighbors are alike and none covers another: those the editor joins, or nests its own way. */
const textOf = (seed) => {
  let state = seed;
  const next = (below) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((state / 0x80000000) * below);
  };
  const pick = (from) => from[next(from.length)];
  let id = 0;
  const words = () => `w${id++}`;
  const attributes = () => {
    const pool = ['class="a b"', 'style="color:red;position:absolute"', 'title="&quot;a&quot; &amp; <b>"', '@click="go()"', ':class="{ a }"', 'data-vd-motion="fade"', 'hidden=""', 'dir="rtl"', 'data-x="a>b"', 'aria-label="é"', 'v-if="x"'];
    return ` id="i${id++}"${pool.filter(() => next(5) === 0).map((each) => ` ${each}`).join('')}`;
  };
  const element = (tag, inside, first = '') => `<${tag}${first}${attributes()}>${inside}</${tag}>`;
  /** `within`: the kinds around it, which cannot be in themselves. */
  const inline = (depth, within = []) => {
    let out = words();
    for (let count = next(4); count > 0; count--) {
      const kinds = [['element', [...INLINE.filter((tag) => tag !== 'a')]], ['strong', ['strong', 'b']], ['em', ['em', 'i']], ['strike', ['s', 'del']], ['link', ['a']], ['break', ['br']], ['code', ['code']]];
      const [kind, tags] = pick(kinds);
      if (within.includes(kind) && kind !== 'element') continue;
      const tag = pick(tags);
      if (kind === 'break') {
        /** White space after a line break is nothing, to a browser too. */
        out += ` ${words()}<br${attributes()}>${words()}`;
        continue;
      }
      if (kind === 'code') out += within.length === 0 ? ` ${element('code', words())}` : '';
      else out += ` ${element(tag, depth === 0 ? words() : inline(depth - 1, [...within, kind]), kind === 'link' ? ' href="/x"' : '')}`;
      out += ` ${words()}`;
    }
    return out;
  };
  const holding = (depth) => (next(2) === 0 ? inline(1) + (depth > 0 && next(2) === 0 ? element('ul', element('li', inline(0))) : '') : Array.from({ length: 1 + next(3) }, () => element('p', inline(1))).join('') + (depth > 0 ? block(depth - 1) : ''));
  const block = (depth) => {
    const kind = next(depth > 0 ? 9 : 6);
    if (kind < 2) return element('p', inline(2));
    if (kind === 2) return element(`h${1 + next(6)}`, inline(1));
    if (kind === 3) return element('pre', element('code', `${words()}\n  ${words()} &lt;b&gt;`));
    if (kind === 4) return `<hr${attributes()}>`;
    if (kind === 5) return element('figure', `<img src="/x.png" alt="a"${attributes()}>${element('figcaption', inline(0))}`);
    if (kind === 6) return element(pick(['ul', 'ol']), Array.from({ length: 1 + next(3) }, () => element('li', holding(depth - 1))).join(''));
    if (kind === 7) return element('blockquote', holding(depth - 1));
    return element(pick(HOLDERS), holding(depth - 1));
  };
  let out = pick(['', '\n', '<!-- first -->']);
  for (let count = 1 + next(6), at = 0; at < count; at++) out += (at === 0 ? '' : pick(['\n', '\n\n', '\n<!--more-->\n', '<!-- a -->'])) + block(2);
  return out;
};

test('seeded texts are written back as they were, and read again as the same document', () => {
  let texts = 0;
  let bags = 0;
  let boxes = 0;
  for (const seed of extendSeeds([11, 202, 3003, 40004]))
    for (let turn = 1; turn <= 20; turn++) {
      const text = textOf(seed * 1000 + turn);
      const back = written(text);
      assert.equal(back, text, `seed ${seed}, text ${turn}`);
      const [one, two] = [make(text), make(back)];
      assert.deepEqual(two.view.state.doc.toJSON(), one.view.state.doc.toJSON(), `seed ${seed}, text ${turn}: read again`);
      const json = JSON.stringify(one.view.state.doc);
      bags += json.match(/"own":\{/g)?.length ?? 0;
      boxes += json.match(/"type":"box"/g)?.length ?? 0;
      one.done();
      two.done();
      texts++;
    }
  assert.ok(texts >= 80 && bags > 500 && boxes > 15, `the texts hold too little: ${texts}, ${bags}, ${boxes}`);
  /** CONTROL: one refused name in such a text is found. */
  const text = textOf(11001);
  assert.deepEqual(keptOf(text.replace(' id="i', ' onclick="x()" id="i')), ['onclick']);
});
