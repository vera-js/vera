/**
 * **The live rich text module over a textarea, in jsdom, from source**: the HTML both ways, a text kept where the schema would lose part of it, what
 * a plugin may draw, two plugins that clash, the order keys are asked in, commands by name and the page's say over them, and the placeholder.
 * Layout, the clipboard, composition and real keys are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

/** The sources name each other as the build writes them, and the helpers by the name the build inlines. */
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
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive, isKept } = await import(new URL('live/live.ts', SRC).href);
const { schemaOf } = await import(new URL('live/schema.ts', SRC).href);

const fieldOf = (html, attributes = {}) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  for (const [name, value] of Object.entries(attributes)) field.setAttribute(name, value);
  win.document.body.append(field);
  return field;
};
/** The element's borrow helpers, which only the floating toolbar uses: no row here floats it, so a use is a failure. */
const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const make = (field, given = {}) => {
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => 'Type / for blocks', before: () => true, onMove: () => {}, lend: UNLENT, ...given });
  field.after(live.view.dom);
  return live;
};
/** The engine's view, which the live module keeps for tests. */
const viewOf = (live) => live.prose;
const selectText = (live, text) => {
  const view = viewOf(live);
  let found = -1;
  view.state.doc.descendants((node, at) => {
    if (found === -1 && node.isText && node.text.includes(text)) found = at + node.text.indexOf(text);
  });
  assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, found, found + text.length)));
};

test('the HTML both ways: read from the textarea, written back by a command, one input each', () => {
  const field = fieldOf('<h2>Title</h2><p>a <strong>b</strong> c</p>');
  const live = make(field);
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  assert.equal(field.value, '<h2>Title</h2><p>a <strong>b</strong> c</p>', 'nothing is written before a change');
  selectText(live, 'c');
  assert.equal(live.format('bold'), true);
  assert.equal(field.value, '<h2>Title</h2>\n<p>a <strong>b</strong> <strong>c</strong></p>');
  assert.equal(inputs, 1);
  live.release();
});

test('released, the editor is out of the page, and no empty box stands beside the textarea', () => {
  const field = fieldOf('<p>a</p>');
  const live = make(field);
  assert.equal(live.view.dom.parentNode === field.parentNode, true, 'CONTROL');
  live.release();
  assert.deepEqual([live.view.dom.parentNode, field.nextSibling], [null, null]);
  field.remove();
});

test('one empty paragraph is no text: the field is as empty as it began', () => {
  const field = fieldOf('<p>a</p>');
  const live = make(field);
  const view = viewOf(live);
  view.dispatch(view.state.tr.delete(1, 2));
  assert.equal(field.value, '');
  live.release();
});

test('a text with what could run is kept in the textarea, unless lossy; what the editor has no place for is not', () => {
  for (const [html, lost] of [
    ['<p>a</p><iframe src="https://a.b/"></iframe>', ['<iframe>']],
    ['<p>a<script>b()</script></p>', ['<script>']],
    ['<p>a</p><style>p{margin:0}</style>', ['<style>']],
    ['<p>a</p><svg onload="x()"><script>b()</script></svg>', ['<svg>']],
    ['<p>a</p><table><tr><td onclick="x()">x</td></tr></table>', ['onclick']],
    ['<p><a href="javascript:go()">a</a></p>', ['href']],
    ['<!doctype html><html><body><p>a</p></body></html>', ['<!doctype>']],
    ['<body class="x"><p>a</p>', ['<body>']],
  ]) {
    let error = null;
    try {
      make(fieldOf(html));
    } catch (thrown) {
      error = thrown;
    }
    assert.equal(isKept(error), true, `kept: ${html}`);
    assert.deepEqual(error.kept, lost);
    const field = fieldOf(html);
    const live = make(field, { lossy: () => true });
    typeAtStart(live);
    assert.equal(/script|iframe|style|svg|on[a-z]+=|javascript|class/.test(field.value), false, field.value);
    live.release();
  }
  /** CONTROL: none of it could run. */
  make(fieldOf('<h3>a</h3><ul><li><p>b</p></li></ul><p><a href="https://a.b/">d</a></p><pre>  e\n    f</pre><table><tr><td>x</td></tr></table><video src="https://a.b/v.mp4"></video>')).release();
  /** A style a plugin calls harmless goes without the text being kept: its rules are not prose. */
  make(fieldOf('<p>a</p><style>p{margin:0}</style>'), { plugins: [{ name: 'word', harmless: ['style'] }] }).release();
});
const typeAtStart = (live) => viewOf(live).dispatch(viewOf(live).state.tr.insertText('!', 1));

test('a drawing that is not allowed is drawn as a plain box, and development names the plugin', () => {
  const warned = [];
  const was = console.warn;
  console.warn = (message) => warned.push(String(message));
  try {
    const plugin = (href) => ({
      name: 'tip',
      nodes: { tip: { content: 'inline*', group: 'block', parseDOM: [{ tag: 'div[data-tip]' }], toDOM: () => ['a', { href, 'data-tip': '' }, 0] } },
    });
    const bad = make(fieldOf('<div data-tip="">x</div>'), { plugins: [plugin('javascript:alert(1)')] });
    assert.equal(bad.view.dom.querySelector('a'), null);
    assert.equal(bad.view.dom.querySelector('[href]'), null);
    assert.equal(warned.filter((message) => message.includes('rich-text-editor-refused-drawing') && message.includes('tip')).length, 1);
    bad.release();
    /** CONTROL: the same plugin with an address that is allowed draws its link. */
    const good = make(fieldOf('<div data-tip="">x</div>'), { plugins: [plugin('https://a.b/')] });
    assert.equal(good.view.dom.querySelector('a')?.getAttribute('href'), 'https://a.b/');
    good.release();
  } finally {
    console.warn = was;
  }
});

test('an attribute with no validate takes text, numbers, booleans and null alone', () => {
  const { schema } = schemaOf([{ name: 'box', nodes: { box: { attrs: { tone: { default: 'plain' } }, content: 'inline*', group: 'block', toDOM: (node) => ['div', { 'data-tone': node.attrs.tone }, 0] } } }]);
  const json = (tone) => ({ type: 'doc', content: [{ type: 'box', attrs: { tone } }] });
  assert.throws(() => schema.nodeFromJSON(json(['script', {}])).check(), /takes text/);
  /** CONTROL */
  assert.doesNotThrow(() => schema.nodeFromJSON(json('warm')).check());
});

