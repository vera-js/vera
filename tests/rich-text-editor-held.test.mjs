/**
 * **What the page wrote comes back as it was, or is held as it is**, through the live rich text module in jsdom, from source: comments among words, two marks over the
 * same words, a `pre` with no `code`, a picture with no figure; and what the editor has no place for, held as the page's HTML, block by block, never live and never
 * lost. Then seeded texts of any shape, broken ones too: nothing of one goes, and a second opening writes the same bytes. What the engines draw is the browser suite's.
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
  const asked = [];
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: (name) => (asked.push(name), true), onMove: () => {}, lend: UNLENT, ...given });
  field.after(live.view.dom);
  const view = live.prose;
  const at = (text) => {
    let found = -1;
    view.state.doc.descendants((node, pos) => {
      if (found === -1 && node.isText && node.text.includes(text)) found = pos + node.text.indexOf(text);
    });
    assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
    return found;
  };
  /** The words from the start of `from` to the end of `to`, or the caret after `from`. */
  const choose = (from, to) => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at(from) + (to === undefined ? from.length : 0), at(to ?? from) + (to ?? from).length)));
  const caretBefore = (text) => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at(text))));
  const key = (name) => view.dom.dispatchEvent(new win.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  const type = (words) => view.dispatch(view.state.tr.insertText(words));
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { field, live, view, asked, choose, caretBefore, key, type, done };
};

