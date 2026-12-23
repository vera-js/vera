/**
 * **A value the page writes on the textarea while the live editor is in its place**, in jsdom, from source, in both editors that share the field
 * editor: the page's words and the typed ones are both kept, and each is an undo step of its own. Real keys are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { ODD } from './browser/odd-texts.js';

const at = (path) => new URL(path, import.meta.url).href;
const SOURCES = { '@verajs/components-utils': at('../packages/components-utils/src/index.ts'), '@verajs/field-editor': at('../packages/field-editor/src/index.ts'), '@verajs/shared-utils': at('../packages/shared-utils/src/index.ts') };
/** The sources name each other as the build writes them, and the helpers by the name the build inlines. */
registerHooks({
  resolve: (specifier, context, next) => next(SOURCES[specifier] ?? (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier), context),
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { redo, undo } = await import('@codemirror/commands');
const { EditorState } = await import('@codemirror/state');
const { EditorView } = await import('@codemirror/view');
const LIVES = {
  markdown: (await import(at('../packages/components/markdown-editor/src/live/live.ts'))).createLive,
  code: (await import(at('../packages/components/code-editor/src/live/live.ts'))).createLive,
};

let live;
afterEach(() => {
  live?.release();
  live = undefined;
});
const open = (kind, text, extensions = []) => {
  document.body.innerHTML = '<textarea></textarea><button></button>';
  const field = document.querySelector('textarea');
  field.value = text;
  const told = { input: 0, change: 0, moves: [] };
  field.addEventListener('input', () => told.input++);
  field.addEventListener('change', () => told.change++);
  const no = () => false;
  live = LIVES[kind]({ field, label: 'Text', symbols: 'caret', rules: null, shown: { numbers: false, folding: false, wrap: false }, onKeyDown: no, onPaste: no, onDrop: no, onMove: () => live && told.moves.push(doc()), extensions });
  field.after(live.view.dom);
  return { field, told };
};
const doc = () => live.view.state.doc.toString();
const type = (from, insert, to = from) => live.view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, userEvent: 'input.type' });
const settled = () => new Promise((resolve) => setImmediate(resolve));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** The focus as a person moves it: the editor hears of it a moment later. */
const enter = async () => {
  live.view.focus();
  await pause(30);
};
const leave = async () => {
  document.querySelector('button').focus();
  await pause(30);
};