test('a name is one plugin\'s: a second node, mark or command of it is refused with both named', () => {
  assert.throws(() => schemaOf([{ name: 'a', marks: { glow: {} } }, { name: 'b', marks: { glow: {} } }]), /"glow" is a's and b's/);
  assert.throws(() => schemaOf([{ name: 'mine', marks: { strong: {} } }, { name: 'theirs', marks: { strong: {} } }]), /mine's and theirs's/);
  assert.throws(() => schemaOf([{ name: 'p2', nodes: { paragraph: { content: 'inline*' } } }]), /the core's and p2's/);
  assert.throws(() => schemaOf([{ name: 'x', commands: { go: () => () => false } }, { name: 'y', commands: { go: () => () => false } }]), /"go" is x's and y's/);
  /** CONTROL: two plugins of different names live together. */
  assert.doesNotThrow(() => schemaOf([{ name: 'a', marks: { glow: {} } }, { name: 'b', marks: { shine: {} } }]));
});

test('a later plugin\'s key is asked first, and passes it on by answering false', () => {
  /**
   * Mod as the keymap reads it: prosemirror-keymap decides at load from the global navigator, which Node has, so on macOS Mod-b is Cmd-b
   * (a Ctrl press never matched there, though it did on Windows and Linux).
   */
  const mac = /Mac|iP(hone|[oa]d)/.test(globalThis.navigator?.platform ?? '');
  const press = (live) => viewOf(live).dom.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'b', metaKey: mac, ctrlKey: !mac, bubbles: true, cancelable: true }));
  let asked = 0;
  const mine = (answer) => ({ name: 'mine', commands: { mine: () => () => (asked++, answer) }, keys: { 'Mod-b': 'mine' } });
  for (const [answer, bold] of [[false, true], [true, false]]) {
    asked = 0;
    const field = fieldOf('<p>abc</p>');
    const live = make(field, { plugins: [mine(answer)] });
    selectText(live, 'b');
    press(live);
    assert.ok(asked > 0, 'CONTROL: the page\'s key was asked');
    assert.equal(field.value.includes('<strong>b</strong>'), bold, `answering ${answer}`);
    live.release();
  }
});

/** Every kind `turn` names, as the document writes it with "one" as its text. */
const KINDS = {
  paragraph: '<p>one</p>',
  'heading-1': '<h1>one</h1>',
  'heading-2': '<h2>one</h2>',
  'heading-3': '<h3>one</h3>',
  'heading-4': '<h4>one</h4>',
  'heading-5': '<h5>one</h5>',
  'heading-6': '<h6>one</h6>',
  quote: '<blockquote><p>one</p></blockquote>',
  'code-block': '<pre><code>one</code></pre>',
  bullets: '<ul><li><p>one</p></li></ul>',
  numbers: '<ol><li><p>one</p></li></ol>',
};

test('turn makes the block each kind from each kind, never toggles back, is on for exactly one kind, and one undo gives the first back', () => {
  const kinds = Object.keys(KINDS);
  assert.equal(kinds.length, 11, 'CONTROL: every kind is in the table');
  for (const from of kinds)
    for (const to of kinds) {
      const field = fieldOf(KINDS[from]);
      const live = make(field);
      selectText(live, 'one');
      assert.deepEqual(kinds.filter((kind) => live.isOn('turn', kind)), [from], `${from}: on for exactly its own kind`);
      assert.equal(live.format('turn', to), from !== to, `${from} → ${to}: done, or nothing to do`);
      assert.equal(field.value, KINDS[to], `${from} → ${to}`);
      assert.deepEqual(kinds.filter((kind) => live.isOn('turn', kind)), [to], `${from} → ${to}: on for the new kind alone`);
      /** Pressed again on the kind it is, it stays: Turn into never toggles. */
      assert.equal(live.format('turn', to), false, `${to} again`);
      assert.equal(field.value, KINDS[to], `${to} again changes nothing`);
      if (from !== to) {
        assert.equal(live.format('undo'), true, `${from} → ${to}: undo`);
        assert.equal(field.value, KINDS[from], `${from} → ${to}: one undo gives the first back`);
      }
      live.release();
    }
});

/** A selection from the start of "one" to the end of "two", across the blocks that hold them. */
const selectAcross = (live, one, two) => {
  const view = viewOf(live);
  const at = (text) => {
    let found = -1;
    view.state.doc.descendants((node, pos) => {
      if (found === -1 && node.isText && node.text.includes(text)) found = pos + node.text.indexOf(text);
    });
    assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
    return found;
  };
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at(one), at(two) + two.length)));
};

test('a selection across blocks of one kind is that kind; across two kinds it is mixed, on for no kind, and turn makes them all one', () => {
  const kinds = Object.keys(KINDS);
  const same = make(fieldOf('<h2>one</h2><p>x</p><h2>two</h2>'));
  selectAcross(same, 'one', 'two');
  assert.deepEqual(kinds.filter((kind) => same.isOn('turn', kind)), [], 'a paragraph between two headings: mixed');
  same.release();
  const twin = make(fieldOf('<h2>one</h2><h2>two</h2>'));
  selectAcross(twin, 'one', 'two');
  assert.deepEqual(kinds.filter((kind) => twin.isOn('turn', kind)), ['heading-2'], 'CONTROL: two headings of one level are that level');
  assert.equal(twin.format('turn', 'heading-2'), false, 'CONTROL: already that kind, nothing to do');
  twin.release();
  for (const [html, mixedOf, back] of [
    ['<h2>one</h2><p>two</p>', 'a heading and a paragraph', '<h2>one</h2>\n<p>two</p>'],
    ['<p>one</p><ul><li><p>two</p></li></ul>', 'a paragraph and a list item', '<p>one</p>\n<ul><li><p>two</p></li></ul>'],
    ['<ul><li><p>one</p></li></ul><p>two</p>', 'a list item and a paragraph', '<ul><li><p>one</p></li></ul>\n<p>two</p>'],
    ['<blockquote><p>one</p></blockquote><p>two</p>', 'a quote and a paragraph', '<blockquote><p>one</p></blockquote>\n<p>two</p>'],
  ]) {
    const field = fieldOf(html);
    const live = make(field);
    selectAcross(live, 'one', 'two');
    assert.deepEqual(kinds.filter((kind) => live.isOn('turn', kind)), [], `${mixedOf}: mixed`);
    assert.equal(live.format('turn', 'heading-3'), true, `${mixedOf}: turned`);
    assert.equal(field.value, '<h3>one</h3>\n<h3>two</h3>', `${mixedOf}: both headings, out of any list or quote`);
    assert.deepEqual(kinds.filter((kind) => live.isOn('turn', kind)), ['heading-3'], `${mixedOf}: now one kind`);
    assert.equal(live.format('undo'), true, `${mixedOf}: undo`);
    assert.equal(field.value, back, `${mixedOf}: one undo gives it back`);
    live.release();
  }
});