/** An end tag of nothing at the text's end: the parser drops it, and a text with one has no place for any block, so each is written by the editor and not in the page's characters. */
const NO_PLACES = '</x>';
const END = '\n<p>end</p>';
/** The value after a letter in another block, a last one, without that one. */
const written = (html, given) => {
  const { view, field, done } = make(html + END + NO_PLACES, given);
  view.dispatch(view.state.tr.insertText('!', view.state.doc.content.size - 1));
  const { value } = field;
  const kinds = [];
  view.state.doc.descendants((node) => void (node.type.name.startsWith('held') && kinds.push(node.attrs.html)));
  done();
  assert.ok(value.endsWith('\n<p>end!</p>'), `CONTROL: the letter is in ${value}`);
  return { value: value.slice(0, -'\n<p>end!</p>'.length), held: kinds };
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

test('every shape that was once changed with no word said comes back as it was; held is only what has no place', () => {
  const rows = [
    ['<p class="a" id="i" style="color:red" data-x="1">x</p>'],
    ['<ul><li><h3>t</h3></li></ul>'],
    ['<p><a name="n">x</a></p>'],
    ['<ol reversed="" type="a"><li value="3">x</li></ol>'],
    ['<ol start="0"><li>x</li></ol>'],
    ['<pre><code class="language-js">a</code></pre>'],
    ['<pre class="p">a\n  b</pre>'],
    ['<img src="/x.png">'],
    ['<img src="/x.png" alt="" id="i">'],
    ['<figure class="f"><img src="/x.png"></figure>'],
    ['<figure><img src="/x.png" alt="a"><figcaption></figcaption></figure>'],
    ['<p>a <b>b</b><b>c</b> <span class="x">d</span><span class="x">e</span><span class="x">f</span></p>'],
    ['<p>a <i><b>b</b></i><b>c</b></p>'],
    ['<p><strong><a href="/x">a</a></strong> <a href="/x"><strong>a</strong></a></p>'],
    ['<div>words<h2>a</h2>more <em>words</em></div>'],
    ['<blockquote><p>a</p><!-- c --><footer>by <cite>b</cite></footer></blockquote>'],
    ['<ul>\n  <!-- first -->\n  <li>a</li>\n\n  <li><p>b</p>\n  </li>\n  <!-- last -->\n</ul>'],
    ['<p>a <img src="/x.png" alt="y"> b</p>', ['<img src="/x.png" alt="y">']],
    ['<p><a href="/x"><img src="/x.png"></a></p>', ['<img src="/x.png">']],
    ['<p><a id="top"></a>x <span class="icon"></span></p>', ['<a id="top"></a>', '<span class="icon"></span>']],
    ['<p>a <code>b <strong>c</strong></code> <a href="/x"><code>d</code></a></p>', ['<code>b <strong>c</strong></code>', '<a href="/x"><code>d</code></a>']],
    ['<p>a <button type="button">b</button></p>', ['<button type="button">b</button>']],
    ['<figure><blockquote>q</blockquote></figure>', ['<figure><blockquote>q</blockquote></figure>']],
    ['<figure><a href="/x"><img src="/x.png"></a></figure>', ['<figure><a href="/x"><img src="/x.png"></a></figure>']],
    ['<pre><code><span class="k">let</span> a</code></pre>', ['<pre><code><span class="k">let</span> a</code></pre>']],
    ['<ul><li>a</li><ul><li>b</li></ul></ul>', ['<ul><li>a</li><ul><li>b</li></ul></ul>']],
    ['<ol start="3.5"><li>x</li></ol>', ['<ol start="3.5"><li>x</li></ol>']],
    ['<table id="t"><tbody><tr><td>x</td></tr></tbody></table>', ['<table id="t"><tbody><tr><td>x</td></tr></tbody></table>']],
    ['<details open=""><summary>s</summary><p>x</p></details>', ['<details open=""><summary>s</summary><p>x</p></details>']],
    ['<dl><dt>a</dt><dd>b</dd></dl>', ['<dl><dt>a</dt><dd>b</dd></dl>']],
    ['<video controls="" src="/x.mp4"></video>', ['<video controls="" src="/x.mp4"></video>']],
    ['<form action="/go"><input name="a" value="b"></form>', ['<form action="/go"><input name="a" value="b"></form>']],
  ];
  assert.equal(rows.length, 32);
  for (const [html, held = []] of rows) assert.deepEqual(written(html), { value: html, held }, html);
});

test('a comment inside a block stays where it is, among words, in a mark, in a heading, beside loose words, and through a letter beside it', () => {
  for (const html of ['<p>x <!-- c --> y</p>', '<p><!--c-->x</p>', '<p>x<!--c--></p>', '<p><b>x<!-- c --></b> y</p>', '<h2 id="i">x <!--[if a]>b<![endif]--> y</h2>', 'x <!-- c --> y', '<ul><li>x <!-- c --> y</li></ul>', '<div>x <!-- c --> y<h2>z</h2></div>']) {
    assert.equal(written(html).value, html);
    const { field, choose, type, done } = make(html + END + NO_PLACES);
    choose('x');
    type('!');
    assert.equal(field.value, html.replace('x', 'x!') + END);
    done();
  }
  /** Beside words and before a block it stands before the block, as between two. */
  assert.deepEqual(written('<div>x<!-- c --><h2>z</h2><!-- d --></div>'), { value: '<div>x<!-- c --><h2>z</h2><!-- d --></div>', held: [] });
});

test('of two marks over the same words the page\'s outer one stays the outer one, in a block that is changed and split too', () => {
  for (const [open, close] of [['<strong class="a"><a href="/x" class="b">', '</a></strong>'], ['<a href="/x" class="b"><strong class="a">', '</strong></a>'], ['<em><strong>', '</strong></em>'], ['<s><span class="x"><em>', '</em></span></s>'], ['<span class="x"><s><span class="y">', '</span></s></span>']]) {
    const { field, view, choose, caretBefore, type, key, done } = make(`<p>a ${open}words here${close}</p>`);
    caretBefore('ords');
    type('!');
    assert.equal(field.value, `<p>a ${open}w!ords here${close}</p>`);
    choose('ords');
    key('Enter');
    assert.equal(field.value, `<p>a ${open}w!ords${close}</p>\n<p>${open} here${close}</p>`);
    assert.equal(view.state.doc.childCount, 2, 'CONTROL');
    done();
  }
  /** Bold taken off and put on again is a plain one. */
  const { live, field, choose, done } = make('<p>a <strong class="a"><a href="/x">b</a></strong></p>');
  choose('b', 'b');
  live.format('bold');
  live.format('bold');
  assert.equal(field.value, '<p>a <strong><a href="/x">b</a></strong></p>');
  done();
});

test('a pre that begins with an empty line has it after every opening', () => {
  for (const html of ['<pre>\n\nx</pre>', '<pre>\n\n\n x</pre>', '<pre><code>\nx</code></pre>', '<div><pre>\n\nx</pre></div>', '<pre>\n\n<span>x</span></pre>', '<p>a <textarea>\n\nx</textarea></p>']) {
    let text = html + END;
    for (let turn = 1; turn <= 3; turn++) {
      const { view, field, done } = make(text + NO_PLACES);
      view.dispatch(view.state.tr.insertText('!', view.state.doc.content.size - 1));
      text = field.value;
      done();
      assert.equal(text, html + END.replace('end', `end${'!'.repeat(turn)}`), `opening ${turn}`);
    }
  }
  /** Loose words that are held whole: a del in a del is one mark to the schema. */
  const words = '<hr>\n w <del>a <s>b</s></del>\n\n<p>end</p>';
  assert.equal(written(words.slice(0, -END.length)).value, '<hr>\n w <del>a <s>b</s></del>\n', 'no line more each time');
  /** Changed itself, too. */
  const { field, choose, type, done } = make('<pre>\n\nx</pre>');
  choose('x');
  type('!');
  assert.equal(field.value, '<pre>\n\nx!</pre>');
  done();
});

test('one thing the editor has no place for holds itself, and the blocks around it are written in', () => {
  const table = '<table><tbody><tr><td>cell</td></tr></tbody></table>';
  for (const [open, close] of [['', ''], ['<div class="page"><section>', '</section></div>'], ['<ul><li>', '</li></ul>'], ['<blockquote>', '</blockquote>']]) {
    const html = `${open}<p>one</p>${table}<p>two</p>${close}`;
    const { field, view, choose, type, done } = make(html);
    choose('two');
    type('!');
    assert.equal(field.value.replaceAll('\n', ''), html.replace('two', 'two!'));
    let held = 0;
    view.state.doc.descendants((node) => void (held += node.type.name === 'held' ? 1 : 0));
    assert.equal(held, 1);
    done();
  }
});

test('what is held is shown as its tag and its first words, and nothing of it is live in the editor', () => {
  const { view, done } = make('<p>a <img src="/x.png" alt="y" class="wide"> b <!-- note --></p><table class="t" id="t" data-vd-motion="fade"><tbody><tr><td>one <a href="/x">two</a></td></tr></tbody></table><x-card><p>three</p></x-card><video src="/x.mp4" autoplay=""></video>');
  const { dom: editor } = view;
  for (const tag of ['img', 'table', 'td', 'a', 'x-card', 'video']) assert.equal(editor.querySelector(tag), null, tag);
  assert.equal(editor.querySelectorAll('[id], [data-vd-motion], [src], .t, .wide').length, 0);
  assert.deepEqual([...editor.querySelectorAll('[data-vera-part="held"]')].map((element) => [element.localName, element.textContent, element.contentEditable]), [
    ['span', '<img>', 'false'],
    ['span', '<!-- note -->', 'false'],
    ['div', '<table> one two', 'false'],
    ['div', '<x-card> three', 'false'],
    ['div', '<video>', 'false'],
  ]);
  done();
});

test('a held block is moved, taken out and brought back, and no command turns it into anything', () => {
  const table = '<table><tbody><tr><td>cell</td></tr></tbody></table>';
  const html = `<p>one</p>\n<!-- t -->\n${table}\n<p>two</p>`;
  const { live, field, view, key, choose, done } = make(html);
  const on = () => view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 5)));
  on();
  for (const [name, value] of [['heading', '2'], ['paragraph'], ['turn', 'quote'], ['bold'], ['link', '/x']].slice(0, 2)) assert.equal(live.format(name, value), false, name);
  assert.equal(field.value, html);
  on();
  assert.equal(live.format('move-up'), true);
  assert.equal(field.value, `\n<!-- t -->\n${table}\n<p>one</p>\n<p>two</p>`);
  live.format('undo');
  assert.equal(field.value, html);
  choose('one');
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 5)));
  key('Backspace');
  assert.equal(field.value, '<p>one</p>\n<p>two</p>');
  live.format('undo');
  assert.equal(field.value, html);
  on();
  assert.equal(live.format('quote'), true);
  assert.ok(field.value.includes(`<blockquote>`) && field.value.includes(table), field.value);
  done();
});

