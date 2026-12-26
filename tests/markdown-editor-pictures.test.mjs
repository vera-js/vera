/**
 * **The pictures of a text, drawn in it** (`./pictures`), in jsdom, from source, in the element itself: which are drawn, when their text is in sight, a press, and what
 * fails. jsdom loads no picture, so the two answers are given here; the real ones are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const at = (path) => new URL(path, import.meta.url).href;
const EDITOR = '../packages/components/markdown-editor/src/';
registerHooks({
  resolve: (specifier, context, next) => {
    const own = /^@verajs\/([\w-]+)$/.exec(specifier)?.[1];
    if (own !== undefined) return next(at(`../packages/${own}/src/index.ts`), context);
    if (specifier === '@vera-components/markdown-editor/live') return next(at(`${EDITOR}live/live.ts`), context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'Window', 'document', 'customElements', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { ensureSyntaxTree } = await import('@codemirror/language');
const { EditorView } = await import('@codemirror/view');
await import(at(`${EDITOR}register.ts`));
const { pictures } = await import(at(`${EDITOR}pictures/pictures.ts`));

let boxes = [];
afterEach(() => {
  for (const box of boxes) box.remove();
  boxes = [];
});
const open = async (text, options, attributes = {}) => {
  const box = document.body.appendChild(document.createElement('div'));
  boxes.push(box);
  const host = document.createElement('vera-markdown-editor');
  for (const [name, value] of Object.entries(attributes)) host.setAttribute(name, value);
  const field = host.appendChild(document.createElement('textarea'));
  field.setAttribute('aria-label', 'Text');
  field.value = text;
  host.plugins = [pictures(options)];
  box.append(host);
  assert.equal(await host.ready(), true, 'CONTROL: the live editor is there');
  const view = EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
  ensureSyntaxTree(view.state, text.length, 1000);
  view.dispatch({ selection: { anchor: 0 } });
  const drawn = () => [...host.querySelectorAll('[data-vera-part="picture"]')];
  /** What is seen: a picture is its address in braces. */
  const seen = () => {
    const copy = view.contentDOM.cloneNode(true);
    /** CodeMirror puts an empty picture at each side of what it draws. */
    for (const each of copy.querySelectorAll('.cm-widgetBuffer')) each.remove();
    for (const picture of copy.querySelectorAll('img')) picture.replaceWith(`{${picture.getAttribute('src')}}`);
    return [...copy.querySelectorAll('.cm-line')].map((line) => line.textContent).join('\n');
  };
  return { box, host, field, view, drawn, seen, put: (from, to = from) => view.dispatch({ selection: { anchor: from, head: to } }) };
};
const TEXT = 'a ![b](/c "d") e';

test('it stands in place of its text, and with the caret in that, behind it; the text is never changed', async () => {
  const one = await open(TEXT);
  assert.equal(one.seen(), 'a {/c} e');
  const [img] = one.drawn()[0].children;
  assert.deepEqual([img.alt, img.title], ['b', 'd']);
  one.view.focus();
  await new Promise((resolve) => setTimeout(resolve, 20));
  for (const [at, want] of [[1, 'a {/c} e'], [2, 'a ![b](/c "d"){/c} e'], [8, 'a ![b](/c "d"){/c} e'], [14, 'a ![b](/c "d"){/c} e'], [15, 'a {/c} e']]) {
    one.put(at);
    assert.equal(one.seen(), want, `the caret at ${at}`);
  }
  assert.equal(one.field.value, TEXT);
  assert.equal((await open(TEXT, {}, { symbols: '' })).seen(), 'a ![b](/c "d"){/c} e', 'with symbols its text is always there');
});