test('turn lifts every block of a long list and of a nested-and-flat selection, in one step of undo', () => {
  const items = Array.from({ length: 40 }, (_, index) => `w${index}`);
  const long = fieldOf(`<ul>${items.map((word) => `<li><p>${word}</p></li>`).join('')}</ul>`);
  const live = make(long);
  selectAcross(live, 'w0', 'w39');
  assert.equal(live.format('turn', 'heading-3'), true, 'forty items turned');
  assert.equal(long.value, items.map((word) => `<h3>${word}</h3>`).join('\n'), 'forty headings and no list');
  live.release();
  const nested = fieldOf('<ul><li><p>one</p><ul><li><p>x</p><ul><li><p>y</p></li></ul></li></ul></li></ul><p>two</p>');
  const deep = make(nested);
  selectAcross(deep, 'one', 'two');
  assert.equal(deep.format('turn', 'heading-3'), true, 'nested and flat turned');
  assert.equal(nested.value, '<h3>one</h3>\n<h3>x</h3>\n<h3>y</h3>\n<h3>two</h3>', 'three levels of list and a paragraph: four headings');
  assert.equal(deep.format('undo'), true, 'one undo');
  assert.equal(nested.value, '<ul><li><p>one</p><ul><li><p>x</p><ul><li><p>y</p></li></ul></li></ul></li></ul>\n<p>two</p>', 'one undo gives it all back');
  deep.release();
});

test('a selection that ends at the very start of the next block reads and turns the blocks before it only (CONTROL: one character into it, both)', () => {
  const kinds = Object.keys(KINDS);
  for (const into of [0, 1]) {
    const field = fieldOf('<h2>one</h2><p>two</p>');
    const live = make(field);
    const view = viewOf(live);
    /** From the heading's start to `into` characters into the paragraph: 1 is the heading's first text, 6 the paragraph's. */
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 6 + into)));
    assert.equal(view.state.selection.$to.parentOffset, into, 'CONTROL: the selection ends where meant');
    assert.deepEqual(kinds.filter((kind) => live.isOn('turn', kind)), into === 0 ? ['heading-2'] : [], into === 0 ? 'the heading alone' : 'CONTROL: mixed');
    assert.equal(live.format('turn', 'heading-3'), true, 'turned');
    assert.equal(field.value, into === 0 ? '<h3>one</h3>\n<p>two</p>' : '<h3>one</h3>\n<h3>two</h3>', into === 0 ? 'the paragraph left as it was' : 'CONTROL: both');
    live.release();
  }
});

test('a list button over blocks of different kinds makes them one list, and over a heading makes it an item (CONTROL: one list item is taken off)', () => {
  for (const [html, made, what] of [
    ['<p>one</p><ul><li><p>two</p></li></ul>', '<ul><li><p>one</p></li><li><p>two</p></li></ul>', 'a paragraph and a list item'],
    ['<h2>one</h2><p>two</p>', '<ul><li><p>one</p></li><li><p>two</p></li></ul>', 'a heading and a paragraph'],
    ['<blockquote><p>one</p></blockquote><p>two</p>', '<ul><li><p>one</p></li><li><p>two</p></li></ul>', 'a quote and a paragraph'],
  ]) {
    const field = fieldOf(html);
    const live = make(field);
    selectAcross(live, 'one', 'two');
    assert.equal(live.format('bullets'), true, `${what}: done`);
    assert.equal(field.value, made, `${what}: one list, nothing nested`);
    assert.equal(live.isOn('bullets'), true, `${what}: on`);
    assert.equal(live.format('undo'), true, `${what}: undo`);
    live.release();
  }
  const heading = fieldOf('<h2>one</h2>');
  const alone = make(heading);
  selectText(alone, 'one');
  assert.equal(alone.format('numbers'), true, 'a heading: done');
  assert.equal(heading.value, '<ol><li><p>one</p></li></ol>', 'a heading becomes a numbered item');
  alone.release();
  const item = fieldOf('<ul><li><p>one</p></li><li><p>two</p></li></ul>');
  const items = make(item);
  selectAcross(items, 'one', 'two');
  assert.equal(items.format('bullets'), true, 'CONTROL: two items of the list');
  assert.equal(item.value, '<p>one</p>\n<p>two</p>', 'CONTROL: taken off, as before');
  items.release();
});