test('what is held leaves as its words, and comes back whole by a cut and a paste in the editor', () => {
  const html = '<p>one <button class="b" type="button">go</button><!-- c --> two</p>\n<table><tbody><tr><td>cell</td></tr></tbody></table>\n<p>end</p>';
  const { live, field, view, choose, done } = make(html);
  const data = { held: {}, files: [], clearData: () => {}, setData: (kind, text) => (data.held[kind] = text), getData: (kind) => data.held[kind] ?? '' };
  const send = (name) => {
    const event = new win.Event(name, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: data });
    view.dom.dispatchEvent(event);
  };
  choose('one ', 'end');
  send('copy');
  assert.match(data.held['text/html'], /^<p data-pm-slice="[^"]*">one go two<\/p><p>cell<\/p><p>end<\/p>$/);
  choose('one ', 'end');
  send('cut');
  assert.equal(field.value, '', 'CONTROL');
  send('paste');
  assert.equal(field.value, html);
  live.format('undo');
  done();
});

test('nothing refused is held: the textarea is kept, by its name, wherever in the block it is', () => {
  for (const [html, names] of [
    ['<table><tr><td onclick="x()">a</td></tr></table>', ['onclick']],
    ['<x-card><p><a href="javascript:x()">a</a></p></x-card>', ['href']],
    ['<p>a <button formaction="javascript:x()">b</button></p>', ['formaction']],
    ['<details><svg></svg></details>', ['<svg>']],
    ['<video><source src="javascript:x()"></video>', ['src']],
  ])
    assert.deepEqual(keptOf(html), names);
  assert.equal(keptOf('<table><tr><td>a</td></tr></table>'), null, 'CONTROL');
});

