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

test('only a picture with an address of its own is one: not a link, code, a list of addresses or one over two lines', async () => {
  const none = ['[b](/c)', '`![b](/c)`', '    ![b](/c)', '![b][1]\n\n[1]: /c', '![b\nx](/c)', '![b]()', '\\![b](/c)'];
  for (const text of none) assert.equal((await open(text)).drawn().length, 0, text);
  assert.equal((await open('![b](/c) [![x](</y z>)](/l)\n\n- ![q](/r\\_&amp;s)')).seen(), '{/c} {/y z}\n\n- {/r_&s}', 'CONTROL');
});

test('the page says what is loaded for an address, and null leaves the text', async () => {
  const one = await open('![b](c.png) ![b](https://other.example/d)', { address: (written) => (written.startsWith('https:') ? null : `/base/${written}`) });
  assert.equal(one.seen(), '{/base/c.png} ![b](https://other.example/d)');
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