test('move-up and move-down take every top block the selection touches past the next, keep the selection, and undo in one step', () => {
  const field = fieldOf('<p>a</p><p>bb</p><p>cc</p><p>d</p>');
  const live = make(field);
  selectAcross(live, 'bb', 'cc');
  const view = viewOf(live);
  const chosen = () => view.state.doc.textBetween(view.state.selection.from, view.state.selection.to, '|');
  assert.equal(chosen(), 'bb|cc', 'CONTROL: the two blocks chosen');
  assert.equal(live.format('move-up'), true, 'up');
  assert.equal(field.value, '<p>bb</p>\n<p>cc</p>\n<p>a</p>\n<p>d</p>', 'both above a');
  assert.equal(chosen(), 'bb|cc', 'the same text still chosen');
  assert.equal(live.format('move-up'), false, 'nothing above: refused');
  assert.equal(live.format('undo'), true);
  assert.equal(field.value, '<p>a</p>\n<p>bb</p>\n<p>cc</p>\n<p>d</p>', 'one undo gives the order back');
  selectAcross(live, 'bb', 'cc');
  assert.equal(live.format('move-down'), true, 'down');
  assert.equal(field.value, '<p>a</p>\n<p>d</p>\n<p>bb</p>\n<p>cc</p>', 'both below d');
  assert.equal(chosen(), 'bb|cc', 'the same text still chosen');
  assert.equal(live.format('move-down'), false, 'nothing below: refused');
  live.release();
});

test('a move down past the last block, with a selection that ends at the very start of that one, moves and throws nothing', () => {
  const field = fieldOf('<p>a</p><p>bb</p><p>c</p>');
  const live = make(field);
  const view = viewOf(live);
  const { doc } = view.state;
  const last = doc.content.size - doc.lastChild.nodeSize + 1;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, 1, last)));
  assert.equal(view.state.selection.$to.parentOffset, 0, 'CONTROL: it ends at the start of the last one');
  assert.equal(live.format('move-down'), true);
  assert.equal(field.value, '<p>c</p>\n<p>a</p>\n<p>bb</p>');
  const { from, to } = view.state.selection;
  assert.equal(view.state.doc.textBetween(from, to, '|'), 'a|bb');
  live.release();
});

test('a move with a selection that ends at the very start of the next block leaves that block where it is', () => {
  const field = fieldOf('<p>a</p><p>bb</p><p>cc</p>');
  const live = make(field);
  const view = viewOf(live);
  /** From the start of "bb" to offset 0 of "cc": "bb" is 4..6, "cc" starts at 8. */
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 4, 8)));
  assert.equal(view.state.selection.$to.parentOffset, 0, 'CONTROL: the selection ends at the start of cc');
  assert.equal(live.format('move-up'), true);
  assert.equal(field.value, '<p>bb</p>\n<p>a</p>\n<p>cc</p>', 'bb alone moved');
  live.release();
});

test('turn takes a block out of a nested list and a list in a quote, and refuses a kind it does not have', () => {
  const nested = fieldOf('<ul><li><p>a</p><ul><li><p>one</p></li></ul></li></ul>');
  const live = make(nested);
  selectText(live, 'one');
  assert.equal(live.format('turn', 'heading-2'), true);
  assert.equal(nested.value, '<ul><li><p>a</p></li></ul>\n<h2>one</h2>');
  live.release();
  const quoted = fieldOf('<blockquote><ul><li><p>one</p></li></ul></blockquote>');
  const other = make(quoted);
  selectText(other, 'one');
  assert.equal(other.isOn('turn', 'bullets'), true, 'the nearest around it names it');
  assert.equal(other.format('turn', 'paragraph'), true);
  assert.equal(quoted.value, '<p>one</p>');
  assert.equal(other.format('turn', 'heading-7'), false);
  assert.equal(other.format('turn'), false);
  assert.equal(quoted.value, '<p>one</p>');
  other.release();
});

test('Enter at the end of a code block after two empty lines leaves it for a paragraph, and nowhere else', () => {
  const field = fieldOf('<pre><code>a\n\n</code></pre>');
  const live = make(field);
  const view = viewOf(live);
  const end = view.state.doc.firstChild.nodeSize - 1;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, end)));
  assert.equal(live.format('code-enter'), true);
  assert.equal(field.value, '<pre><code>a</code></pre>\n<p></p>');
  assert.equal(view.state.selection.$from.parent.type.name, 'paragraph', 'the caret goes on in the paragraph');
  assert.equal(live.format('undo'), true);
  assert.equal(field.value, '<pre><code>a\n\n</code></pre>', 'one undo gives the code back');
  live.release();
  /** CONTROL: one empty line, or the caret not at the end, is Enter's own new line. */
  for (const [html, at] of [['<pre><code>a\n</code></pre>', -1], ['<pre><code>a\n\nb</code></pre>', -2]]) {
    const other = fieldOf(html);
    const code = make(other);
    const otherView = viewOf(code);
    otherView.dispatch(otherView.state.tr.setSelection(TextSelection.create(otherView.state.doc, otherView.state.doc.firstChild.nodeSize + at)));
    assert.equal(code.format('code-enter'), false, html);
    code.release();
  }
});

test('commands by name: heading by its level and back, lists, and what is on', () => {
  const field = fieldOf('<p>one</p>');
  const live = make(field);
  selectText(live, 'one');
  assert.equal(live.format('heading', '3'), true);
  assert.equal(field.value, '<h3>one</h3>');
  assert.equal(live.isOn('heading', '3'), true);
  assert.equal(live.isOn('heading', '2'), false);
  assert.equal(live.format('heading', '3'), true);
  assert.equal(field.value, '<p>one</p>');
  assert.equal(live.format('bullets'), true);
  assert.equal(field.value, '<ul><li><p>one</p></li></ul>');
  assert.equal(live.isOn('bullets'), true);
  assert.equal(live.format('numbers'), true);
  assert.equal(field.value, '<ol><li><p>one</p></li></ol>');
  assert.equal(live.format('numbers'), true);
  assert.equal(field.value, '<p>one</p>');
  assert.equal(live.format('nothing'), false);
  assert.equal(live.has('bold'), true);
  assert.equal(live.has('nothing'), false);
  live.release();
});

test('a command the page refuses changes nothing, and one with nothing to do never asks', () => {
  const asked = [];
  const field = fieldOf('<p>one</p>');
  const live = make(field, { before: (name) => (asked.push(name), false) });
  selectText(live, 'one');
  assert.equal(live.format('bold'), false);
  assert.equal(field.value, '<p>one</p>');
  assert.deepEqual(asked, ['bold']);
  /** A link with no address and none at the caret has nothing to do. */
  assert.equal(live.format('link'), false);
  assert.deepEqual(asked, ['bold']);
  live.release();
});

