/**
 * **The textarea and the live editor changing places, in jsdom, from source**: when it is loaded, what a failed load leaves, what the unseen
 * textarea keeps doing for its form, and everything given back. Where the engine puts focus and its message is the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const at = (path) => new URL(path, import.meta.url).href;
const LIVE = '@vera-components/markdown-editor/live';
/** What the next load answers: the module, or a throw of one that is not there. */
let broken = false;
let loads = 0;
registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@vera-components/markdown-editor/cells') return next(new URL('../packages/components/markdown-editor/src/cells/cells.ts', import.meta.url).href, context);
    if (specifier === '@verajs/components-utils') return next(at('../packages/components-utils/src/index.ts'), context);
    if (specifier === '@verajs/field-editor') return next(at('../packages/field-editor/src/index.ts'), context);
    if (specifier === '@verajs/shared-utils') return next(at('../packages/shared-utils/src/index.ts'), context);
    if (specifier === '@vera-components/markdown-editor/unseen') return next(at('../packages/components/markdown-editor/src/unseen/unseen.ts'), context);
    if (specifier === LIVE) {
      loads++;
      if (broken) throw new Error('not there');
      return next(at('../packages/components/markdown-editor/src/live/live.ts'), context);
    }
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
  /** The table's entry comes when the row about it says so. */
  load: (url, context, next) => {
    const loaded = next(url, context);
    return url.endsWith('/cells/cells.ts') ? { ...loaded, source: `await globalThis.cellsMayCome;\n${loaded.source}` } : loaded;
  },
});
let letCells;
globalThis.cellsMayCome = new Promise((resolve) => (letCells = resolve));
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'Window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** jsdom has no layout and no IntersectionObserver: this one is told by the row. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
let show;
win.IntersectionObserver = class {
  constructor(tell) {
    show = (isIntersecting) => tell([{ isIntersecting }]);
  }
  observe() {}
  disconnect() {}
};

const { swapping } = await import(at('../packages/components/markdown-editor/src/markdown-editor/swap.ts'));

const { hasTable } = await import(at('../packages/components/markdown-editor/src/unseen/tables.ts'));

let host;
let field;
let swap;
let failures;
const open = (attributes = {}, extensions = async () => []) => {
  swap?.release();
  document.body.innerHTML = '<form><label for="f">Text</label><vera-x><textarea id="f" required style="color: red;"></textarea></vera-x><button>Send</button></form>';
  [host, field] = [document.querySelector('vera-x'), document.querySelector('textarea')];
  field.defaultValue = 'one';
  for (const [name, value] of Object.entries(attributes)) host.setAttribute(name, value);
  failures = [];
  const no = () => false;
  swap = swapping(host, field, '', { eager: attributes.load === 'eager', onKeyDown: no, onPaste: no, onDrop: no, onMove: () => {}, extensions, failed: (error) => failures.push(String(error)) });
};
const editor = () => host.querySelector('[data-vera-part="editor"]');
const turn = () => new Promise((resolve) => setTimeout(resolve, 20));

test('a load that fails leaves the textarea as it was, is told once and not asked again', async () => {
  broken = true;
  open();
  const before = host.innerHTML;
  assert.deepEqual([await swap.load(), await swap.load()], [false, false]);
  broken = false;
  assert.deepEqual([failures.length, swap.live, host.innerHTML], [1, null, before]);
  assert.match(failures[0], /not there/);
});

test('a start that fails half way leaves the textarea as it was, and no editor (CONTROL: the next one starts)', async () => {
  open();
  const before = host.innerHTML;
  const after = field.after;
  field.after = function (...nodes) {
    after.apply(this, nodes);
    throw new Error('half way');
  };
  assert.deepEqual([await swap.load(), swap.live, editor(), host.innerHTML, failures], [false, null, null, before, ['Error: half way']]);
  /** What the page writes from then on is the page's. */
  field.style.cssText = 'opacity: 0.5;';
  field.setAttribute('tabindex', '3');
  swap.release();
  assert.deepEqual([field.style.cssText, field.getAttribute('tabindex')], ['opacity: 0.5;', '3']);
  open();
  assert.deepEqual([await swap.load(), editor() !== null], [true, true]);
});

test('a load that fails after the release is told to nobody', async () => {
  broken = true;
  open();
  const late = swap.load();
  swap.release();
  swap = undefined;
  assert.equal(await late, false);
  broken = false;
  assert.deepEqual(failures, []);
});

