/**
 * **Stretches of the page's own language** (`./raw`) in the live editor, in jsdom, from source: nothing in one is read as Markdown, by the look, by a command, by what is typed
 * or by a copy; the page's reader is asked where it ends, and an answer that is none ends nothing.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@vera-components/markdown-editor/cells') return next(new URL('../packages/components/markdown-editor/src/cells/cells.ts', import.meta.url).href, context);
    const own = /^@verajs\/([\w-]+)$/.exec(specifier)?.[1];
    if (own !== undefined) return next(new URL(`../packages/${own}/src/index.ts`, import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body><textarea></textarea><div></div></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DOMParser', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { forceParsing, indentUnit } = await import('@codemirror/language');
const { runScopeHandlers } = await import('@codemirror/view');
const { deleteCharBackward, insertNewline } = await import('@codemirror/commands');
const { markdownLanguage } = await import('@codemirror/lang-markdown');
const SRC = new URL('../packages/components/markdown-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { unseenAt } = await import(new URL('live/styling.ts', SRC).href);
const { unseen } = await import(new URL('unseen/unseen.ts', SRC).href);
const { raw } = await import(new URL('raw/raw.ts', SRC).href);
const { isGap } = await import(new URL('unseen/gaps.ts', SRC).href);
const { lineSignsOf, underlineSigns } = await import(new URL('unseen/drawn.ts', SRC).href);

/** Backspace takes one space at a line's start too, where a heading's sign stands before it or does not. */
const BY_ONE = indentUnit.of(' ');
let live;
/**
 * The whole text parsed, and the editor told. CodeMirror gives an edit 20 ms and the rest to a moment when the page is idle, so on a busy machine a key would be read
 * beside signs that are not hidden yet; `ensureSyntaxTree` finishes the parse and leaves the state with the unfinished one.
 */
const parsed = (view) => assert.equal(forceParsing(view, view.state.doc.length, 60000), true, 'CONTROL: the whole text is parsed');
/** `a|b`, or `a‹b›c`: the selection from one to the other. */
/** `{{ … }}`, a `}}` in quotes passed over, and one stretch in another. */
const end = (text, from) => {
  let deep = 0;
  for (let at = from; at < text.length; at++) {
    if (text[at] === '"') at = text.indexOf('"', at + 1);
    if (at < 0 || text[at] === '"' && at < from) return null;
    if (text.startsWith('{{', at)) [deep, at] = [deep + 1, at + 1];
    else if (text.startsWith('}}', at) && --deep === 0) return at + 2;
    else if (text.startsWith('}}', at)) at++;
  }
  return null;
};
let plugin = raw({ opens: '{{', end });
const open = (marked, symbols = 'never', maxLength = -1) => {
  live?.release();
  const field = document.querySelector('textarea');
  const from = marked.search(/[|‹]/);
  const to = marked.replace('‹', '').search(/[|›]/);
  field.value = marked.replace(/[|‹›]/g, '');
  field.removeAttribute('maxlength');
  if (maxLength >= 0) field.maxLength = maxLength;
  const no = () => false;
  live = createLive({ field, label: 'Text', symbols, rules: symbols === 'never' ? unseen : null, onKeyDown: no, onPaste: no, onDrop: no, onMove: no, syntax: plugin === null ? [] : [plugin.syntax], extensions: [BY_ONE, plugin?.extensions() ?? []] });
  document.querySelector('div').replaceChildren(live.view.dom);
  const { view } = live;
  parsed(view);
  /** On an empty line that is a gap to a caret elsewhere, as after its last letter was taken out. */
  const filter = !(from === to && /(?:^|\n)[\s>]*$/.test(field.value.slice(0, from)) && field.value[from] === '\n');
  view.dispatch({ selection: { anchor: from, head: to }, filter });
  return view;
};
const show = ({ state }) => {
  const { from, to } = state.selection.main;
  const text = state.doc.toString();
  return from === to ? `${text.slice(0, from)}|${text.slice(from)}` : `${text.slice(0, from)}‹${text.slice(from, to)}›${text.slice(to)}`;
};
const press = (key, mods = {}) => (view) => runScopeHandlers(view, new win.KeyboardEvent('keydown', { key, ...mods }), 'editor');
const [left, right] = [press('ArrowLeft'), press('ArrowRight')];
const type = (view, text) => {
  for (const letter of text) {
    const { from, to } = view.state.selection.main;
    if (letter === '\n') insertNewline(view);
    else view.dispatch({ changes: { from, to, insert: letter }, selection: { anchor: from + 1 }, userEvent: 'input.type' });
  }
};
const hiddenIn = (state) => Array.from({ length: state.doc.lines }, (_, n) => state.doc.line(n + 1).from).flatMap((from) => unseenAt(state, from));
/** What a line begins with, one letter each: `•` a bullet, `#` a number, `▌` a quote's bar, `☐` a task's box, `―` a line across. */
const glyphOf = (state, { from, ends, drawn, isRule, to }) => (isRule ? '―' : ends < to ? '☐' : drawn === '•' ? '•' : drawn !== '' ? '#' : state.sliceDoc(from, to).includes('>') ? '▌' : '');
/** The gaps with their line break: from one paragraph to the next is one step. */
const gapsIn = (state) => Array.from({ length: state.doc.lines }, (_, i) => i + 1).filter((number) => isGap(state, number)).map((number) => ({ from: state.doc.line(number).from - 1, to: state.doc.line(number).to }));
/** The text as it is seen, and the caret's place in it. */
const seen = ({ state }) => {
  const text = state.doc.toString();
  const { head } = state.selection.main;
  const gaps = gapsIn(state);
  const own = lineSignsOf(state, 0, text.length).filter((sign) => !gaps.some(({ from, to }) => sign.from >= from && sign.to <= to));
  const signs = [...hiddenIn(state), ...underlineSigns(state), ...gaps, ...own.map((sign) => ({ ...sign, glyph: glyphOf(state, sign) }))].sort((a, b) => a.from - b.from || a.to - b.to);
  let [out, last, at] = ['', 0, -1];
  const isOpener = (glyph) => glyph !== '' && glyph !== '―';
  for (const { from, to, glyph = '' } of signs) {
    /** Behind all that the line begins with: there is one place at it. */
    if (at < 0 && head < last && !(from === last && isOpener(glyph))) at = out.length;
    if (at < 0 && head < to && !(head >= from && isOpener(glyph)) && head >= last) at = out.length + Math.max(0, Math.min(head, from) - last);
    out += text.slice(last, Math.max(last, from)) + glyph;
    last = Math.max(last, to);
  }
  return { text: out + text.slice(last), at: at < 0 ? out.length + Math.max(0, head - last) : at };
};