test('a link takes an address that is safe, and only that', () => {
  const field = fieldOf('<p>one</p>');
  const live = make(field);
  selectText(live, 'one');
  assert.equal(live.format('link', 'javascript:alert(1)'), false);
  assert.equal(field.value, '<p>one</p>');
  assert.equal(live.format('link', 'https://a.b/'), true);
  assert.equal(field.value, '<p><a href="https://a.b/">one</a></p>');
  live.release();
});

test('unlink at the caret takes the whole link, across the text nodes another mark splits it into', () => {
  /** The caret one letter into `text`: an empty selection, as a press in the link leaves it. */
  const caretIn = (live, text) => {
    selectText(live, text);
    const view = viewOf(live);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, view.state.selection.from + 1)));
  };
  const one = fieldOf('<p>a <a href="https://a.b/">link</a> b</p>');
  const plain = make(one);
  caretIn(plain, 'link');
  assert.equal(plain.format('link'), true);
  assert.equal(one.value, '<p>a link b</p>', 'CONTROL: a link of one text node goes');
  plain.release();

  const split = fieldOf('<p>a <a href="https://a.b/">foo <strong>bar</strong> baz</a> b</p>');
  const live = make(split);
  caretIn(live, 'foo');
  assert.equal(live.format('link'), true);
  assert.equal(split.value, '<p>a foo <strong>bar</strong> baz b</p>', 'the whole link goes, not the node the caret is in');
  /** A link beside it, of another address, stays. */
  const next = fieldOf('<p><a href="https://a.b/">one</a><a href="https://c.d/">two</a></p>');
  const two = make(next);
  caretIn(two, 'one');
  assert.equal(two.format('link'), true);
  assert.equal(next.value, '<p>one<a href="https://c.d/">two</a></p>');
  live.release();
  two.release();
});

test('an address pasted over chosen text links it; any other paste, or one with nothing chosen, is a paste', () => {
  /** jsdom has no ClipboardEvent: the paste's event is the clipboard the handler reads. */
  const paste = (live, text) => viewOf(live).pasteText(text, { clipboardData: { getData: (kind) => (kind === 'text/plain' ? text : '') } });
  const asked = [];
  const field = fieldOf('<p>see this page</p>');
  const live = make(field, { before: (name, value) => (asked.push(`${name} ${value}`), true) });
  selectText(live, 'this');
  paste(live, '  https://a.b/c  ');
  assert.equal(field.value, '<p>see <a href="https://a.b/c">this</a> page</p>');
  assert.deepEqual(asked, ['link https://a.b/c'], 'the page is asked, as for a button');

  const other = fieldOf('<p>see this page</p>');
  const plain = make(other);
  selectText(plain, 'this');
  paste(plain, 'that');
  assert.equal(other.value, '<p>see that page</p>', 'CONTROL: text that is no address takes the chosen text\'s place');
  selectText(plain, 'page');
  paste(plain, 'javascript:alert(1)');
  assert.equal(other.value, '<p>see that javascript:alert(1)</p>', 'an address of a scheme a link refuses is pasted as text');
  selectText(plain, 'see');
  paste(plain, 'folder/page');
  assert.equal(other.value, '<p>folder/page that javascript:alert(1)</p>', 'a relative path is text');
  const caret = viewOf(plain);
  caret.dispatch(caret.state.tr.setSelection(TextSelection.create(caret.state.doc, 1)));
  paste(plain, 'https://a.b/');
  assert.equal(other.value, '<p>https://a.b/folder/page that javascript:alert(1)</p>', 'with nothing chosen, the address is pasted as text');

  const refused = fieldOf('<p>see this page</p>');
  const no = make(refused, { before: () => false });
  selectText(no, 'this');
  paste(no, 'https://a.b/');
  assert.equal(refused.value, '<p>see this page</p>', 'refused by the page: nothing pasted, the chosen text stays');
  live.release();
  plain.release();
  no.release();
});

test('the empty document shows the textarea\'s placeholder; without one, the prompt once focused', () => {
  const field = fieldOf('', { placeholder: 'Write here' });
  const live = make(field);
  const first = () => live.view.dom.firstElementChild;
  assert.equal(first().getAttribute('data-vera-part'), 'placeholder');
  assert.equal(first().getAttribute('data-placeholder'), 'Write here');
  assert.equal(field.value, '', 'the placeholder is never part of the value');
  field.removeAttribute('placeholder');
  live.follow();
  assert.equal(first().hasAttribute('data-placeholder'), false, 'no prompt before focus');
  live.release();
});

test('a value the page wrote is taken in, and is no change of the user\'s', () => {
  const field = fieldOf('<p>one</p>');
  const live = make(field);
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  field.value = '<p>two</p>';
  live.adopt();
  assert.equal(live.view.dom.textContent, 'two');
  assert.equal(inputs, 0);
  live.release();
});

test('a slash at the start of an empty paragraph opens the list, the text after it narrows it, and Enter makes the block', () => {
  const field = fieldOf('<p>one</p><p></p>');
  const live = make(field);
  const view = viewOf(live);
  const key = (name) => view.dom.dispatchEvent(new win.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  const type = (text) => {
    for (const letter of text) {
      const { from, to } = view.state.selection;
      if (!view.someProp('handleTextInput', (handle) => handle(view, from, to, letter))) view.dispatch(view.state.tr.insertText(letter, from, to));
    }
  };
  const list = () => live.view.dom.parentNode?.querySelector('[data-vera-part="inserter-menu"]') ?? null;
  const labels = () => [...list().querySelectorAll('[data-vera-part="inserter-label"]')].map((label) => label.textContent);
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 6)));
  type('/');
  assert.equal(list()?.hidden, false, 'open');
  assert.ok(labels().length >= 8, 'CONTROL: every item before a query');
  assert.equal(list().hasAttribute('data-query'), false);
  assert.equal(view.dom.getAttribute('aria-controls'), list().id);
  type('sub');
  assert.deepEqual(labels(), ['Subheading']);
  assert.equal(list().hasAttribute('data-query'), true, 'a query is typed');
  assert.equal(view.dom.getAttribute('aria-activedescendant'), list().querySelector('[aria-selected="true"]').id);
  key('Enter');
  assert.equal(field.value, '<p>one</p>\n<h3></h3>');
  assert.equal(list().hidden, true, 'closed after the choice');
  assert.equal(view.dom.hasAttribute('aria-activedescendant'), false);
  live.release();
});