for (const kind of Object.keys(LIVES)) {
  test(`${kind}: undo goes on in the next editor over the same textarea, as after a move to another window (CONTROL: not over another text)`, () => {
    const { field } = open(kind, 'one');
    const again = () => {
      live.release();
      const no = () => false;
      live = LIVES[kind]({ field, label: 'Text', symbols: 'caret', rules: null, shown: { numbers: false, folding: false, wrap: false }, onKeyDown: no, onPaste: no, onDrop: no, onMove: () => {} });
      field.after(live.view.dom);
    };
    type(3, ' two');
    again();
    assert.deepEqual([doc(), live.state.from], ['one two', 7]);
    undo(live.view);
    assert.deepEqual([doc(), field.value], ['one', 'one']);
    again();
    redo(live.view);
    assert.deepEqual([doc(), field.value], ['one two', 'one two'], 'and redo');
    live.release();
    field.value = 'another';
    again();
    assert.deepEqual([undo(live.view), doc()], [false, 'another'], 'CONTROL');
    type(7, '!');
    live.set('');
    again();
    assert.deepEqual([undo(live.view), doc()], [false, ''], 'cleared for the next entry, the last one stays gone');
  });

  test(`${kind}: what the page wrote and the letter typed after it are both kept, told once as input (CONTROL: a letter alone)`, async () => {
    const { field, told } = open(kind, 'hello');
    type(5, '!');
    assert.deepEqual([field.value, told.input], ['hello!', 1], 'CONTROL');
    field.value = 'hello! by the page';
    type(0, 'X');
    assert.deepEqual([field.value, told.input], ['Xhello! by the page', 2], 'on the textarea at once');
    await settled();
    assert.deepEqual([doc(), field.value, told.input], ['Xhello! by the page', 'Xhello! by the page', 2]);
    assert.equal(live.state.from, 1, 'the caret is after the letter');
    for (const [page, from, want] of [['other', 2, 'otherZ'], ['', 2, 'Z'], ['a\r\nb', 0, 'Za\nb'], ['HeLlO', 2, 'HeZLlO'], ['HEL-LO', 1, 'HZEL-LO']]) {
      live.set('hello');
      field.value = page;
      type(from, 'Z');
      await settled();
      assert.deepEqual([doc(), field.value], [want, want], JSON.stringify(page));
    }
  });

  test(`${kind}: a text that arrives in an empty editor nobody wrote in is no undo step, and what is typed after it is (CONTROL: over a text, or after a letter, it is one)`, async () => {
    const arrive = (field, text) => {
      field.value = text;
      live.adopt();
    };
    const { field, told } = open(kind, '');
    arrive(field, 'fetched');
    assert.deepEqual([doc(), undo(live.view), doc(), field.value, told.input], ['fetched', false, 'fetched', 'fetched', 0]);
    type(7, '!');
    assert.deepEqual([undo(live.view), field.value, undo(live.view)], [true, 'fetched', false]);
    arrive(field, 'by a script');
    assert.deepEqual([undo(live.view), field.value], [true, 'fetched'], 'CONTROL: over a text');
    live.release();
    const { field: next } = open(kind, '');
    type(0, 'a');
    undo(live.view);
    arrive(next, 'fetched');
    assert.deepEqual([undo(live.view), next.value], [true, ''], 'CONTROL: after a letter, taken back too');
  });

  test(`${kind}: undo takes back the page's change and the letter one at a time, and redo brings each back`, async () => {
    const { field } = open(kind, 'hello');
    field.value = 'hello world';
    type(0, 'X');
    await settled();
    const texts = [doc()];
    for (const step of [undo, undo, redo, redo]) {
      step(live.view);
      texts.push(doc());
      assert.equal(field.value, doc());
    }
    assert.deepEqual(texts, ['Xhello world', 'Xhello', 'hello', 'Xhello', 'Xhello world']);
  });

  test(`${kind}: receive puts two far edits in with the caret between them in its place, tells no input, and is one undo step`, async () => {
    const { field, told } = open(kind, 'one\ntwo\nthree');
    live.view.dispatch({ selection: { anchor: 6 } });
    assert.deepEqual(await live.receive('ONE\r\ntwo\r\nthree!'), { taken: true });
    assert.deepEqual([field.value, doc(), live.view.state.selection.main.head, told.input], ['ONE\ntwo\nthree!', 'ONE\ntwo\nthree!', 6, 0]);
    type(6, '-');
    assert.deepEqual([undo(live.view), field.value], [true, 'ONE\ntwo\nthree!'], 'the letter');
    assert.deepEqual([undo(live.view), field.value], [true, 'one\ntwo\nthree'], 'both edits');
    assert.deepEqual([redo(live.view), field.value], [true, 'ONE\ntwo\nthree!']);
  });

  test(`${kind}: receive keeps what was typed since the text it was made from, and writes nothing where both changed one line`, async () => {
    const base = 'one\ntwo\nthree';
    const { field } = open(kind, base);
    type(3, ' typed');
    assert.deepEqual(await live.receive('one\ntwo\nthree more', { from: base }), { taken: true });
    assert.equal(field.value, 'one typed\ntwo\nthree more');
    /** The page's own write, not taken in yet, is part of the text as it is. */
    field.value = 'one typed\ntwo by the page\nthree more';
    const now = field.value;
    assert.deepEqual(await live.receive('ONE\ntwo\nthree', { from: base }), { taken: false, now, clashes: [{ from: 0, to: 9 }] });
    assert.deepEqual([field.value, doc()], [now, now]);
    assert.deepEqual(await live.receive('ONE\ntwo by the page\nthree more', { from: now }), { taken: true }, 'CONTROL: made from the text as it is');
    assert.equal(field.value, 'ONE\ntwo by the page\nthree more');
  });

  test(`${kind}: with undo: false the person's undo takes back their own words and leaves the received ones`, async () => {
    const { field } = open(kind, 'one\ntwo');
    type(3, ' typed');
    await live.receive('one typed\ntwo more', { undo: false });
    assert.deepEqual([undo(live.view), field.value, undo(live.view)], [true, 'one\ntwo more', false]);
  });

  test(`${kind}: receive goes past a maxlength and a plugin's filter, as a value a script writes does, and into an empty editor as no undo step`, async () => {
    const { field } = open(kind, '', EditorState.changeFilter.of(() => false));
    field.maxLength = 3;
    live.follow();
    assert.deepEqual(await live.receive('fetched'), { taken: true });
    assert.deepEqual([field.value, doc(), undo(live.view)], ['fetched', 'fetched', false]);
  });

  test(`${kind}: receive waits for a composition's end, and for one released meanwhile it is the textarea that takes it`, async () => {
    const { field } = open(kind, 'one\ntwo');
    let composing = true;
    Object.defineProperty(live.view, 'composing', { configurable: true, get: () => composing });
    let answer;
    const asked = live.receive('one\ntwo more').then((got) => (answer = got));
    await pause(150);
    assert.deepEqual([answer, field.value], [undefined, 'one\ntwo'], 'CONTROL: still composing');
    composing = false;
    await asked;
    assert.deepEqual([answer, field.value], [{ taken: true }, 'one\ntwo more']);
    composing = true;
    const late = live.receive('another', { from: 'an older one' });
    live.release();
    composing = false;
    assert.deepEqual([await late, field.value], [{ taken: false, now: 'one\ntwo more', clashes: [{ from: 0, to: 12 }] }, 'one\ntwo more']);
  });

  test(`${kind}: a composition is not broken by it: the textarea has both at each change, the editor after its end`, async () => {
    const { field, told } = open(kind, 'hello');
    let composing = true;
    Object.defineProperty(live.view, 'composing', { configurable: true, get: () => composing });
    field.value = 'hello world';
    type(0, 'k');
    await settled();
    assert.deepEqual([field.value, doc()], ['khello world', 'khello']);
    type(0, 'ka', 1);
    assert.deepEqual([field.value, doc()], ['kahello world', 'kahello'], 'the second change');
    field.value = 'kahello world, again';
    type(0, 'か', 2);
    await pause(250);
    assert.deepEqual([field.value, doc()], ['かhello world, again', 'かhello'], 'CONTROL: still composing');
    composing = false;
    await pause(300);
    assert.deepEqual([field.value, doc(), told.input], ['かhello world, again', 'かhello world, again', 3]);
  });

  test(`${kind}: a page that rewrites the value in its own input listener: all in capitals, and a letter refused`, async () => {
    const { field, told } = open(kind, 'ab');
    field.addEventListener('input', () => (field.value = field.value.toUpperCase()));
    type(1, 'x');
    type(2, 'y');
    await settled();
    type(3, 'z');
    await settled();
    assert.deepEqual([doc(), field.value, live.state.from, told.input], ['AXYZB', 'AXYZB', 4, 3]);

    const refused = open(kind, 'ab');
    refused.field.addEventListener('input', () => (refused.field.value = refused.field.value.replace(/\d/g, '')));
    type(1, '1');
    type(2, 'x');
    await settled();
    type(2, '2');
    await settled();
    assert.deepEqual([doc(), refused.field.value, refused.told.input], ['axb', 'axb', 3]);
  });

  test(`${kind}: a listener that writes the value and then asks for the selection has both, and is told once a letter`, async () => {
    const { field, told } = open(kind, 'ab');
    const asked = [];
    field.addEventListener('input', () => {
      field.value = `${field.value.toUpperCase()}.`;
      /** What the element does before it answers a place in the text. */
      live.adopt();
      asked.push([doc(), live.state.from]);
    });
    type(1, 'x');
    type(2, 'y');
    await settled();
    assert.deepEqual(asked, [['AXB.', 2], ['AXYB..', 3]]);
    assert.deepEqual([doc(), field.value, live.state.from, told.input], ['AXYB..', 'AXYB..', 3, 2]);
  });

  test(`${kind}: change is told for the person's own words, not for the page's`, async () => {
    const { field, told } = open(kind, 'hello');
    await enter();
    field.value = 'by the page';
    await leave();
    assert.deepEqual([told.change, doc()], [0, 'by the page'], 'seen as focus leaves');
    await enter();
    type(0, 'X');
    field.value += ', again';
    await leave();
    assert.deepEqual([told.change, doc()], [1, 'Xby the page, again'], 'CONTROL: the letter is');
    await enter();
    await leave();
    assert.equal(told.change, 1);
  });

  test(`${kind}: a listener in the editor hears the texts in their order, and the last move is of the final one`, async () => {
    const heard = [];
    const { field, told } = open(kind, 'hello', EditorView.updateListener.of(({ docChanged, state }) => docChanged && heard.push([state.doc.toString(), field.value])));
    field.value = 'hello world';
    type(0, 'X');
    await settled();
    /** It is before the field editor's own, so the textarea has the page's words alone as it hears the letter. */
    assert.deepEqual(heard, [['Xhello', 'hello world'], ['Xhello world', 'Xhello world']]);
    assert.equal(told.moves.at(-1), 'Xhello world');
  });

  test(`${kind}: a command in the same task as the page's write is given both`, () => {
    const { field } = open(kind, 'hello');
    field.value = 'hello world';
    type(0, 'X');
    live.adopt();
    assert.equal(live.state.text, 'Xhello world');
    assert.equal(live.apply({ from: 12, to: 12, insert: '!', select: [13, 13] }), true);
    assert.deepEqual([field.value, doc()], ['Xhello world!', 'Xhello world!']);
  });

  test(`${kind}: no filter of a plugin's refuses what the textarea has already (CONTROL: it refuses a letter)`, () => {
    const { field } = open(kind, 'hello', EditorState.changeFilter.of(() => false));
    type(0, 'X');
    assert.equal(doc(), 'hello', 'CONTROL');
    field.value = 'by the page';
    live.adopt();
    assert.equal(doc(), 'by the page');
  });

  test(`${kind}: released before the editor has taken it in, the textarea keeps both, and the caret its place`, async () => {
    const { field } = open(kind, 'hello');
    field.value = 'by the page: hello';
    type(5, 'X');
    live.release();
    live = undefined;
    await settled();
    assert.deepEqual([field.value, field.selectionStart], ['by the page: helloX', 19]);
  });

  test(`${kind}: odd files are left as the textarea holds them, opened, after a letter, and after a script's write and a letter`, async () => {
    const texts = Object.entries(ODD);
    assert.equal(texts.length, 39, 'CONTROL');
    for (const [index, [name, text]] of texts.entries()) {
      const { field } = open(kind, text);
      const held = field.value;
      assert.equal(doc(), held, `${name}: opened`);
      live.adopt();
      assert.equal(field.value, held, `${name}: untouched`);
      type(held.length, 'X');
      assert.deepEqual([field.value, doc()], [`${held}X`, `${held}X`], `${name}: a letter`);
      field.value = `${text}X by the page`;
      type(0, 'Y');
      await settled();
      assert.deepEqual([field.value, doc()], [`Y${held}X by the page`, `Y${held}X by the page`], `${name}: a script and a letter`);
      const [nextName, next] = texts[(index + 1) % texts.length];
      field.value = next;
      const other = field.value;
      type(0, 'Z');
      await settled();
      assert.deepEqual([field.value, doc()], [`Z${other}`, `Z${other}`], `${name}, then ${nextName}`);
      live.release();
      live = undefined;
    }
  });
}