test('Backspace right behind a picture and Delete right before it take it whole, as one step, where its signs are never seen; where they are in sight they take a letter', async () => {
  const { runScopeHandlers } = await import('@codemirror/view');
  const { undo } = await import('@codemirror/commands');
  const press = (view, key) => runScopeHandlers(view, new win.KeyboardEvent('keydown', { key }), 'editor');
  const end = TEXT.indexOf(' e');
  for (const [key, at, want, attributes = {}] of [
    ['Backspace', end, 'a ![b](/c "d" e'],
    ['Delete', 2, 'a [b](/c "d") e'],
    ['Backspace', end, 'a  e', { symbols: 'never' }],
    ['Delete', 2, 'a  e', { symbols: 'never' }],
    ['Backspace', end + 1, 'a ![b](/c "d")e', { symbols: 'never' }],
    ['Backspace', end, 'a ![b](/c "d" e', { symbols: '' }],
  ]) {
    const one = await open(TEXT, {}, attributes);
    one.view.focus();
    one.put(at);
    assert.equal(press(one.view, key), true, 'CONTROL: the key is taken');
    assert.equal(one.field.value, want, `${key} at ${at} ${JSON.stringify(attributes)}`);
    undo(one.view);
    assert.equal(one.field.value, TEXT, 'one step back');
  }
  const locked = await open(TEXT, {}, { symbols: 'never' });
  locked.field.readOnly = true;
  await new Promise((resolve) => setTimeout(resolve, 0));
  locked.put(end);
  press(locked.view, 'Backspace');
  assert.equal(locked.field.value, TEXT, 'a read-only text stays');
});

test('only a picture with an address of its own is one: not a link, code, a list of addresses or one over two lines', async () => {
  const none = ['[b](/c)', '`![b](/c)`', '    ![b](/c)', '![b][1]\n\n[1]: /c', '![b\nx](/c)', '![b]()', '\\![b](/c)'];
  for (const text of none) assert.equal((await open(text)).drawn().length, 0, text);
  assert.equal((await open('![b](/c) [![x](</y z>)](/l)\n\n- ![q](/r\\_&amp;s)')).seen(), '{/c} {/y z}\n\n- {/r_&s}', 'CONTROL');
});

test('the page says what is loaded for an address, and null leaves the text', async () => {
  const one = await open('![b](c.png) ![b](https://other.example/d)', { address: (written) => (written.startsWith('https:') ? null : `/base/${written}`) });
  assert.equal(one.seen(), '{/base/c.png} ![b](https://other.example/d)');
});

/** The errors nobody caught while `act` runs. The runner's own listener would fail the row. */
const uncaughtIn = async (act) => {
  const errors = [];
  const hear = (error) => errors.push(error.message);
  const others = process.listeners('unhandledRejection');
  process.removeAllListeners('unhandledRejection');
  process.on('unhandledRejection', hear);
  try {
    await act();
    await new Promise((resolve) => setTimeout(resolve, 5));
  } finally {
    process.off('unhandledRejection', hear);
    for (const each of others) process.on('unhandledRejection', each);
  }
  return errors;
};

test('where the page\'s function throws for one address, that one stays text, the others are drawn, opened and typed, and the error is told once', async () => {
  const asked = [];
  const address = (written) => {
    asked.push(written);
    return new URL(written, 'https://my.site/posts/').href;
  };
  const errors = await uncaughtIn(async () => {
    const opened = await open('![a](http://) ![b](c.png)', { address });
    assert.equal(opened.seen(), '![a](http://) {https://my.site/posts/c.png}');
    asked.length = 0;
    type(opened.view, 0, 'y ');
    assert.equal(opened.seen(), 'y ![a](http://) {https://my.site/posts/c.png}');
    assert.ok(asked.includes('http://'), 'CONTROL: it is asked again');
    const typed = await open('x ![a]() ![b](c.png)', { address });
    typed.view.focus();
    type(typed.view, 7, 'http://');
    typed.put(0);
    assert.equal(typed.seen(), 'x ![a](http://) {https://my.site/posts/c.png}');
    type(typed.view, 14, 'd.example/e');
    typed.put(0);
    assert.equal(typed.seen(), 'x {http://d.example/e} {https://my.site/posts/c.png}');
  });
  assert.deepEqual(errors, Array(errors.length).fill('Invalid URL'));
  /** Two editors, each once; and `http:/` in the typed one where the engine takes that for none. */
  assert.ok(errors.length === new Set(asked.filter((written) => !URL.canParse(written, 'https://my.site/posts/'))).size + 1, String(errors.length));
});

