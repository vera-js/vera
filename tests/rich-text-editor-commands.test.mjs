/**
 * **What becomes of the page's own attributes as a person edits**, through the live rich text module in jsdom, from source: a command that makes a block another kind
 * carries them, an id is never there twice for a split, a copy or a drag, and what is copied out has none of them. Real keys, the real clipboard and a real drag are
 * the browser suite's.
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

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'DOMParser', 'getSelection'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { typing } = await import(new URL('typing/typing.ts', SRC).href);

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

const BAG = 'class="a" id="i" data-x="1" @click="go()"';

test('a block turned into another kind keeps what is on it, by every command that does so, and one undo gives the first back', () => {
  for (const [html, name, value, made] of [
    [`<p ${BAG}>x</p>`, 'heading', '3', `<h3 ${BAG}>x</h3>`],
    [`<p ${BAG}>x</p>`, 'turn', 'heading-2', `<h2 ${BAG}>x</h2>`],
    [`<h2 ${BAG}>x</h2>`, 'heading', '3', `<h3 ${BAG}>x</h3>`],
    [`<h2 ${BAG}>x</h2>`, 'heading', '2', `<p ${BAG}>x</p>`],
    [`<h2 ${BAG}>x</h2>`, 'paragraph', undefined, `<p ${BAG}>x</p>`],
    [`<p ${BAG}>x</p>`, 'code-block', undefined, `<pre ${BAG}><code>x</code></pre>`],
    /** What was on the element inside goes with it. */
    [`<pre ${BAG}><code class="language-js">x</code></pre>`, 'code-block', undefined, `<p ${BAG}>x</p>`],
    [`<p>a</p><!--more--><p ${BAG}>x</p>`, 'heading', '2', `<p>a</p><!--more--><h2 ${BAG}>x</h2>`],
    [`<ul ${BAG}><li id="l">x</li></ul>`, 'numbers', undefined, `<ol ${BAG}><li id="l">x</li></ol>`],
    [`<ol start="4" ${BAG}><li id="l">x</li></ol>`, 'bullets', undefined, `<ul ${BAG}><li id="l">x</li></ul>`],
    [`<p ${BAG}>x</p>`, 'quote', undefined, `<blockquote><p ${BAG}>x</p></blockquote>`],
    [`<p ${BAG}>x</p>`, 'bullets', undefined, `<ul><li><p ${BAG}>x</p></li></ul>`],
    [`<h2 ${BAG}>x</h2>`, 'turn', 'numbers', `<ol><li><p ${BAG}>x</p></li></ol>`],
    [`<blockquote class="q"><p ${BAG}>x</p></blockquote>`, 'quote', undefined, `<p ${BAG}>x</p>`],
    [`<ul class="q"><li class="l"><p ${BAG}>x</p></li></ul>`, 'outdent', undefined, `<p ${BAG}>x</p>`],
  ]) {
    const { live, field, choose, done } = make(html);
    choose('x');
    assert.equal(live.format(name, value), true, `${name} on ${html}`);
    assert.equal(field.value, made, `${name} on ${html}`);
    live.format('undo');
    assert.equal(field.value, html, `${name} on ${html}, undone`);
    done();
  }
});

test('a command that would change nothing says so, and the page is not asked, over blocks with attributes too', () => {
  for (const html of ['<p>x</p>', `<p ${BAG}>x</p>`]) {
    const { live, asked, field, choose, done } = make(html);
    choose('x');
    assert.equal(live.format('paragraph'), false);
    assert.equal(live.format('turn', 'paragraph'), false);
    assert.deepEqual(asked, []);
    assert.equal(live.format('heading', '2'), true, 'CONTROL');
    assert.deepEqual(asked, ['heading']);
    assert.notEqual(field.value, html);
    done();
  }
});