test('an editor that throws as it starts leaves the textarea as it was, and is told once (CONTROL: the next one starts)', async () => {
  open();
  const before = host.innerHTML;
  /** The first thing the live module reads of its textarea. */
  Object.defineProperty(field, 'matches', { configurable: true, value: () => { throw new Error('as it starts'); } });
  assert.deepEqual([await swap.load(), await swap.load()], [false, false]);
  assert.deepEqual([failures.length, swap.live, host.innerHTML], [1, null, before]);
  assert.match(failures[0], /as it starts/);
  open();
  assert.equal(await swap.load(), true, 'CONTROL');
});

test("the plugins' extensions are asked once, as it loads, and are in the editor; one that throws leaves the textarea", async () => {
  const { EditorState } = await import('@codemirror/state');
  let asked = 0;
  open({}, async () => {
    asked++;
    return [[], EditorState.tabSize.of(7)];
  });
  assert.equal(asked, 0, 'CONTROL: not before');
  assert.deepEqual([await swap.load(), await swap.load()], [true, true]);
  assert.deepEqual([asked, swap.live.view.state.tabSize], [1, 7]);
  open({}, async () => {
    throw new Error('of a plugin');
  });
  const before = host.innerHTML;
  assert.deepEqual([await swap.load(), swap.live, host.innerHTML, failures.length], [false, null, before, 1]);
  assert.match(failures[0], /of a plugin/);
});

test('nothing is loaded until it is near: in view, pointed at, focused, or load="eager" (CONTROL: out of view it is not)', async () => {
  for (const [name, near, attributes = {}] of [
    ['view', () => show(true)],
    ['pointer', () => host.dispatchEvent(new win.Event('pointerover'))],
    ['focus', () => field.focus()],
    ['eager', () => {}, { load: 'eager' }],
  ]) {
    open(attributes);
    if (name !== 'eager') {
      show(false);
      await turn();
      assert.equal(editor(), null, `CONTROL: ${name}`);
    }
    near();
    await turn();
    assert.ok(editor(), name);
  }
  assert.ok(loads > 0, 'CONTROL: it was asked for by its own name');
});

test('the textarea is laid out but unseen, out of the Tab order, and all of it is given back', async () => {
  open();
  const before = field.getAttribute('style');
  await swap.load();
  assert.deepEqual(['position', 'opacity', 'pointer-events'].map((name) => field.style.getPropertyValue(name)), ['absolute', '0', 'none']);
  assert.deepEqual([field.hidden, field.tabIndex, field.getAttribute('aria-hidden')], [false, -1, 'true']);
  assert.equal(editor().querySelector('[role="textbox"]').getAttribute('aria-label'), 'Text');
  swap.release();
  assert.deepEqual([editor(), field.getAttribute('style'), field.getAttribute('tabindex'), field.getAttribute('aria-hidden')], [null, before, null, null]);
  swap = undefined;
});

test('a fieldset around it, at any depth, turns the editor off and on (CONTROL: it was on)', async () => {
  open();
  const [outer, inner] = [document.createElement('fieldset'), document.createElement('fieldset')];
  host.before(outer);
  outer.append(inner);
  inner.append(host);
  await swap.load();
  const content = editor().querySelector('[role="textbox"]');
  const on = () => [content.getAttribute('contenteditable'), content.getAttribute('aria-disabled'), swap.live.view.state.readOnly];
  assert.deepEqual(on(), ['true', null, false], 'CONTROL');
  for (const set of [outer, inner]) {
    set.disabled = true;
    await turn();
    assert.deepEqual(on(), ['false', 'true', true], set === outer ? 'outer' : 'inner');
    set.disabled = false;
    await turn();
    assert.deepEqual(on(), ['true', null, false], 'on again');
  }
});

test('a value the page writes just before it submits is in the editor, for whatever form the textarea is in by then', async () => {
  open();
  await swap.load();
  const other = document.body.appendChild(document.createElement('form'));
  other.id = 'other';
  field.setAttribute('form', 'other');
  other.addEventListener('submit', (event) => event.preventDefault());
  field.value = 'by the page';
  document.querySelector('form').dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(swap.live.state.text, 'one', "CONTROL: another form's submit is not its");
  other.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(swap.live.state.text, 'by the page');
});

