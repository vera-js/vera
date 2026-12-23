/**
 * **Files into the text** (`./uploads`), in jsdom, from source, in the element itself: where a file's place goes while people write, what is written and what the
 * form hears, failures and cancels. A drop at a point and the look are the browser suite's.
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

const { undo } = await import('@codemirror/commands');
const { EditorView } = await import('@codemirror/view');
await import(at(`${EDITOR}register.ts`));
const { uploads, uploadFiles, uploadsOf } = await import(at(`${EDITOR}uploads/uploads.ts`));

let boxes = [];
afterEach(() => {
  for (const box of boxes) box.remove();
  boxes = [];
});
const file = (name = 'a.png', type = 'image/png') => new win.File(['x'], name, { type });
/** The editor with the plugin; `asked` holds each call of the page's `upload`, to be answered by the test. */
const open = async (text = '', options = {}, attributes = {}) => {
  const box = document.body.appendChild(document.createElement('div'));
  boxes.push(box);
  const host = document.createElement('vera-markdown-editor');
  const field = host.appendChild(document.createElement('textarea'));
  for (const [name, value] of Object.entries({ 'aria-label': 'Text', ...attributes })) field.setAttribute(name, value);
  field.value = text.replace('^', '');
  const asked = [];
  host.plugins = [uploads({ upload: (each, more) => new Promise((resolve, reject) => asked.push({ file: each, resolve, reject, ...more })), ...options })];
  box.append(host);
  assert.equal(await host.ready(), true, 'CONTROL: the live editor is there');
  await turn();
  const view = EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
  view.focus();
  view.dispatch({ selection: { anchor: Math.max(0, text.indexOf('^')) } });
  const inputs = [];
  field.addEventListener('input', () => inputs.push(field.value));
  const counts = [];
  host.addEventListener('uploadschange', ({ detail: { waiting, failed } }) => counts.push(`${waiting} ${failed}`));
  return { box, host, field, view, inputs, asked, counts };
};
const turn = () => new Promise((resolve) => setTimeout(resolve));
/** What a paste gives; true where it was taken. */
const paste = ({ view }, files, text = '') => {
  const event = new win.Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { files, types: ['Files'], items: [], getData: (type) => (type === 'text/plain' ? text : '') } });
  view.contentDOM.dispatchEvent(event);
  return event.defaultPrevented;
};
const type = ({ view }, text) => {
  const { from, to } = view.state.selection.main;
  view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length }, userEvent: 'input.type' });
};
const linesIn = ({ host }) => [...host.querySelectorAll('[data-vera-part="upload"]')].map((line) => `${line.dataset.state}: ${line.firstChild.textContent}`);
const press = ({ host }, label) => host.querySelector(`[data-vera-part="upload"] [aria-label="${label}"]`).click();
const said = ({ host }) => host.querySelector('.cm-announced').textContent;
/** The text, with `^` at the caret. */
const show = ({ field, view }) => {
  const { head } = view.state.selection.main;
  return `${field.value.slice(0, head)}^${field.value.slice(head)}`;
};

test('a pasted picture is on its way at the caret, and nowhere in the form; people write on, and it comes where it was put, as one undo step and one input', async () => {
  const one = await open('one ^ two');
  assert.equal(paste(one, [file('My cat.png')]), true);
  assert.deepEqual([linesIn(one), one.field.value, one.inputs, said(one)], [['waiting: Uploading My cat.png'], 'one  two', [], 'Uploading My cat.png']);
  type(one, 'more');
  one.view.dispatch({ changes: { from: 0, insert: '# ' }, userEvent: 'input.type' });
  one.inputs.length = 0;
  one.asked[0].resolve('/cat.png');
  await turn();
  assert.deepEqual([show(one), one.inputs.length, linesIn(one), said(one)], ['# one ![My cat](/cat.png) more^ two', 1, [], 'Uploaded My cat.png']);
  assert.equal(undo(one.view), true);
  assert.equal(show(one), '# one more^ two', 'one step, and only it');
  await turn();
  assert.deepEqual(one.counts, ['1 0', '0 0']);
});

test('several at one place stand in their order whatever comes first, on one line, and a caret there goes on behind them', async () => {
  const one = await open('| a | b |\n| - | - |\n| c | ^|');
  paste(one, [file('1.png'), file('2.pdf', 'application/pdf'), file('3.png')]);
  assert.equal(said(one), 'Uploading 1.png. Uploading 2.pdf. Uploading 3.png');
  for (const [i, address] of [[1, '/2'], [2, '/3'], [0, '/1']]) {
    one.asked[i].resolve(address);
    await turn();
  }
  assert.equal(show(one), '| a | b |\n| - | - |\n| c | ![1](/1) [2.pdf](/2) ![3](/3) ^|');
});

test('a picture of words that were pasted too is left, as are files the page takes or does not want (CONTROL: alone it is taken)', async () => {
  const one = await open('', { takes: ({ type: kind }) => kind.startsWith('image/') });
  paste(one, [file()], 'cells\tof a sheet');
  assert.equal(one.field.value, 'cells\tof a sheet', 'the words are pasted');
  paste(one, [file('a.pdf', 'application/pdf')]);
  one.host.addEventListener('beforefiles', (event) => event.preventDefault(), { once: true, capture: true });
  assert.equal(paste(one, [file()]), true);
  assert.deepEqual([one.asked.length, linesIn(one)], [0, []]);
  assert.equal(paste(one, [file('a.pdf', 'application/pdf'), file()]), true);
  assert.deepEqual(one.asked.map((each) => each.file.name), ['a.png'], 'CONTROL');
});