const looks = (view) => [...view.contentDOM.querySelectorAll('[data-vera-part="italic"], [data-vera-part="bold"], [data-vera-part="code"]')].map((each) => each.textContent);

test('nothing in a stretch is read as Markdown, and no sign pairs over its edge', () => {
  for (const symbols of ['never', 'caret', 'always'])
    for (const [text, want, bare] of [
      ['{{ a*b*c }} d|', [], ['b']],
      ['{{ a ? "}}*x*" : 1 }} *y* d|', ['y'], ['x', 'y']],
      ['{{ a {{ *b* }} *c* }} d|', [], ['b', 'c']],
      ['x *a {{ b* }} c|', [], ['a {{ b']],
      ['\\{{ *a* }} b|', [], ['a']],
      ['{{ *a* b|', ['a'], ['a']],
    ]) {
      const seenLooks = () => looks(open(text, symbols)).map((each) => each.replaceAll('*', ''));
      assert.deepEqual(seenLooks(), want, `${symbols}: ${text}`);
      const kept = plugin;
      plugin = null;
      assert.deepEqual(seenLooks(), bare, `CONTROL, without it: ${text}`);
      plugin = kept;
    }
  assert.equal(seen(open('a **b {{ c*d*e }}** f|')).text, 'a b {{ c*d*e }} f');
});

test('one is typed as it is, and gets no \\ that stays in it', () => {
  for (const [marked, keys, want] of [
    ['|', '{{ a*b*c }}', '{{ a*b*c }}|'],
    ['|', '{{ 2*3*4 }} 2*3*4', '{{ 2*3*4 }} 2*3\\*4|'],
    ['|', '{{ a <b> c }} &amp;', '{{ a <b> c }} &amp\\;|'],
    ['{{ a| }}', '*b*', '{{ a*b*| }}'],
    /** One that was in the text stays. */
    ['{{ a\\*b |', '}}', '{{ a\\*b }}|'],
  ]) {
    const view = open(marked);
    type(view, keys);
    assert.equal(show(view), want, `${marked} + ${keys}`);
  }
});