test('a slash inside text is a slash, and Escape closes the list and keeps what was typed', () => {
  const field = fieldOf('<p>a</p><p></p>');
  const live = make(field);
  const view = viewOf(live);
  const typed = (at, letter) => view.someProp('handleTextInput', (handle) => handle(view, at, at, letter)) === true;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 2)));
  assert.equal(typed(2, '/'), false, 'after a letter, nothing opens');
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 4)));
  assert.equal(typed(4, '/'), true, 'CONTROL: in the empty paragraph it opens');
  view.dom.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(live.view.dom.parentNode.querySelector('[data-vera-part="inserter-menu"]').hidden, true);
  assert.equal(field.value, '<p>a</p>\n<p>/</p>');
  live.release();
});

test('a block moves up and down by name, the caret with it, and the ends answer false', () => {
  const field = fieldOf('<p>one</p><p>two</p><p>three</p>');
  const live = make(field);
  selectText(live, 'tw');
  assert.equal(live.format('move-up'), true);
  assert.equal(field.value, '<p>two</p>\n<p>one</p>\n<p>three</p>');
  assert.equal(viewOf(live).state.selection.$from.parent.textContent, 'two', 'the selection went with it');
  assert.equal(live.format('move-up'), false, 'at the top');
  assert.equal(live.format('move-down'), true);
  assert.equal(live.format('move-down'), true);
  assert.equal(field.value, '<p>one</p>\n<p>three</p>\n<p>two</p>');
  assert.equal(live.format('move-down'), false, 'at the bottom');
  live.release();
});

test('a block dragged into a note and out again: one transaction each, an emptied note goes with it, and one undo gives the first value back', async () => {
  const { dropAt, moved } = await import(new URL('live/features.ts', SRC).href);
  const note = { name: 'note', nodes: { note: { content: 'block+', group: 'block', defining: true, parseDOM: [{ tag: 'aside[data-note]' }], toDOM: () => ['aside', { 'data-note': '' }, 0] } } };
  const field = fieldOf('<p>a</p><aside data-note=""><p>b</p></aside>');
  const live = make(field, { plugins: [note] });
  const view = viewOf(live);
  /** The document as it is written back: blocks joined by a line break, as the textarea had it after any change. */
  const first = '<p>a</p>\n<aside data-note=""><p>b</p></aside>';
  /** Into the note, after its paragraph: position 3 + 1 (the note) + 3 (its paragraph). */
  const a = view.state.doc.child(0);
  const target = dropAt(view.state, 0, a, 7);
  assert.notEqual(target, null, 'CONTROL: the note takes a paragraph');
  view.dispatch(moved(view.state, 0, target));
  assert.equal(field.value, '<aside data-note=""><p>b</p><p>a</p></aside>');
  assert.equal(live.format('undo'), true);
  assert.equal(field.value, first, 'one undo, the first value');
  /** The note's only paragraph out: the note goes in the same step, and one undo brings both back. */
  view.dispatch(moved(view.state, 4, 0));
  assert.equal(field.value, '<p>b</p>\n<p>a</p>');
  assert.equal(live.format('undo'), true);
  assert.equal(field.value, first);
  /** Not inside itself. */
  assert.equal(dropAt(view.state, 3, view.state.doc.child(1), 5), null);
  live.release();
});

test('a note with two paragraphs keeps the other when one is dragged out', async () => {
  const { moved } = await import(new URL('live/features.ts', SRC).href);
  const note = { name: 'note', nodes: { note: { content: 'block+', group: 'block', defining: true, parseDOM: [{ tag: 'aside[data-note]' }], toDOM: () => ['aside', { 'data-note': '' }, 0] } } };
  const field = fieldOf('<p>a</p><aside data-note=""><p>b</p><p>c</p></aside>');
  const live = make(field, { plugins: [note] });
  const view = viewOf(live);
  view.dispatch(moved(view.state, 4, 0));
  assert.equal(field.value, '<p>b</p>\n<p>a</p>\n<aside data-note=""><p>c</p></aside>');
  live.release();
});

test('undo goes on in the next editor over the same textarea, as after a move to another window (CONTROL: not over another text, nor with other plugins)', () => {
  const field = fieldOf('<p>a b</p>');
  const bold = () => {
    const live = make(field);
    selectText(live, 'b');
    assert.equal(live.format('bold'), true, 'CONTROL: bold');
    live.release();
  };
  bold();
  assert.equal(field.value, '<p>a <strong>b</strong></p>');
  let live = make(field);
  assert.equal(viewOf(live).state.selection.empty, false, 'the selection too');
  assert.deepEqual([live.format('undo'), field.value], [true, '<p>a b</p>']);
  live.release();
  live = make(field);
  assert.deepEqual([live.format('redo'), field.value], [true, '<p>a <strong>b</strong></p>']);
  live.release();
  field.value = '<p>c</p>';
  live = make(field);
  assert.deepEqual([live.format('undo'), field.value], [false, '<p>c</p>'], 'CONTROL: another text');
  live.release();
  field.value = '<p>a b</p>';
  bold();
  live = make(field, { plugins: [{ name: 'one-more' }] });
  assert.deepEqual([live.format('undo'), field.value], [false, '<p>a <strong>b</strong></p>'], 'CONTROL: other plugins');
  live.set('');
  live.release();
  live = make(field, { plugins: [{ name: 'one-more' }] });
  assert.deepEqual([live.format('undo'), field.value], [false, ''], 'cleared for the next entry, the last one stays gone');
  live.release();
});

/** `text` typed at `at`, in place of what is there to `to`. */
const typeIn = (live, at, text, to = at) => {
  const { tr } = viewOf(live).state;
  tr.insertText(text, at, to);
  viewOf(live).dispatch(tr.setSelection(TextSelection.create(tr.doc, at + text.length)));
};
const htmlOf = (live) => [...viewOf(live).dom.children].map((block) => block.textContent).join('|');
/** A live editor over `html` that counts what the textarea is told. */
const told = (html, given) => {
  const field = fieldOf(html);
  const heard = { input: 0, change: 0 };
  field.addEventListener('input', () => heard.input++);
  field.addEventListener('change', () => heard.change++);
  return { field, heard, live: make(field, given) };
};