test('a press selects the whole of it, in its place and behind its text, where it stands by then', async () => {
  const one = await open(TEXT);
  one.view.dispatch({ changes: { from: 0, insert: 'xx' } });
  const press = () => one.drawn()[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  for (let i = 0; i < 2; i++) {
    assert.equal(press(), false, 'the engine puts no caret of its own');
    const { from, to } = one.view.state.selection.main;
    assert.deepEqual([one.view.state.sliceDoc(from, to), one.view.hasFocus], ['![b](/c "d")', true], ['in its place', 'behind its text'][i]);
    one.put(from + 3);
  }
});

test('one that fails is its text, and is not asked for again as one types; one that loaded has its room at once', async () => {
  const one = await open('![b](/c) ![d](/e)');
  const [first, second] = one.drawn().map((each) => each.firstChild);
  first.dispatchEvent(new win.Event('error'));
  Object.defineProperties(second, { naturalWidth: { value: 40 }, naturalHeight: { value: 30 } });
  second.dispatchEvent(new win.Event('load'));
  assert.deepEqual([one.drawn()[0].dataset.state, one.drawn()[0].textContent], ['failed', '![b](/c)']);
  one.view.dispatch({ changes: { from: 0, to: 17, insert: '' } });
  assert.equal(one.drawn().length, 0, 'CONTROL: they are gone');
  one.view.dispatch({ changes: { from: 0, insert: '![b](/c) ![d](/e) ' } });
  const [again, room] = one.drawn();
  assert.deepEqual([again.querySelector('img'), again.textContent], [null, '![b](/c)']);
  assert.deepEqual([room.firstChild.getAttribute('width'), room.firstChild.getAttribute('height')], ['40', '30']);
});

/** The addresses asked for: each picture the document makes with an address on it. */
const askedFor = (t) => {
  const asked = [];
  const { set, get } = Object.getOwnPropertyDescriptor(win.HTMLImageElement.prototype, 'src');
  Object.defineProperty(win.HTMLImageElement.prototype, 'src', { configurable: true, get, set(value) { asked.push(value); set.call(this, value); } });
  t.after(() => Object.defineProperty(win.HTMLImageElement.prototype, 'src', { configurable: true, get, set }));
  return asked;
};
const type = (view, at, text) => {
  for (const letter of text) {
    view.dispatch({ changes: { from: at, insert: letter }, selection: { anchor: at + 1 }, userEvent: 'input.type' });
    at++;
  }
};

test('an address typed letter by letter is asked for once, when typing rests or the caret leaves, and the picture before stays meanwhile', async (t) => {
  const asked = askedFor(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const real = win.setTimeout;
  win.setTimeout = globalThis.setTimeout;
  t.after(() => (win.setTimeout = real));
  const one = await open('x\n\n![](/a) z');
  one.view.focus();
  t.mock.timers.tick(20);
  one.put(9);
  assert.equal(one.seen(), 'x\n\n![](/a){/a} z', 'CONTROL');
  asked.length = 0;
  type(one.view, 9, 'bcdef');
  assert.deepEqual([one.seen(), asked], ['x\n\n![](/abcdef){/a} z', []]);
  t.mock.timers.tick(599);
  assert.deepEqual(asked, []);
  t.mock.timers.tick(1);
  assert.deepEqual([one.seen(), asked], ['x\n\n![](/abcdef){/abcdef} z', ['/abcdef']]);
  type(one.view, 14, 'gh');
  one.put(0);
  assert.deepEqual([one.seen(), asked], ['x\n\n{/abcdefgh} z', ['/abcdef', '/abcdefgh']], 'left before it rested');
});

test('one that failed is asked for again once its text was gone into and left', async (t) => {
  const asked = askedFor(t);
  const one = await open('![](/a) z');
  one.drawn()[0].firstChild.dispatchEvent(new win.Event('error'));
  one.put(9);
  one.view.dispatch({ changes: { from: 9, insert: 'y' } });
  assert.deepEqual([one.drawn()[0].dataset.state, asked], ['failed', ['/a']], 'CONTROL: not by what is typed elsewhere');
  one.view.focus();
  await new Promise((resolve) => setTimeout(resolve, 20));
  one.put(3);
  assert.deepEqual([one.drawn()[0].textContent, asked.length], ['', 1], 'its text is in sight already');
  one.put(9);
  assert.deepEqual([one.seen(), asked], ['{/a} zy', ['/a', '/a']]);
});