/** With bars in it, which `open` would take for the caret: that is `¦`. */
const openTable = (marked) => {
  const view = open('|');
  view.dispatch({ changes: { from: 0, insert: marked.replace('¦', '') }, selection: { anchor: marked.indexOf('¦') } });
  parsed(view);
  return view;
};
test('one whose end is a `;` is closed by it, and an entity of Markdown is none', () => {
  const kept = plugin;
  plugin = raw({ opens: '%%', end: (text, from) => (text.includes(';', from) ? text.indexOf(';', from) + 1 : null) });
  const view = open('|');
  type(view, '%% 2*3*4;');
  assert.equal(show(view), '%% 2*3*4;|');
  type(view, ' &amp;');
  assert.equal(show(view), '%% 2*3*4; &amp\\;|');
  plugin = kept;
});

test('a bar typed in one in a cell gets its \\, out of sight, before it is closed and after', () => {
  const view = openTable('| a | b |\n| - | - |\n| ¦ | d |');
  type(view, '{{ a||*b* }}');
  parsed(view);
  assert.equal(view.state.doc.line(3).text, '| {{ a\\|\\|*b* }} | d |');
  assert.match(seen(view).text, /\| \{\{ a\|\|\*b\* \}\} \| d \|/);
});

test('the caret goes over one in a step, a key takes it out whole, and a look is given to it whole', () => {
  const view = open('a |{{ b }} c');
  right(view);
  assert.equal(show(view), 'a {{ b }}| c');
  left(view);
  assert.equal(show(view), 'a |{{ b }} c');
  right(view);
  deleteCharBackward(view);
  assert.equal(show(view), 'a | c');
  const change = live.format('bold', undefined, { text: 'a {{ b*c }} d', from: 0, to: 13 });
  assert.equal(change.insert ?? change.text, '**a {{ b*c }} d**');
});

test("in a table's cell a bar has its \\, which the page's reader does not get and nobody sees", () => {
  const asked = [];
  const kept = plugin;
  plugin = raw({ opens: '{{', end: (text, from) => (asked.push(text.slice(from)), end(text, from)) });
  const view = openTable('| a | b |\n| - | - |\n| {{ x \\|\\| *y* }} *z* | d |\n\n¦');
  plugin = kept;
  assert.ok(asked.every((each) => each === '{{ x || *y* }} *z*') && asked.length > 0, JSON.stringify(asked[0]));
  assert.match(seen(view).text, /\| \{\{ x \|\| \*y\* \}\} z \| d/);
});

test('an answer that is none ends nothing, a reader that throws is told of once, and the editor goes on', () => {
  const kept = plugin;
  const { error } = console;
  const told = [];
  console.error = (...all) => told.push(all.join(' '));
  try {
    for (const answer of [null, undefined, Number.NaN, 0, 1, 2.5, 4, -3, 999, Infinity, '9']) {
      plugin = raw({ opens: '{{', end: () => answer });
      /** The one that is a place: it takes the first star in. */
      const isOne = answer === 4;
      assert.equal(looks(open('{{ *a* }} b|')).length, isOne ? 0 : 1, String(answer));
    }
    plugin = raw({ opens: '{{', end: (text, from) => text.indexOf('}}', from) + 2 });
    assert.deepEqual(looks(open('{{ *a*\nb }} *c*|')).length, 2, 'none over the end of a line');
    assert.deepEqual(looks(open('{{ *a* }} *c*|')).length, 1, 'CONTROL');
    assert.equal(told.length, 0);
    plugin = raw({ opens: '{{', end: () => { throw new Error('mine'); } });
    const view = open('{{ *a* }} b|');
    type(view, 'c');
    assert.equal(show(view), '{{ *a* }} bc|');
    assert.equal(told.length, 1);
    assert.match(told[0], /^%s \[vera\] markdown-editor: raw\(\) — .*markdown-editor-raw-end\)? Error: mine$/);
  } finally {
    console.error = error;
    plugin = kept;
  }
});

test('a long line of openings asks no more than so often, and is read the same each time', () => {
  let asked = 0;
  const { syntax } = raw({ opens: '{{', end: (text, from) => (asked++, text.startsWith('{{x}}', from) ? from + 5 : null) });
  const parser = markdownLanguage.parser.configure(syntax);
  for (const [text, times, found] of [
    ['{{'.repeat(1000), 200, 0],
    ['{{ '.repeat(199) + '{{x}}', 200, 1],
    ['{{ '.repeat(200) + '{{x}}', 200, 0],
  ])
    for (let i = 0; i < 2; i++) {
      asked = 0;
      let stretches = 0;
      parser.parse(text).iterate({ enter: ({ name }) => void (name === 'Entity' && stretches++) });
      assert.deepEqual([asked, stretches], [times, found]);
    }
});
