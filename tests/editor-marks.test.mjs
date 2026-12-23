/**
 * **Marks on the words of a text, in the two CodeMirror editors, in jsdom, from source**: where they are after the text changed, what goes with its words
 * and comes back by undo, a list that was made from an older text, and what the page is told. Pointers and the look are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const at = (path) => new URL(path, import.meta.url).href;
const SOURCES = {
  '@verajs/components-utils': at('../packages/components-utils/src/index.ts'),
  '@verajs/field-editor': at('../packages/field-editor/src/index.ts'),
  '@verajs/field-editor/marks': at('../packages/field-editor/src/marks.ts'),
  '@verajs/shared-utils': at('../packages/shared-utils/src/index.ts'),
};
registerHooks({
  resolve: (specifier, context, next) =>
    next(SOURCES[specifier] ?? (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier), context),
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** The key CodeMirror reads as Mod here. */
const MOD = /Mac/.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true };
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { redo, undo } = await import('@codemirror/commands');
const { EditorState } = await import('@codemirror/state');
const { runScopeHandlers } = await import('@codemirror/view');
const { createFieldEditor } = await import(at('../packages/field-editor/src/index.ts'));

for (const name of ['code-editor', 'markdown-editor']) {
  const { goToMark, marks, marksOf, replaceMark, setMarks } = await import(at(`../packages/components/${name}/src/marks/marks.ts`));

  const open = (text, extensions = marks()) => {
    document.body.innerHTML = '<div id="host"><textarea></textarea></div>';
    const host = document.querySelector('#host');
    const field = document.querySelector('textarea');
    field.value = text;
    const no = () => false;
    const live = createFieldEditor({ field, label: 'Text', language: [], onKeyDown: no, onPaste: no, onDrop: no, onMove: () => {}, extensions });
    live.view.dom.setAttribute('data-vera-part', 'editor');
    field.after(live.view.dom);
    const heard = [];
    for (const type of ['markschange', 'markcurrent', 'markaction']) host.addEventListener(type, ({ detail }) => heard.push([type, detail]));
    return { host, field, live, heard };
  };
  const words = (host, source) => marksOf(host, source).map(({ id, from, to }) => [id, host.querySelector('textarea').value.slice(from, to)]);
  const type = ({ view }, from, insert, to = from) => view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, userEvent: 'input.type' });
  const mark = (id, from, to, more = {}) => ({ id, from, to, kind: 'comment', ...more });
  const drawn = (host) => [...host.querySelectorAll('[data-vera-part="mark"]')].map((each) => `${each.dataset.kind} ${each.textContent}`);
  const note = (host) => host.querySelector('[data-vera-part="mark-note"]');
  const press = (live, key, more = {}) => runScopeHandlers(live.view, new KeyboardEvent('keydown', { key, ...more }), 'editor');

  test(`${name}: a mark stays on its words, what is typed at its edges is outside, and a source's new list takes its old one's place alone`, () => {
    const { host, live } = open('one two three');
    assert.equal(setMarks(host, 'a', [mark('1', 4, 7)]), true);
    assert.equal(setMarks(host, 'b', [mark('1', 8, 13, { kind: 'spelling' })]), true);
    assert.deepEqual(drawn(host), ['comment two', 'spelling three']);
    type(live, 0, 'zero ');
    type(live, 9, '<');
    type(live, 13, '>');
    type(live, 11, '-');
    assert.deepEqual([words(host, 'a'), words(host, 'b')], [[['1', 't-wo']], [['1', 'three']]]);
    setMarks(host, 'a', []);
    assert.deepEqual([words(host, 'a'), words(host, 'b')], [[], [['1', 'three']]]);
  });

  test(`${name}: words taken out take their mark, undo brings it back, and the page hears both; not once it gave another list (CONTROL)`, () => {
    const { host, live, heard } = open('one two three');
    setMarks(host, 'a', [mark('1', 4, 7), mark('2', 8, 13)]);
    type(live, 4, '', 8);
    assert.deepEqual([words(host, 'a'), heard.splice(0).filter(([event]) => event === 'markschange')], [[['2', 'three']], [['markschange', { gone: [{ source: 'a', id: '1' }], back: [] }]]]);
    undo(live.view);
    assert.deepEqual([words(host, 'a'), heard.splice(0).filter(([event]) => event === 'markschange')], [[['1', 'two'], ['2', 'three']], [['markschange', { gone: [], back: [{ source: 'a', id: '1' }] }]]]);
    redo(live.view);
    assert.deepEqual(words(host, 'a'), [['2', 'three']]);
    setMarks(host, 'a', [mark('3', 4, 9)]);
    undo(live.view);
    assert.deepEqual(words(host, 'a'), [['3', 'three']], 'CONTROL');
  });

  test(`${name}: a list made from an older text is moved past what was written since, and a mark whose words changed is left out`, () => {
    const { host, live, field } = open('one two three');
    const read = field.value;
    type(live, 0, 'zero ');
    type(live, 10, '-');
    assert.equal(field.value, 'zero one t-wo three');
    setMarks(host, 'a', [mark('1', 0, 3), mark('2', 4, 7), mark('3', 8, 13)], { from: read });
    assert.deepEqual(words(host, 'a'), [['1', 'one'], ['3', 'three']]);
    /** Without it the places are the textarea's, also where the page wrote it a moment ago. */
    field.value = `new ${field.value}`;
    setMarks(host, 'a', [mark('4', 4, 8)]);
    live.adopt();
    assert.deepEqual(words(host, 'a'), [['4', 'zero']]);
    setMarks(host, 'a', [mark('5', -4, 3), mark('6', 7, 7), mark('7', 900, 999)]);
    assert.deepEqual(words(host, 'a'), [['5', 'new']], 'places outside the text, and none');
    setMarks(host, 'a', [mark('8', 0.9, 3.7), mark('9', NaN, 3), mark('10', 0, undefined)]);
    assert.deepEqual(words(host, 'a'), [['8', 'new']], 'a fraction is cut, and what is no number is left out');
  });

  test(`${name}: one extension given to two editors tells each page its own current mark (CONTROL: and not again where it is the same)`, () => {
    const mine = marks();
    const current = ({ heard }) => heard.splice(0).filter(([event]) => event === 'markcurrent').map(([, { marks: list }]) => list.map(({ id }) => id).join());
    const one = open('two one', mine);
    setMarks(one.host, 'a', [mark('1', 4, 7)]);
    assert.deepEqual(current(one), ['1']);
    const other = open('two one', mine);
    setMarks(other.host, 'a', [mark('1', 4, 7)]);
    assert.deepEqual(current(other), ['1']);
    setMarks(other.host, 'a', [mark('1', 4, 7)]);
    assert.deepEqual(current(other), [], 'CONTROL');
  });

  test(`${name}: a page that gives a new list as it hears markschange hears the true current mark last`, () => {
    const { host, live, heard } = open('one two three');
    setMarks(host, 'a', [mark('1', 4, 7), mark('2', 8, 13)]);
    live.view.dispatch({ selection: { anchor: 0 } });
    heard.length = 0;
    let given = 0;
    host.addEventListener('markschange', () => given++ === 0 && setMarks(host, 'a', []));
    live.view.dispatch({ changes: { from: 4, to: 8 }, selection: { anchor: 5 }, userEvent: 'delete' });
    const last = heard.filter(([event]) => event === 'markcurrent').at(-1);
    assert.deepEqual([given, marksOf(host, 'a'), last[1]], [1, [], { marks: [] }]);
    assert.deepEqual(heard.filter(([event]) => event === 'markcurrent').map(([, { marks: list }]) => list.length), [1, 0], 'CONTROL: the older one was heard, before');
  });

  test(`${name}: signs a command puts around a marked word leave the mark on it`, () => {
    const { host, field, live } = open('a word');
    setMarks(host, 'a', [mark('1', 2, 6)]);
    live.apply({ from: 2, to: 6, insert: '**word**', select: [4, 8] });
    assert.deepEqual([field.value, words(host, 'a')], ['a **word**', [['1', 'word']]]);
    live.apply({ from: 2, to: 10, insert: 'word', select: [2, 6] });
    assert.deepEqual([field.value, words(host, 'a')], ['a word', [['1', 'word']]]);
  });

  test(`${name}: F8 goes from mark to mark and around, with the note; a button of it tells the page where the mark is now`, () => {
    const { host, live, heard } = open('one two three');
    assert.equal(press(live, 'F8'), false, 'CONTROL: none');
    setMarks(host, 'a', [mark('1', 0, 3, { note: '<b>First</b>' }), mark('2', 8, 13, { note: 'Last', actions: [{ name: 'fix', label: 'Use "tree"' }] })]);
    const selected = () => live.view.state.sliceDoc(live.view.state.selection.main.from, live.view.state.selection.main.to);
    const seen = [];
    for (const shiftKey of [false, false, false, true]) {
      assert.equal(press(live, 'F8', { shiftKey }), true);
      seen.push([selected(), note(host).querySelector('p').textContent]);
    }
    assert.deepEqual(seen, [['one', '<b>First</b>'], ['three', 'Last'], ['one', '<b>First</b>'], ['three', 'Last']]);
    heard.length = 0;
    note(host).querySelector('button').click();
    assert.deepEqual(heard, [['markaction', { source: 'a', mark: mark('2', 8, 13, { note: 'Last', actions: [{ name: 'fix', label: 'Use "tree"' }] }), action: 'fix' }]]);
    assert.equal(note(host), null);
    assert.equal(replaceMark(host, 'a', '2', 'tree'), true);
    assert.equal(host.querySelector('textarea').value, 'one two tree');
    undo(live.view);
    assert.equal(host.querySelector('textarea').value, 'one two three', 'one step');
  });

  test(`${name}: the mark whose words were written over goes with them, back by undo and gone by redo, and the page hears it; another's on the same words stays`, () => {
    const { host, live, heard } = open('one tow three');
    setMarks(host, 'a', [mark('1', 4, 7), mark('2', 8, 13)]);
    setMarks(host, 'b', [mark('1', 4, 7)]);
    const told = () => heard.splice(0).filter(([event]) => event === 'markschange').map(([, detail]) => detail);
    const it = { source: 'a', id: '1' };
    assert.equal(replaceMark(host, 'a', '1', 'two'), true);
    assert.deepEqual([words(host, 'a'), words(host, 'b'), told()], [[['2', 'three']], [['1', 'two']], [{ gone: [it], back: [] }]]);
    undo(live.view);
    assert.deepEqual([words(host, 'a'), words(host, 'b'), told()], [[['1', 'tow'], ['2', 'three']], [['1', 'tow']], [{ gone: [], back: [it] }]]);
    redo(live.view);
    assert.deepEqual([words(host, 'a'), words(host, 'b'), told()], [[['2', 'three']], [['1', 'two']], [{ gone: [it], back: [] }]]);
    undo(live.view);
    assert.equal(replaceMark(host, 'a', '1', ''), true);
    assert.deepEqual(words(host, 'a'), [['2', 'three']], 'with no text at all');
    assert.equal(told().at(-1).gone.filter(({ source }) => source === 'a').length, 1, 'told once');
    assert.deepEqual([replaceMark(host, 'a', '2', 'three'), words(host, 'a')], [true, []], 'with the words that were there');
  });

  test(`${name}: a mark whose new words are refused stays`, () => {
    const { host } = open('one tow', [marks(), EditorState.changeFilter.of(() => false)]);
    setMarks(host, 'a', [mark('1', 4, 7)]);
    assert.deepEqual([replaceMark(host, 'a', '1', 'two'), words(host, 'a')], [false, [['1', 'tow']]]);
  });

  test(`${name}: Mod with the period goes to the note's button and Escape back; both are the page's where there is no note (CONTROL)`, () => {
    const { host, live } = open('one two');
    setMarks(host, 'a', [mark('1', 0, 3, { actions: [{ name: 'fix', label: 'Fix' }] })]);
    live.view.focus();
    live.view.dispatch({ selection: { anchor: 6 } });
    assert.deepEqual([press(live, '.', MOD), press(live, 'Escape')], [false, false], 'CONTROL');
    live.view.dispatch({ selection: { anchor: 1 } });
    assert.equal(press(live, '.', MOD), true);
    assert.equal(document.activeElement.textContent, 'Fix');
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(event);
    assert.deepEqual([event.defaultPrevented, note(host), live.view.hasFocus], [true, null, true]);
  });

  test(`${name}: the page hears which marks the caret is in, once for each change`, () => {
    const { host, live, heard } = open('one two three');
    live.view.dispatch({ selection: { anchor: 5 } });
    assert.deepEqual(heard, [], 'CONTROL: none');
    setMarks(host, 'a', [mark('1', 4, 7), mark('2', 5, 13)]);
    live.view.dispatch({ selection: { anchor: 6 } });
    live.view.dispatch({ selection: { anchor: 9 } });
    live.view.dispatch({ selection: { anchor: 0 } });
    assert.deepEqual(heard.map(([, { marks: list }]) => list.map(({ id }) => id).join()), ['1,2', '2', '']);
    assert.deepEqual([goToMark(host, 'a', '1'), goToMark(host, 'a', 'none')], [true, false]);
  });

  test(`${name}: with no plugin, before the live editor and after it nothing is there to mark`, () => {
    const { host, live } = open('one', []);
    assert.deepEqual([setMarks(host, 'a', [mark('1', 0, 3)]), marksOf(host, 'a'), goToMark(host, 'a', '1'), replaceMark(host, 'a', '1', 'x')], [false, [], false, false]);
    live.release();
    assert.equal(setMarks(host, 'a', []), false);
  });
}