test('Enter: an id, a name and the comment before the block stay on one half, everything else is on both', () => {
  for (const [html, place, made] of [
    ['<!--c--><p class="a" id="i" name="n" data-x="1">one two</p>', 'one', '<!--c--><p class="a" id="i" name="n" data-x="1">one</p>\n<p class="a" data-x="1"> two</p>'],
    ['<p>a</p>\n<!--more-->\n<p>one two</p>', 'one', '<p>a</p>\n<!--more-->\n<p>one</p>\n\n<p> two</p>'],
    /** At the end the new one has nothing. */
    ['<!--c--><p class="a" id="i">one two</p>', 'two', '<!--c--><p class="a" id="i">one two</p>\n<p></p>'],
    ['<h2 class="a" id="i">one two</h2>', 'one', '<h2 class="a" id="i">one</h2>\n<h2 class="a"> two</h2>'],
    ['<p><span class="s" id="i">one two</span></p>', 'one', '<p><span class="s" id="i">one</span></p>\n<p><span class="s"> two</span></p>'],
    ['<p id="p"><b id="b">x <a href="/x" id="a" name="n">one <i id="i">two</i> three</a> y</b></p>', 'one ', '<p id="p"><b id="b">x <a href="/x" id="a" name="n">one </a></b></p>\n<p><b><a href="/x"><i id="i">two</i> three</a> y</b></p>'],
    ['<ul><li id="l" class="c">one two</li><li>b</li></ul>', 'one', '<ul><li id="l" class="c">one</li><li class="c"> two</li><li>b</li></ul>'],
    ['<figure><img src="/x.png" alt="a" id="g"><figcaption id="c">x</figcaption></figure>\n<p id="i">one two</p>', 'one', '<figure><img src="/x.png" alt="a" id="g"><figcaption id="c">x</figcaption></figure>\n<p id="i">one</p>\n<p> two</p>'],
  ]) {
    const { live, field, choose, key, done } = make(html);
    choose(place);
    key('Enter');
    assert.equal(field.value, made, html);
    live.format('undo');
    assert.equal(field.value, html, `${html}: one undo`);
    done();
  }
});

test('Enter at the start: the half with the words keeps the id', () => {
  const { field, caretBefore, key, type, view, done } = make('<p class="a" id="i">one</p>');
  caretBefore('one');
  key('Enter');
  assert.equal(field.value, '<p class="a"></p>\n<p class="a" id="i">one</p>');
  assert.equal(view.state.selection.$from.parent.textContent, 'one', 'the caret is where it was');
  type('Z');
  assert.equal(field.value, '<p class="a"></p>\n<p class="a" id="i">Zone</p>');
  done();
  const heading = make('<p>a</p><!--c--><h2 class="a" id="i">one</h2>');
  heading.caretBefore('one');
  heading.key('Enter');
  assert.equal(heading.field.value, '<p>a</p>\n<p></p><!--c--><h2 class="a" id="i">one</h2>');
  heading.done();
});

test('words typed on in a mark that has an id, after Enter, have the mark and not the id', () => {
  const { field, view, choose, key, type, done } = make('<p><strong class="s" id="i">one</strong></p>');
  choose('one');
  const marks = view.state.selection.$from.marks();
  assert.equal(marks.length, 1, 'CONTROL');
  key('Enter');
  /** As a page's own Enter that keeps the marks leaves it. */
  view.dispatch(view.state.tr.setStoredMarks(marks));
  type('two');
  type('three');
  assert.equal(field.value, '<p><strong class="s" id="i">one</strong></p>\n<p><strong class="s">twothree</strong></p>');
  done();
});

test('a whole block copied and put in beside itself has no id of its own: it is the same node twice', () => {
  const { field, view, done } = make('<p>one</p>\n<p id="i">two</p>\n<p>three</p>');
  const { doc, tr } = view.state;
  const from = doc.child(0).nodeSize;
  const to = from + doc.child(1).nodeSize;
  view.dispatch(tr.insert(doc.content.size, doc.slice(from, to).content));
  assert.equal(view.state.doc.child(1).content, view.state.doc.child(3).content, 'CONTROL: the very same words');
  assert.equal(field.value, '<p>one</p>\n<p id="i">two</p>\n<p>three</p>\n<p>two</p>');
  /** Put in before it, the one that was there keeps the id still. */
  view.dispatch(view.state.tr.insert(from, view.state.doc.child(1)));
  assert.equal(field.value, '<p>one</p>\n<p>two</p>\n<p id="i">two</p>\n<p>three</p>\n<p>two</p>');
  done();
});