test('focus that comes to the textarea goes on to the editor; after an invalid it stays, and a key passes it on', async () => {
  open();
  await swap.load();
  const content = editor().querySelector('[role="textbox"]');
  field.focus();
  assert.equal(document.activeElement === content, true, 'passed on');
  content.blur();
  field.dispatchEvent(new win.Event('invalid', { cancelable: true }));
  field.focus();
  assert.deepEqual([document.activeElement === field, field.getAttribute('aria-hidden')], [true, null], 'the message is there to be read');
  field.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'a', bubbles: true }));
  assert.deepEqual([document.activeElement === content, field.getAttribute('aria-hidden')], [true, 'true']);
  await turn();
  content.blur();
  field.focus();
  assert.equal(document.activeElement === content, true, 'CONTROL: a task after the invalid it is passed on again');
});

test('a reset is followed, and symbols is read again when it changes', async () => {
  open();
  await swap.load();
  swap.live.set('two');
  document.querySelector('form').reset();
  await turn();
  assert.equal(swap.live.state.text, 'one');
  const signs = () => editor().textContent;
  swap.live.set('a **b** c');
  const hidden = signs();
  host.setAttribute('symbols', '');
  await turn();
  assert.notEqual(signs(), hidden);
  assert.match(signs(), /\*\*b\*\*/);
});

test('symbols="never" brings its rules, at once or later, and any other value takes them away', async () => {
  open();
  host.setAttribute('symbols', 'never');
  await swap.load();
  /** The key's own work: with the rules a letter goes, and with the signs in sight a sign. */
  const backspace = () => {
    swap.live.set('a **bc** d');
    const { view } = swap.live;
    view.dispatch({ selection: { anchor: 8 } });
    view.dispatch({ changes: { from: 7, to: 8 }, userEvent: 'delete.backward' });
    return swap.live.state.text;
  };
  assert.equal(backspace(), 'a **b** d');
  for (const [value, want] of [['', 'a **bc* d'], ['never', 'a **b** d'], [null, 'a **bc* d']]) {
    if (value === null) host.removeAttribute('symbols');
    else host.setAttribute('symbols', value);
    await turn();
    await turn();
    assert.equal(backspace(), want, String(value));
  }
});

test("a table's entry is there before the editor is drawn; one that is slow holds nothing up for long, and is drawn when it comes", async () => {
  const drawn = () => [editor()?.querySelector('[role="table"]') != null, editor()?.querySelector('table') != null];
  const opened = async (text) => {
    open({ symbols: 'never' });
    field.value = text;
    const from = performance.now();
    await swap.load();
    /** What an import that is there already takes: no frame of the page comes between. */
    await new Promise((resolve) => setTimeout(resolve, 0));
    return performance.now() - from;
  };
  const TEXT = 'a\n\n| b | c |\n| - | - |\n| d | e |';
  /** Held for the first import alone, which every later one shares. */
  const took = await opened(TEXT);
  assert.deepEqual(drawn(), [false, true], 'the way without it, meanwhile');
  assert.ok(took >= 290 && took < 1500, `it waited ${took} ms`);
  letCells();
  for (let i = 0; i < 100 && !drawn()[0]; i++) await turn();
  assert.deepEqual(drawn(), [true, false], 'and drawn when it came');
  assert.ok((await opened(TEXT)) < 290);
  assert.deepEqual(drawn(), [true, false], 'at once');
  await opened('a | b\n\nc');
  assert.deepEqual(drawn(), [false, false], 'CONTROL: no table');
});

test('whether a text has a table is asked in the time its length takes', () => {
  for (const [text, want] of [
    ['a | b\n- | -', true],
    ['x\n\n| a |\n|---|\n', true],
    ['a | b\n\n- | -', false],
    ['a\n---\nb | c', false],
    ['---\n| a |', false],
  ])
    assert.equal(hasTable(text), want, JSON.stringify(text));
  const from = performance.now();
  for (const row of ['|', '-', '| ', '- |']) assert.equal(hasTable(`${row.repeat(40000)}\nx\n${row.repeat(40000)}x`), false);
  /** It took 2,400 ms for one of these by a pattern over both lines. */
  assert.ok(performance.now() - from < 500, `${performance.now() - from} ms`);
});

test('a composition in the textarea is waited out, and one released meanwhile brings no editor', async () => {
  open();
  field.dispatchEvent(new win.Event('compositionstart'));
  const loaded = swap.load();
  await turn();
  assert.equal(editor(), null, 'not while it is written');
  field.dispatchEvent(new win.Event('compositionend'));
  assert.deepEqual([await loaded, editor() !== null], [true, true], 'CONTROL');
  open();
  field.dispatchEvent(new win.Event('compositionstart'));
  const late = swap.load();
  await turn();
  swap.release();
  swap = undefined;
  assert.deepEqual([await late, editor()], [false, null]);
});