test('one that fails says so and may be tried again; one that is canceled is told to stop, and its answer writes nothing', async () => {
  const one = await open('');
  paste(one, [file()]);
  one.asked[0].onprogress(0.5);
  assert.equal(one.host.querySelector('progress').value, 0.5);
  one.asked[0].reject(new Error('no net'));
  await turn();
  assert.deepEqual([linesIn(one), said(one), uploadsOf(one.host)[0].failed], [['failed: Could not upload a.png'], 'Could not upload a.png', true]);
  press(one, 'Try again a.png');
  assert.deepEqual([linesIn(one), one.asked.length, one.host.querySelector('progress').hasAttribute('value')], [['waiting: Uploading a.png'], 2, false]);
  one.asked[1].resolve('/a');
  await turn();
  assert.equal(show(one), '![a](/a)^');
  type(one, '!');
  undo(one.view);
  assert.equal(one.field.value, '![a](/a)', 'what is typed behind it at once is another step');
  paste(one, [file('b.png')]);
  press(one, 'Cancel b.png');
  assert.deepEqual([linesIn(one), one.asked[2].signal.aborted], [[], true]);
  const heard = said(one);
  one.asked[2].resolve('/b');
  await turn();
  assert.deepEqual([one.field.value, linesIn(one), said(one)], ['![a](/a)', [], heard]);
  assert.deepEqual(one.counts, ['1 0', '0 1', '1 0', '0 0', '1 0', '0 0']);
});

test('one that does not fit in the textarea\'s limit, one with no address and one whose function throws are failures, and the text stays', async () => {
  const one = await open('12345^', {}, { maxlength: '8' });
  paste(one, [file()]);
  one.asked[0].resolve('/long');
  await turn();
  assert.deepEqual([one.field.value, linesIn(one)], ['12345', ['failed: Could not upload a.png']]);
  const two = await open('');
  paste(two, [file()]);
  two.asked[0].resolve('');
  await turn();
  assert.deepEqual(linesIn(two), ['failed: Could not upload a.png']);
  const three = await open('', { upload: () => { throw new Error('page'); } });
  paste(three, [file()]);
  await turn();
  assert.deepEqual(linesIn(three), ['failed: Could not upload a.png']);
});

test('a name and an address with signs in them come out as they are, and `write` has the last word', async () => {
  for (const [name, kind, address, want] of [
    ['a[1]_*|b.PNG', 'image/png', '/x y|z', '![a\\[1\\]\\_\\*\\|b](</x y\\|z>)'],
    ['no name', '', '/(q)', '[no name](</(q)>)'],
  ]) {
    const one = await open('');
    paste(one, [file(name, kind)]);
    one.asked[0].resolve(address);
    await turn();
    assert.equal(one.field.value, want);
  }
  const one = await open('', { write: ({ name }, address) => `<video src="${address}" title="${name}">` });
  paste(one, [file('v.mp4', 'video/mp4')]);
  one.asked[0].resolve('/v');
  await turn();
  assert.equal(one.field.value, '<video src="/v" title="v.mp4">');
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

test('where the page\'s `write` throws, the file could not be uploaded, and the console has the error; one of `upload` is its own to tell', async () => {
  const one = await open('', { write: () => { throw new Error('write'); } });
  const errors = await uncaughtIn(async () => {
    paste(one, [file()]);
    one.asked[0].resolve('/a');
    await turn();
    assert.deepEqual([linesIn(one), one.field.value], [['failed: Could not upload a.png'], '']);
    paste(one, [file('b.png')]);
    one.asked[1].reject(new Error('no net'));
    await turn();
    assert.equal(linesIn(one)[1], 'failed: Could not upload b.png');
  });
  assert.deepEqual(errors, ['write']);
});

test('what the page wrote in the textarea meanwhile stays, and the place goes with its words', async () => {
  const one = await open('one ^two');
  paste(one, [file()]);
  one.field.value = 'zero one two';
  one.asked[0].resolve('/a');
  await turn();
  assert.equal(one.field.value, 'zero one ![a](/a) two');
});

test('the page\'s own files go in by uploadFiles, and an editor that goes away stops what is on its way', async () => {
  const one = await open('ab^cd');
  assert.equal(uploadFiles(one.host, [file()]), true);
  assert.equal(uploadFiles(one.host, [file('b.png')], 99), true);
  assert.deepEqual(uploadsOf(one.host).map((each) => [each.file.name, each.failed]), [['a.png', false], ['b.png', false]]);
  one.asked[0].resolve('/a');
  one.asked[1].resolve('/b');
  await turn();
  assert.equal(one.field.value, 'ab ![a](/a) cd ![b](/b)');
  undo(one.view);
  assert.equal(one.field.value, 'ab ![a](/a) cd');
  uploadFiles(one.host, [file()]);
  one.box.remove();
  await turn();
  assert.equal(one.asked[2].signal.aborted, true);
  assert.deepEqual([uploadFiles(document.createElement('p'), [file()]), uploadsOf(document.createElement('p'))], [false, []]);
});