test('a page that has an id twice keeps both: through a letter, a split, a move, an undo and a value a script writes', () => {
  const twice = '<p id="i">one two</p>\n<p id="i">three</p>\n<p>four</p>';
  const { live, field, choose, key, type, view, done } = make(twice);
  choose('three');
  type('!');
  assert.equal(field.value, twice.replace('three', 'three!'));
  live.format('undo');
  choose('one');
  key('Enter');
  assert.equal(field.value, '<p id="i">one</p>\n<p> two</p>\n<p id="i">three</p>\n<p>four</p>');
  live.format('undo');
  choose('three');
  live.format('move-up');
  live.format('move-up');
  live.format('undo');
  live.format('undo');
  assert.equal(field.value, twice);
  /** Taken out and brought back. */
  view.dispatch(view.state.tr.delete(9, 9 + 7));
  assert.equal(field.value, '<p id="i">one two</p>\n<p>four</p>', 'CONTROL');
  live.format('undo');
  assert.equal(field.value, twice);
  field.value = `${twice}\n<p id="n">a</p>\n<p id="n">b</p>`;
  choose('four');
  type('!');
  assert.equal(field.value, `${twice.replace('four', 'four!')}\n<p id="n">a</p>\n<p id="n">b</p>`);
  done();
});

test('a letter reads the block it is in and no other, whatever the document holds', () => {
  const { view, choose, type, done } = make(Array.from({ length: 200 }, (_, index) => `<p id="i${index}" class="x">w${index}.</p>`).join('\n'));
  choose('w150.');
  /** The first letter writes every block once. */
  type('?');
  let read = 0;
  view.state.doc.forEach((node) => {
    const { attrs } = node;
    Object.defineProperty(node, 'attrs', { get: () => (read++, attrs) });
  });
  type('!');
  assert.ok(read > 0, 'CONTROL: the blocks are counted');
  assert.ok(read < 100, `${read} reads of 200 blocks`);
  done();
});

test('a heading typed as Markdown keeps what the page has on the block', () => {
  const { view, field, caretBefore, done } = make('<p class="a" id="i">one</p>', { plugins: [typing()] });
  caretBefore('one');
  for (const letter of ['#', '#', ' ']) {
    const { from, to } = view.state.selection;
    if (!view.someProp('handleTextInput', (take) => take(view, from, to, letter, () => view.state.tr.insertText(letter, from, to)))) view.dispatch(view.state.tr.insertText(letter, from, to));
  }
  assert.equal(field.value, '<h2 class="a" id="i">one</h2>');
  done();
});

/** A clipboard as the browser hands one over: what `read` makes of the HTML is what a paste reads. */
const carrier = (read = (html) => html) => {
  const held = {};
  return { files: [], clearData: () => {}, setData: (kind, text) => (held[kind] = text), getData: (kind) => (kind === 'text/html' && held[kind] !== undefined ? read(held[kind]) : (held[kind] ?? '')), held };
};
const send = (view, name, data) => {
  const event = new win.Event(name, { bubbles: true, cancelable: true });
  Object.defineProperty(event, name === 'drop' ? 'dataTransfer' : 'clipboardData', { value: data });
  view.dom.dispatchEvent(event);
};
const RICH = '<h2 class="a" id="i" data-vd-motion="fade">one <b class="b" id="j">two</b></h2>\n<p id="k">three</p>\n<p>end</p>';