test('what the page wrote and the letter typed after it are both kept, told once as input (CONTROL: a letter alone)', () => {
  const { field, heard, live } = told('<p>hello</p>');
  typeIn(live, 6, '!');
  assert.deepEqual([field.value, heard.input], ['<p>hello!</p>', 1], 'CONTROL');
  field.value = '<p>hello! by the page</p><p>more</p>';
  typeIn(live, 1, 'X');
  assert.deepEqual([field.value, htmlOf(live), heard.input], ['<p>Xhello! by the page</p>\n<p>more</p>', 'Xhello! by the page|more', 2]);
  assert.equal(viewOf(live).state.selection.from, 2, 'the caret is after the letter');
  for (const [page, at, want] of [
    ['<p>other</p>', 3, 'otherZ'],
    ['<h2>hello</h2>', 3, 'helloZ'],
    ['<p>one</p><p>hello</p>', 6, 'one|helloZ'],
    ['', 3, 'Z'],
  ]) {
    live.set('<p>hello</p>');
    field.value = page;
    typeIn(live, at, 'Z');
    assert.deepEqual([htmlOf(live), field.value.replace(/<\/(p|h2)>\n?(?=<)/g, '|').replace(/<[^>]*>/g, '')], [want, want], page);
  }
  live.release();
});

test("undo takes back the page's change and the letter one at a time, and redo brings each back", () => {
  const { field, live } = told('<p>hello</p>');
  field.value = '<p>hello world</p>';
  typeIn(live, 1, 'X');
  const texts = [htmlOf(live)];
  for (const name of ['undo', 'undo', 'redo', 'redo']) {
    assert.equal(live.format(name), true);
    texts.push(htmlOf(live));
    assert.equal(field.value, `<p>${htmlOf(live)}</p>`);
  }
  assert.deepEqual(texts, ['Xhello world', 'Xhello', 'hello', 'Xhello', 'Xhello world']);
  live.release();
});

test('a composition is not broken by it: the textarea has both at each change, the editor after its end', async () => {
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const { field, heard, live } = told('<p>hello</p>');
  let composing = true;
  Object.defineProperty(viewOf(live), 'composing', { configurable: true, get: () => composing });
  field.value = '<p>hello world</p>';
  typeIn(live, 1, 'k');
  assert.deepEqual([field.value, htmlOf(live)], ['<p>khello world</p>', 'khello']);
  typeIn(live, 1, 'ka', 2);
  assert.deepEqual([field.value, htmlOf(live)], ['<p>kahello world</p>', 'kahello'], 'the second change');
  field.value = '<p>kahello world, again</p>';
  typeIn(live, 1, 'か', 3);
  await pause(250);
  assert.deepEqual([field.value, htmlOf(live)], ['<p>かhello world, again</p>', 'かhello'], 'CONTROL: still composing');
  composing = false;
  await pause(300);
  assert.deepEqual([field.value, htmlOf(live), heard.input], ['<p>かhello world, again</p>', 'かhello world, again', 3]);
  live.release();
});

test('a composition inside what the page replaced comes after it, whole', async () => {
  const { field, live } = told('<p>hello</p>');
  let composing = true;
  Object.defineProperty(viewOf(live), 'composing', { configurable: true, get: () => composing });
  field.value = '<p>other</p>';
  typeIn(live, 3, 'k');
  typeIn(live, 4, 'a');
  assert.equal(field.value, '<p>otherka</p>');
  composing = false;
  live.adopt();
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.deepEqual([htmlOf(live), viewOf(live).state.selection.from], ['otherka', 8]);
  live.release();
});

test('a page that rewrites the value in its own input listener: all in capitals, and a letter refused', () => {
  const one = told('<p>ab</p>');
  one.field.addEventListener('input', () => (one.field.value = one.field.value.replace(/>[^<]*/g, (text) => text.toUpperCase())));
  typeIn(one.live, 2, 'x');
  typeIn(one.live, 3, 'y');
  typeIn(one.live, 4, 'z');
  assert.deepEqual([htmlOf(one.live), one.field.value, viewOf(one.live).state.selection.from, one.heard.input], ['AXYZB', '<p>AXYZB</p>', 5, 3]);
  one.live.release();
  const two = told('<p>ab</p>');
  two.field.addEventListener('input', () => (two.field.value = two.field.value.replace(/\d/g, '')));
  typeIn(two.live, 2, '1');
  typeIn(two.live, 2, 'x');
  typeIn(two.live, 3, '2');
  assert.deepEqual([htmlOf(two.live), two.field.value, two.heard.input], ['axb', '<p>axb</p>', 3]);
  two.live.release();
});

test('a text of the page with what could run is not written over: it is refused once, and nothing more is written', async () => {
  const refusals = [];
  const { field, heard, live } = told('<p>hello</p>', { refuse: (error) => refusals.push(isKept(error)) });
  const page = '<p>hello</p><iframe src="a.html"></iframe>';
  field.value = page;
  typeIn(live, 1, 'X');
  typeIn(live, 1, 'Y');
  live.adopt();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual([field.value, heard.input, refusals], [page, 0, [true]]);
  live.release();
  assert.equal(field.value, page);
});

test("change is told for the person's own words, not for the page's", () => {
  const { field, heard, live } = told('<p>hello</p>');
  const leave = () => viewOf(live).dom.dispatchEvent(new win.Event('blur'));
  field.value = '<p>by the page</p>';
  leave();
  assert.deepEqual([heard.change, htmlOf(live)], [0, 'by the page'], 'seen as focus leaves');
  typeIn(live, 1, 'X');
  field.value = '<p>Xby the page, again</p>';
  leave();
  assert.deepEqual([heard.change, htmlOf(live)], [1, 'Xby the page, again'], 'CONTROL: the letter is');
  leave();
  assert.equal(heard.change, 1);
  live.release();
});