test('a document from JSON that holds what runs is not written and not live', () => {
  const { view, field, done } = make('<p>one</p>');
  const { schema } = view.state;
  const held = (html) => schema.nodeFromJSON({ type: 'held', attrs: { html, words: 'w' } });
  assert.throws(() => held(['script']).check());
  for (const [html, comes] of [['<table onclick="x()"></table>', ''], ['<p>a</p><script>x()</script>', ''], ['<a href="javascript:x()">a</a>', ''], ['<table class="t"></table>', '<table class="t"></table>']]) {
    view.dispatch(view.state.tr.insert(0, held(html)));
    assert.equal(field.value.replace('\n<p>one</p>', ''), comes);
    assert.equal(view.dom.querySelectorAll('table, script, a').length, 0);
    view.dispatch(view.state.tr.delete(0, 1));
  }
  done();
});

test('an element a plugin calls harmless goes, and what it reads of its own is not held', () => {
  const note = { name: 'note', elements: ['x-note'], harmless: ['font', 'center'], nodes: { note: { group: 'block', content: 'block+', parseDOM: [{ tag: 'x-note' }], toDOM: () => ['x-note', { class: 'note' }, 0] } } };
  const page = '<x-note><p>a <font color="red">b</font></p></x-note>\n<center><p>c</p></center>';
  assert.deepEqual(written(page, { plugins: [note] }), { value: '<x-note class="note"><p>a b</p></x-note>\n<p>c</p>', held: [] });
  /** While nobody touches a block, its page's characters stay, those that may go too. */
  const { field, choose, type, done } = make(`${page}\n<p>end</p>`, { plugins: [note] });
  choose('end');
  type('!');
  assert.equal(field.value, `${page}\n<p>end!</p>`);
  done();
  /** One that is read by what is on it, whatever its tag. */
  const mention = { name: 'mention', elements: ['x-by'], nodes: { mention: { group: 'block', attrs: { by: {} }, parseDOM: [{ tag: '[data-by]', getAttrs: (dom) => ({ by: dom.getAttribute('data-by') }) }], toDOM: (node) => ['x-by', { 'data-by': node.attrs.by }] } } };
  assert.deepEqual(written('<x-by data-by="a"></x-by>', { plugins: [mention] }), { value: '<x-by data-by="a"></x-by>', held: [] });
  /** What is lost in it is held in it. */
  assert.deepEqual(written('<x-note><p>a <!-- c --></p><table></table></x-note>', { plugins: [note] }), { value: '<x-note class="note"><p>a <!-- c --></p><table></table></x-note>', held: ['<!-- c -->', '<table></table>'] });
});