test('what is copied out has none of the page\'s own, in its HTML or in what the engine writes beside it', () => {
  const { view, choose, done } = make(`<ul class="u" id="u"><li class="l"><p class="a" id="i">one two</p></li></ul>\n${RICH}`);
  for (const [from, to] of [['one', undefined], ['two', 'three'], ['one', 'end']]) {
    if (to === undefined) view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 3, 6)));
    else choose(from, to);
    const data = carrier();
    send(view, 'copy', data);
    const html = data.held['text/html'];
    assert.match(html, /data-pm-slice/, 'CONTROL: copied');
    assert.equal(/class|id=|motion|&quot;own&quot;:\{|"own":\{/.test(html), false, html);
  }
  done();
});

test('a cut and a paste in the editor bring it all back, as the browser gives the HTML too; a copy and a paste, less the ids that are still there', () => {
  for (const read of [(html) => html, (html) => `<meta charset='utf-8'>${html}`, (html) => `<html>\r\n<body>\r\n<!--StartFragment-->${html}<!--EndFragment-->\r\n</body>\r\n</html>`]) {
    const { view, field, live, choose, done } = make(RICH);
    const data = carrier(read);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 1 + 'one two'.length)));
    send(view, 'cut', data);
    assert.equal(field.value.includes('two'), false, 'CONTROL: cut');
    choose('end');
    send(view, 'paste', data);
    assert.ok(field.value.endsWith('<p>endone <b class="b" id="j">two</b></p>'), field.value);
    live.format('undo');
    live.format('undo');
    assert.equal(field.value, RICH);
    /** Two blocks whole: from the end of the last, so they come in as blocks. */
    choose('one ', 'three');
    send(view, 'copy', data);
    choose('end');
    live.format('divider');
    choose('end');
    send(view, 'paste', data);
    assert.ok(field.value.startsWith(RICH.slice(0, RICH.indexOf('\n<p>end'))), 'the first ones keep their ids');
    assert.equal(field.value.match(/id="/g).length, 3, field.value);
    assert.equal(field.value.match(/class="b"/g).length, 2, field.value);
    done();
  }
});

test('a paste over what was copied keeps its id, and one of HTML that only holds what was copied is any paste', () => {
  const { view, field, live, choose, done } = make('<p>a <b class="b" id="j">two</b> c</p>');
  const data = carrier();
  choose('two', 'two');
  send(view, 'copy', data);
  send(view, 'paste', data);
  assert.equal(field.value, '<p>a <b class="b" id="j">two</b> c</p>');
  live.format('undo');
  choose('two', 'two');
  send(view, 'cut', data);
  send(view, 'paste', carrierOf(`${data.held['text/html']}<p>more</p>`));
  assert.equal(field.value.includes('class'), false, field.value);
  assert.ok(field.value.includes('more'), 'CONTROL');
  done();
});
const carrierOf = (html) => {
  const data = carrier();
  data.setData('text/html', html);
  return data;
};

test('from another editor none of it comes, by the same HTML', () => {
  const [one, two] = [make(RICH), make('<p>x</p>')];
  one.choose('one ', 'three');
  const data = carrier();
  send(one.view, 'copy', data);
  two.choose('x');
  send(two.view, 'paste', data);
  assert.ok(two.field.value.includes('three'), 'CONTROL');
  assert.equal(/class|id=|motion/.test(two.field.value), false, two.field.value);
  one.done();
  two.done();
});

test('a drag inside the editor moves an id with its words; a copying drag leaves it where it was', () => {
  for (const copies of [false, true]) {
    const { view, field, choose, done } = make(RICH);
    choose('two', 'two');
    /** As the engine's dragstart does; where it is let go is the browser's to know. */
    const { slice } = view.serializeForClipboard(view.state.selection.content());
    view.dragging = { slice, move: !copies };
    view.posAtCoords = () => ({ pos: view.state.doc.content.size - 1, inside: -1 });
    view.setProps({ dragCopies: () => copies });
    send(view, 'drop', carrier());
    delete view.posAtCoords;
    assert.equal(field.value, copies ? RICH.replace('end', 'end<b class="b">two</b>') : RICH.replace('<b class="b" id="j">two</b>', '').replace('end', 'end<b class="b" id="j">two</b>'), `copies: ${copies}`);
    done();
  }
});