/** A document of the schema's own kinds, by its own rules. */
const documentOf = (schema, random) => {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const attributesOf = (type) => Object.fromEntries(Object.entries(type.spec.attrs ?? {}).flatMap(([name, spec]) => (name === 'level' ? [[name, pick([2, 3])]] : Object.hasOwn(spec, 'default') ? [] : [[name, 'x.png']])));
  const make = (type, depth) => {
    const content = [];
    let match = type.contentMatch;
    for (let i = 0; i < 4; i++) {
      if (match.validEnd && random() < 0.3) break;
      const edges = Array.from({ length: match.edgeCount }, (_, at) => match.edge(at)).filter(({ type: to }) => depth < 4 || to.isTextblock || to.isInline || to.isLeaf);
      if (edges.length === 0) break;
      const edge = pick(edges);
      const marks = edge.type.isInline && type.allowsMarkType(schema.marks.strong ?? Object.values(schema.marks)[0]) && random() < 0.3 ? [(schema.marks.strong ?? Object.values(schema.marks)[0]).create()] : [];
      content.push(edge.type.isText ? schema.text(pick(['a', 'b', 'ab', 'one two']), marks) : make(edge.type, depth + 1));
      match = edge.next;
    }
    return type.createAndFill(attributesOf(type), content);
  };
  for (;;) {
    const made = make(schema.topNodeType, 0);
    /** What its own rules refuse (an address the check would not pass) is no document. */
    if (made !== null) return made;
  }
};

test("what is put in is the page's document, whatever it changed: every kind of block, in both orders (CONTROL: every kind is there)", async () => {
  const { EditorState } = await import('prosemirror-state');
  const { DOMParser: Reader } = await import('prosemirror-model');
  const { pageChange, putIn } = await import(new URL('live/page-change.ts', SRC).href);
  const { FEATURES } = await import(new URL('live/features.ts', SRC).href);
  const { schema } = schemaOf(FEATURES);
  const read = (html) => {
    const root = win.document.createElement('div');
    root.innerHTML = html;
    return Reader.fromSchema(schema).parse(root);
  };
  const same = (a, b, what) => {
    const change = pageChange(a, b);
    if (change === null) return assert.equal(a.eq(b), true, `${what}: no change`);
    const made = putIn(EditorState.create({ doc: a, schema }), change).doc;
    assert.equal(made.eq(b), true, `${what}\nfrom ${a}\nto   ${b}\nmade ${made}`);
  };
  for (const [a, b] of [
    ['<ul><li><p>a</p></li><li><p>b</p></li></ul>', '<ul><li><p>a</p></li></ul><p>b</p>'],
    ['<ul><li><p>a</p></li><li><p>b</p></li></ul>', '<ul><li><p>a</p><ul><li><p>b</p></li></ul></li></ul>'],
    ['<p>a</p><p>b</p><p>c</p>', '<blockquote><p>a</p><p>b</p></blockquote><p>c</p>'],
    ['<p>a</p><p>b</p><p>c</p>', '<p>a</p><blockquote><p>b</p></blockquote><p>c</p>'],
    ['<h2>a</h2><p>a</p>', '<p>a</p><h2>a</h2>'],
    ['<p>a</p><p>a</p><p>a</p>', '<p>a</p>'],
    ['<ol><li><p>a</p></li></ol>', '<ul><li><p>a</p></li></ul>'],
    ['<p>hello</p>', ''],
  ]) {
    same(read(a), read(b), `${a} to ${b}`);
    same(read(b), read(a), `${b} to ${a}`);
  }
  let seed = 20261223;
  /** mulberry32 */
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const documents = Array.from({ length: 60 }, () => documentOf(schema, random));
  const kinds = new Set();
  for (const each of documents) each.descendants((node) => void kinds.add(node.type.name));
  assert.deepEqual(Object.keys(schema.nodes).filter((name) => name !== 'doc' && !kinds.has(name)), [], 'CONTROL');
  let pairs = 0;
  for (const a of documents)
    for (const b of documents) {
      if (a === b) continue;
      same(a, b, `pair ${pairs}`);
      pairs++;
    }
  assert.equal(pairs, 3540);

  /** One edit of a document, somewhere in it: a node taken out, twice, before its neighbor, in a quote or a list, out of what it is in, or cut in two. */
  const pick = (list) => list[Math.floor(random() * list.length)];
  const edited = (doc) => {
    const json = doc.toJSON();
    const lists = [];
    const walk = (node) => {
      if (!Array.isArray(node.content)) return;
      lists.push(node.content);
      node.content.forEach(walk);
    };
    walk(json);
    const list = pick(lists);
    const at = Math.floor(random() * list.length);
    const node = list[at];
    const copy = structuredClone(node);
    pick([
      () => list.splice(at, 1),
      () => list.splice(at, 0, copy),
      () => at > 0 && list.splice(at - 1, 2, node, list[at - 1]),
      () => list.splice(at, 1, { type: 'quote', content: [node] }),
      () => list.splice(at, 1, { type: 'bullet_list', content: [{ type: 'list_item', content: [node] }] }),
      () => node.content !== undefined && list.splice(at, 1, ...node.content),
      () => node.content?.length > 1 && list.splice(at, 1, { ...node, content: node.content.slice(0, 1) }, { ...node, content: node.content.slice(1) }),
    ])();
    try {
      const made = schema.nodeFromJSON(json);
      made.check();
      return made.eq(doc) ? null : made;
    } catch {
      return null;
    }
  };
  let edits = 0;
  let deep = 0;
  while (edits < 3000) {
    const a = pick(documents);
    let b = edited(a);
    if (b !== null && random() < 0.5) b = edited(b) ?? b;
    if (b === null || b.eq(a)) continue;
    const start = a.content.findDiffStart(b.content);
    if (a.resolve(start).depth !== a.resolve(a.content.findDiffEnd(b.content).a).depth) deep++;
    same(a, b, `edit ${edits}`);
    same(b, a, `edit ${edits}, back`);
    edits++;
  }
  assert.ok(deep > 300, `CONTROL: ${deep} edits begin and end at different depths`);
});