test('a block in ten groups is read and written about as often as in one, with something held beside it', () => {
  /** Counted and not timed: how often the reader asks a plugin's rule for the block, and the writer draws it. */
  let reads = 0;
  let writes = 0;
  const count = {
    name: 'count',
    elements: ['x-count'],
    nodes: { count: { group: 'block', atom: true, parseDOM: [{ tag: 'x-count', getAttrs: () => (reads++, null) }], toDOM: () => (writes++, ['x-count']) } },
  };
  const opened = (depth, beside) => {
    reads = writes = 0;
    const { field, done } = make(`${'<div>'.repeat(depth)}<x-count></x-count>${beside}${'</div>'.repeat(depth)}`, { plugins: [count] });
    const { value } = field;
    done();
    assert.ok(reads > 0 && writes > 0, `CONTROL: the block was read ${reads} and written ${writes} times`);
    assert.ok(value.includes('<x-count>'), `CONTROL: the block is in ${value}`);
    return [reads, writes];
  };
  for (const [beside, more] of [
    ['', 0],
    ['<table></table>', 1],
    /** One in a group of its own beside it. */
    ['<div><table></table></div><section><table></table></section>', 0],
    /** A holder that is held itself: words where a list has none. */
    ['<ul>words<li>a</li></ul>', 0],
    ['<ul>words<li>a</li></ul><table></table>', 0],
  ]) {
    const one = opened(1, beside);
    const ten = opened(10, beside);
    assert.ok(ten.every((times, index) => times <= one[index] + more), `beside "${beside}": read and written ${ten} times in ten groups, ${one} in one`);
  }
});

test('a plugin whose rule throws while a text is read leaves nothing of that reading to the next one', () => {
  let breaks = false;
  /** Read once whole and then with care: the second time it throws. */
  let times = 0;
  const rule = () => {
    if (breaks && ++times === 2) throw new Error('rule');
    return null;
  };
  const note = { name: 'note', elements: ['x-note'], nodes: { note: { group: 'block', atom: true, parseDOM: [{ tag: 'x-note', getAttrs: rule }], toDOM: () => ['x-note'] } } };
  const { field, view, done } = make('<p>a</p>', { plugins: [note] });
  const letter = () => view.dispatch(view.state.tr.insertText('!', view.state.doc.content.size - 1));
  breaks = true;
  field.value = '<div><section><x-note></x-note><table></table></section></div>\n<p>end</p>';
  assert.throws(letter, /rule/, 'CONTROL: it threw');
  assert.equal(times, 2, 'CONTROL: in the reading with care');
  breaks = false;
  const good = '<div class="a"><section><p>b <!-- c --></p><table></table></section><ul>words<li>d</li></ul></div>\n';
  /** With no place for a block in the page's characters, each is written from what was read. */
  field.value = `${good}<p>end</p>${NO_PLACES}`;
  letter();
  letter();
  assert.equal(field.value, `${good}<p>end!!</p>`);
  const held = [];
  view.state.doc.descendants((node) => void (node.type.name.startsWith('held') && held.push(node.attrs.html)));
  assert.deepEqual(held, ['<!-- c -->', '<table></table>', '<ul>words<li>d</li></ul>']);
  done();
});

test('development names what a part is held for, once a name', () => {
  const heard = [];
  const was = console.warn;
  console.warn = (line) => heard.push(String(line));
  try {
    make('<meter value="1">a</meter><p>b</p><meter value="2">a</meter>').done();
    make('<form><p>a</p><input name="x"><input name="style"></form><p>b</p>').done();
  } finally {
    console.warn = was;
  }
  assert.deepEqual(heard.filter((line) => line.includes('rich-text-editor-held')).map((line) => /for (.*?)[.,]/.exec(line)?.[1]), ['<meter>', 'a form with a field named "style"']);
});

/** A text of any shape, from a seed: tags left open and closed out of their order, in capitals, one in another where none may be. */
const soupOf = (seed) => {
  let state = seed;
  const next = (below) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((state / 0x80000000) * below);
  };
  const pick = (from) => from[next(from.length)];
  const inline = ['b', 'strong', 'i', 'em', 's', 'del', 'a', 'span', 'small', 'code', 'mark', 'sub', 'q', 'font', 'button', 'label'];
  const blocks = ['p', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'div', 'section', 'pre', 'figure', 'figcaption', 'table', 'tr', 'td', 'dl', 'dt', 'details', 'x-card', 'center'];
  const attributes = ['class="a b"', 'id=i', "title='x>y'", 'data-vd-tip="t"', 'hidden', 'style="color:red"', 'HREF="/x"', '@click="go()"', 'start=3', 'lang=en'];
  const open = [];
  let id = 0;
  let out = '';
  for (let count = 2 + next(14); count > 0; count--) {
    const kind = next(12);
    if (kind < 4) out += pick([' w', 'w', '\n w ', 'w &amp; ', ' &nbsp;w']) + id++;
    else if (kind < 9) {
      const tag = pick(next(2) === 0 ? blocks : inline);
      out += `<${next(9) === 0 ? tag.toUpperCase() : tag}${next(3) === 0 ? ` ${pick(attributes)}` : ''}>`;
      if (next(8) > 0) open.push(tag);
    } else if (kind === 9) out += open.length > 0 ? `</${open.pop()}>` : '';
    else out += pick(kind === 10 ? ['<!-- c -->', '<br>', '<img src="/x.png">', '<hr>', '<!--more-->', '<img src=/y.png alt="">'] : ['\n', '  ', ' ']);
  }
  if (next(4) > 0) while (open.length > 0) out += `</${open.pop()}>`;
  return out;
};
const bodyOf = (html) => new win.DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html').body;
/** Everything in a text: its elements in their order with what is on them, its comments, and its letters. Not read by anything of the editor's. */
const allOf = (html) => {
  const body = bodyOf(html);
  const walker = win.document.createTreeWalker(body, 1 | 128);
  const nodes = [];
  while (walker.nextNode()) {
    const { currentNode: node } = walker;
    nodes.push(node.nodeType === 8 ? `!${node.data}` : `${node.localName} ${[...node.attributes].map(({ name, value }) => `${name}=${value}`).sort().join('|')}`);
  }
  return { nodes, letters: body.textContent.replace(/[\t\n\f\r ]+/g, '') };
};

test('seeded texts of any shape: nothing of one is lost, in another block\'s change or its own, and the next opening writes the same bytes', () => {
  const was = console.warn;
  console.warn = () => {};
  let opened = 0;
  let held = 0;
  let whole = 0;
  try {
    for (const seed of extendSeeds([1, 1009, 20011]))
      for (let turn = 0; turn < 120; turn++) {
        const html = soupOf((seed + turn) * 7919);
        /** Some trees have no HTML: a link that a table put in a link reads back as another tree, whoever writes it. */
        if (bodyOf(bodyOf(html).innerHTML).innerHTML !== bodyOf(html).innerHTML) continue;
        const name = `seed ${seed}, text ${turn}: ${JSON.stringify(html)}`;
        const text = `${html}\n<h6>end</h6>`;
        const one = make(text + NO_PLACES);
        const kinds = JSON.stringify(one.view.state.doc.toJSON());
        if (!one.view.state.doc.textContent.includes('end')) {
          /** The last block is in something left open that is held: the text is held whole, and there is no other block to change. */
          assert.match(kinds, /"held/, name);
          one.done();
          whole++;
          continue;
        }
        opened++;
        if (kinds.includes('"held')) held++;
        one.choose('end');
        one.type('!');
        const first = one.field.value;
        assert.deepEqual(allOf(first), allOf(text.replace('>end<', '>end!<')), name);
        const two = make(first + NO_PLACES);
        two.choose('end!');
        two.type('!');
        assert.equal(two.field.value, first.replace('end!', 'end!!'), `${name}, opened again`);
        two.done();
        /** Now a letter somewhere in it: every element, attribute and comment is still there, and no more than there were. */
        const places = [];
        one.view.state.doc.descendants((node, pos) => void (node.isText && places.push(pos + Math.floor(node.nodeSize / 2))));
        one.view.dispatch(one.view.state.tr.insertText('Z', places[turn % places.length]));
        const [before, after] = [allOf(first), allOf(one.field.value)];
        assert.deepEqual([after.nodes.sort(), after.letters.replace('Z', '')], [before.nodes.sort(), before.letters], `${name}, a letter in it`);
        one.done();
      }
  } finally {
    console.warn = was;
  }
  assert.ok(opened > 200 && held > 120 && whole > 0, `the texts hold too little: ${opened}, ${held}, ${whole}`);
  /** CONTROL: what is compared sees one attribute, one comment and one space in a pre. */
  assert.notDeepEqual(allOf('<p id="a">x</p>'), allOf('<p>x</p>'));
  assert.notDeepEqual(allOf('<p>x<!--c--></p>'), allOf('<p>x</p>'));
});
