/**
 * **The menu at the caret** (`./suggest`), in jsdom, from source, in the element itself: where a sign opens it, what it finds, the keys, late answers, what
 * a choice writes and what the form hears, and what a screen reader is told. Its place on the screen, real keys, the mouse and an input method are the
 * browser suite's.
 */
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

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
const { suggest } = await import(at(`${EDITOR}suggest/suggest.ts`));
const { foundIn } = await import(at(`${EDITOR}suggest/place.ts`));

const BLOCKS = [
  { label: 'Heading 1', command: 'heading', value: '1', group: 'Text', words: ['title'] },
  { label: 'Heading 2', command: 'heading', value: '2', group: 'Text' },
  { label: 'Bullet list', command: 'bullets', group: 'Lists', note: 'One under the other', icon: '•' },
  { label: 'Link', insert: '[words](https://)', select: [1, 6], group: 'More' },
  { label: 'Code', command: 'code', group: 'More' },
];
const EMOJI = [{ label: 'smile', insert: '😄', icon: '😄' }, { label: 'thumbs_up', insert: '👍' }, { label: 'small', insert: '🤏' }];
const TRIGGERS = [
  { open: '/', items: BLOCKS, label: 'Blocks' },
  { open: ':', items: EMOJI },
];

let boxes = [];
afterEach(() => {
  for (const box of boxes) box.remove();
  boxes = [];
});
const open = async (text = '', triggers = TRIGGERS, attributes = '', more = []) => {
  const box = document.body.appendChild(document.createElement('div'));
  boxes.push(box);
  const host = document.createElement('vera-markdown-editor');
  for (const [, name, value] of attributes.matchAll(/([\w-]+)="([^"]*)"/g)) host.setAttribute(name, value);
  const field = host.appendChild(document.createElement('textarea'));
  field.setAttribute('aria-label', 'Text');
  field.value = text;
  host.plugins = [...(triggers === null ? [] : [suggest({ triggers })]), ...more];
  box.append(host);
  assert.equal(await host.ready(), true, 'CONTROL: the live editor is there');
  const view = EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
  view.focus();
  view.dispatch({ selection: { anchor: text.length } });
  const inputs = [];
  field.addEventListener('input', () => inputs.push(field.value));
  return { host, field, view, inputs };
};
/** Letter by letter, as the browser gives them. */
const type = ({ view }, text) => {
  for (const each of text) {
    const { from, to } = view.state.selection.main;
    view.dispatch({ changes: { from, to, insert: each }, selection: { anchor: from + each.length }, userEvent: 'input.type' });
  }
};
const press = ({ view }, key, more = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
  view.contentDOM.dispatchEvent(event);
  return event.defaultPrevented;
};
const listOf = ({ host }) => host.querySelector('[role="listbox"]');
const rowsIn = (one) => [...(listOf(one)?.querySelectorAll('[role="option"]') ?? [])].map((row) => row.querySelector('[data-vera-part="option-value"]').textContent);
const activeIn = ({ host, view }) => {
  const id = view.contentDOM.getAttribute('aria-activedescendant');
  return id === null ? null : host.querySelector(`[id="${id}"] [data-vera-part="option-value"]`).textContent;
};
const remarkIn = (one) => listOf(one)?.querySelector('[data-vera-part="more"]:not([hidden])')?.textContent ?? null;
const caretOf = ({ view }) => view.state.selection.main.head;

test('a sign opens it where it begins a word, and not in one, in code, an address, a tag or front matter (CONTROL: with inCode it does)', async () => {
  const cases = [
    ['', true], ['a ', true], ['(', true], ['**', true], ['> - [ ] ', true], ['# ', true], ['one\n', true], ['a < b ', true], ['`a` ', true], ['[a](b) ', true], ['```\na\n```\n', true],
    ['a', false], ['a/b', false], ['a**', false], ['\\', false], ['```\n', false], ['```\na ', false], ['\n    a ', false], ['[a](', false], ['[a]: ', false], ['<a href="', false],
    /** Begun and not ended. */
    ['`a ', false], ['<a\nhref="', false], ['---\na: ', false], ['[a](b "c (d ', false], ['<!-- a > ', false], ['[a][', false], ['\\`a ', true], ['---\n\na ', true], ['<b>a ', true],
  ];
  for (const [text, want] of cases) {
    const one = await open(text);
    type(one, '/');
    assert.equal(listOf(one) !== null, want, JSON.stringify(text));
    assert.equal(one.field.value, `${text}/`);
  }
  const inside = async (text, back, trigger) => {
    const one = await open(text, [{ open: '/', items: BLOCKS, ...trigger }]);
    one.view.dispatch({ selection: { anchor: text.length - back } });
    type(one, '/');
    return listOf(one) !== null;
  };
  for (const [text, back] of [['`a  b`', 3], ['---\na:  \n---\n', 5]]) {
    assert.equal(await inside(text, back, {}), false, text);
    assert.equal(await inside(text, back, { inCode: true }), true, `CONTROL: ${text}`);
  }
});

test('begins: the line, or anywhere; min; a longer sign; and a name with spaces', async () => {
  const opens = async (text, typed, trigger) => {
    const one = await open(text, [{ items: [{ label: 'My page' }], ...trigger }]);
    type(one, typed);
    return rowsIn(one).length;
  };
  assert.equal(await opens('- ', '/', { open: '/', begins: 'line' }), 1);
  assert.equal(await opens('- a ', '/', { open: '/', begins: 'line' }), 0);
  assert.equal(await opens('a', '/', { open: '/', begins: 'anywhere' }), 1);
  assert.equal(await opens('', ':m', { open: ':', min: 2 }), 0);
  assert.equal(await opens('', ':my', { open: ':', min: 2 }), 1);
  assert.equal(await opens('', '[', { open: '[[' }), 0);
  assert.equal(await opens('', '[[my pa', { open: '[[', spaces: true }), 1);
  assert.equal(await opens('', '[[my pa', { open: '[[' }), 0);
  assert.equal(await opens('', '/ ', { open: '/', spaces: true }), 0, 'a space right after the sign is no name');
  const one = await open('', [{ open: '[[', spaces: true, items: [{ label: 'My page' }] }]);
  type(one, '[[none');
  assert.equal(remarkIn(one), 'No results');
  type(one, ' m');
  assert.equal(listOf(one), null, 'words go on after a name that is not there');
});

test('only typing opens it: not a press into a sign, a paste, an undo or a script', async () => {
  const one = await open('a /he b');
  one.view.dispatch({ selection: { anchor: 5 } });
  assert.equal(listOf(one), null);
  one.view.dispatch({ changes: { from: 7, insert: ' /he' }, selection: { anchor: 11 }, userEvent: 'input.paste' });
  assert.equal(listOf(one), null);
  type(one, 'a');
  assert.deepEqual(rowsIn(one), ['Heading 1', 'Heading 2'], 'CONTROL: typing in it does');
  one.view.dispatch({ selection: { anchor: 0 } });
  assert.equal(listOf(one), null, 'the caret went away');
  /** From an open sign, and from one that was closed, into another. */
  for (const closed of [false, true]) {
    const two = await open('/he and ');
    type(two, '/h');
    if (closed) press(two, 'Escape');
    assert.equal(listOf(two) === null, closed, 'CONTROL');
    two.view.dispatch({ selection: { anchor: 3 } });
    assert.equal(listOf(two), null);
  }
});

test('what a text finds: by the start of words first, in the page\'s own order, accents and case aside', () => {
  const found = (typed, items = BLOCKS) => foundIn(items, typed, 'en').map(({ label }) => label);
  assert.deepEqual(found(''), BLOCKS.map(({ label }) => label));
  assert.deepEqual(found('l'), ['Bullet list', 'Link'], 'at the start of any word');
  assert.deepEqual(found('ulle'), ['Bullet list'], 'where no word begins with it');
  assert.deepEqual(found('TÎTLE'), ['Heading 1'], 'by its other words');
  assert.deepEqual(found('up', EMOJI), ['thumbs_up']);
  assert.deepEqual(found('thumbs_u', EMOJI), ['thumbs_up']);
  assert.deepEqual(found('zz'), []);
});

test('the list: groups, an icon and a note as text, what a screen reader is told, and arrows around the ends', async () => {
  const one = await open('', [{ open: '/', label: 'Blocks', items: [...BLOCKS, { label: '<img src=x onerror=1>', note: '<b>n</b>', icon: '<i>', group: '<u>' }] }]);
  const { view, host } = one;
  assert.equal(view.contentDOM.getAttribute('aria-autocomplete'), 'list');
  assert.equal(view.contentDOM.hasAttribute('aria-controls'), false);
  type(one, '/');
  const list = listOf(one);
  assert.equal(list.getAttribute('aria-label'), 'Blocks');
  assert.equal(view.contentDOM.getAttribute('aria-controls'), list.id);
  assert.deepEqual([...list.querySelectorAll('[role="group"]')].map((group) => [group.getAttribute('aria-label'), group.querySelectorAll('[role="option"]').length]), [['Text', 2], ['Lists', 1], ['More', 2], ['<u>', 1]]);
  assert.equal(list.querySelectorAll('img, b, i, u').length, 0, 'nothing of an item is markup');
  assert.equal(list.querySelectorAll('[role="option"]')[5].textContent, '<i><img src=x onerror=1> <b>n</b>');
  assert.equal(list.querySelectorAll('[data-vera-part="option-icon"]')[0].getAttribute('aria-hidden'), 'true');
  assert.equal(activeIn(one), 'Heading 1');
  assert.equal(press(one, 'ArrowUp'), true);
  assert.equal(activeIn(one), '<img src=x onerror=1>');
  press(one, 'ArrowDown');
  press(one, 'ArrowDown');
  assert.equal(activeIn(one), 'Heading 2');
  assert.deepEqual([...list.querySelectorAll('[aria-selected="true"]')].map(({ id }) => id), [view.contentDOM.getAttribute('aria-activedescendant')]);
  assert.equal(listOf(one), list, 'the same list all along');
  /** Left to the text, and to whoever else has a key with a modifier. */
  assert.equal(press(one, 'ArrowDown', { shiftKey: true }) && activeIn(one) === 'Bullet list', false);
  assert.equal(host.contains(list), true);
});

test('Enter and Tab before the answer is there do nothing, with the rows of the question before in sight or none (CONTROL: after it they choose)', async () => {
  const answers = [];
  const one = await open('', [{ open: '@', items: () => new Promise((resolve) => answers.push(resolve)) }]);
  const waits = () => {
    const { value } = one.field;
    assert.deepEqual([press(one, 'Enter'), press(one, 'Tab'), one.field.value], [true, true, value]);
  };
  const answer = async (...labels) => {
    answers.at(-1)(labels.map((label) => ({ label })));
    await new Promise((resolve) => setTimeout(resolve));
  };
  type(one, '@');
  waits();
  await answer('Ann', 'Bo');
  assert.deepEqual(rowsIn(one), ['Ann', 'Bo']);
  type(one, 'a');
  assert.deepEqual(rowsIn(one), ['Ann', 'Bo'], 'CONTROL: the rows before are in sight');
  waits();
  await answer();
  assert.equal(press(one, 'Tab'), false, 'nothing is found: the key is the page\'s');
  type(one, 'n');
  await answer('Ann');
  assert.equal(press(one, 'Enter'), true);
  assert.equal(one.field.value, 'Ann');
});

test('a function that answers at once is asked at each letter, and its rows are there with the letter', async () => {
  const asked = [];
  const one = await open('', [{ open: '@', items: (query) => (asked.push(query), ['Ann', 'Anton', 'Bo'].filter((name) => name.toLowerCase().startsWith(query)).map((label) => ({ label }))) }]);
  const seen = [];
  for (const letter of '@ant') {
    type(one, letter);
    seen.push([rowsIn(one).join(), activeIn(one), remarkIn(one), one.field.value]);
  }
  assert.deepEqual(asked, ['', 'a', 'an', 'ant']);
  assert.deepEqual(seen, [['Ann,Anton,Bo', 'Ann', null, '@'], ['Ann,Anton', 'Ann', null, '@a'], ['Ann,Anton', 'Ann', null, '@an'], ['Anton', 'Anton', null, '@ant']]);
  assert.equal(press(one, 'Enter'), true);
  assert.equal(one.field.value, 'Anton');
});

test('Enter and Tab run a command where the sign was: one undo step, one input, the caret in place', async () => {
  for (const [key, typed, want, caret] of [['Enter', '/h', '# ', 2], ['Tab', '/bul', '- ', 2], ['Enter', '/code', '``', 1]]) {
    const one = await open('one\n');
    type(one, typed);
    one.inputs.length = 0;
    assert.equal(press(one, key), true);
    assert.deepEqual([one.field.value, caretOf(one), one.inputs.length, listOf(one)], [`one\n${want}`, 4 + caret, 1, null], typed);
    undo(one.view);
    assert.equal(one.field.value, `one\n${typed}`, 'one undo step brings back what was typed');
  }
  const one = await open('some words');
  type(one, ' /h');
  press(one, 'Enter');
  assert.equal(one.field.value, '# some words ', 'a command on the line around it');
});

test('a text goes in with its selection, and a space or a bracket that stands there already is not doubled', async () => {
  const one = await open('a ');
  type(one, '/lin');
  press(one, 'Enter');
  assert.deepEqual([one.field.value, one.view.state.selection.main.from, one.view.state.selection.main.to], ['a [words](https://)', 3, 8]);
  const page = [{ open: '[[', spaces: true, items: [{ label: 'My page', insert: '[[My page]]' }] }, { open: '@', items: [{ label: 'ann', insert: '@ann ' }] }];
  for (const [text, back, typed, want, caret] of [
    ['', 0, '[[my', '[[My page]]', 11],
    [']] b', 4, '[[my', '[[My page]] b', 11],
    [' b', 2, '@a', '@ann b', 5],
    ['', 0, '@a', '@ann ', 5],
  ]) {
    const two = await open(text, page);
    two.view.dispatch({ selection: { anchor: text.length - back } });
    type(two, typed);
    press(two, 'Enter');
    assert.deepEqual([two.field.value, caretOf(two)], [want, caret], `${typed} before ${JSON.stringify(text)}`);
  }
});

test('a plugin\'s command, one with nothing to do, and one that is none', async () => {
  const seen = [];
  const mark = { name: 'mark', commands: { mark: (state, value) => (seen.push([state, value]), { from: 0, to: state.text.length, insert: `==${state.text}==`, select: [2, 2] }) } };
  const items = [{ label: 'Mark', command: 'mark', value: 'x' }, { label: 'Plain', command: 'heading', value: '0' }, { label: 'Wrong', command: 'headign' }];
  const run = async (typed) => {
    const one = await open('a b', [{ open: '/', begins: 'anywhere', items }], '', [mark]);
    one.view.dispatch({ selection: { anchor: 2 } });
    type(one, typed);
    press(one, 'Enter');
    return [one.field.value, caretOf(one)];
  };
  assert.deepEqual(await run('/m'), ['==a b==', 2]);
  assert.deepEqual(seen, [[{ text: 'a b', from: 2, to: 2 }, 'x']], 'it sees the text without the sign');
  assert.deepEqual(await run('/pl'), ['a b', 2]);
  const { warn } = console;
  const said = [];
  console.warn = (text) => said.push(text);
  try {
    assert.deepEqual(await run('/wr'), ['a b', 2]);
  } finally {
    console.warn = warn;
  }
  assert.equal(said.length, 1);
  assert.match(said[0], /^\[vera\].*headign.*markdown-editor-unknown-item/s);
});

test('Escape closes it, is spent, and it stays closed for that sign and no other', async () => {
  const one = await open('');
  let heard = 0;
  document.addEventListener('keydown', () => heard++, { once: true });
  type(one, '/h');
  assert.equal(press(one, 'Escape'), true);
  assert.deepEqual([listOf(one), heard, one.field.value], [null, 0, '/h']);
  type(one, 'e');
  assert.equal(listOf(one), null);
  /** Text put in before it moves it, and it is the same sign. */
  one.view.dispatch({ changes: { from: 0, insert: 'x ' } });
  type(one, 'a');
  assert.equal(listOf(one), null);
  assert.equal(press(one, 'Enter'), true);
  assert.equal(one.field.value, 'x /hea\n', 'Enter is the text\'s again');
  type(one, '/h');
  assert.deepEqual(rowsIn(one), ['Heading 1', 'Heading 2']);
  press(one, 'Escape');
  for (let i = 0; i < 2; i++) press(one, 'Backspace');
  assert.equal(one.field.value, 'x /hea\n');
  type(one, '/');
  assert.equal(rowsIn(one).length, BLOCKS.length, 'the sign was taken out: a new one at its place is another');
});

test('nothing found: the text is said and shown, and every key is the text\'s; `:)` was no question', async () => {
  const one = await open('', TRIGGERS, 'suggest-empty-label="Nichts"');
  type(one, '/zz');
  assert.deepEqual([rowsIn(one), remarkIn(one), activeIn(one)], [[], 'Nichts', null]);
  press(one, 'Enter');
  assert.equal(one.field.value, '/zz\n');
  type(one, ':)');
  assert.equal(listOf(one), null);
  press(one, 'Enter');
  assert.equal(one.field.value, '/zz\n:)\n');
});

test('a function is asked at each letter; late answers are dropped, their signal aborted, and none is taken while one is waited for', async () => {
  const asked = [];
  const items = (query, { signal }) => new Promise((resolve, reject) => asked.push({ query, signal, resolve, reject }));
  const one = await open('', [{ open: '@', items }], 'suggest-loading-label="Lädt"');
  type(one, '@');
  assert.deepEqual([rowsIn(one), remarkIn(one), listOf(one).getAttribute('aria-busy')], [[], 'Lädt', 'true']);
  type(one, 'a');
  assert.deepEqual(asked.map(({ query, signal }) => [query, signal.aborted]), [['', true], ['a', false]]);
  asked[1].resolve([{ label: 'ann' }, { label: 'al' }]);
  await null;
  assert.deepEqual([rowsIn(one), activeIn(one), remarkIn(one)], [['ann', 'al'], 'ann', null]);
  asked[0].resolve([{ label: 'late' }]);
  await null;
  assert.deepEqual(rowsIn(one), ['ann', 'al']);
  type(one, 'l');
  assert.deepEqual([rowsIn(one), activeIn(one)], [['ann', 'al'], null], 'those before stand until the answer is here');
  assert.equal(press(one, 'ArrowDown'), true);
  listOf(one).querySelector('[role="option"]').click();
  assert.equal(one.field.value, '@al', 'and none is taken');
  asked[2].resolve([{ label: 'al' }]);
  await null;
  assert.equal(activeIn(one), 'al');
  type(one, 'x');
  press(one, 'Escape');
  assert.equal(asked[3].signal.aborted, true, 'closed');
  asked[3].resolve([{ label: 'alx' }]);
  await null;
  assert.equal(listOf(one), null);
  type(one, ' @b');
  one.host.remove();
  await null;
  assert.equal(asked.at(-1).signal.aborted, true, 'the editor went');
});

test('a function that fails finds nothing, and its error is the page\'s to hear', async () => {
  const errors = [];
  const hear = (error) => errors.push(error.message);
  /** The runner's own would fail the row. */
  const others = process.listeners('unhandledRejection');
  process.removeAllListeners('unhandledRejection');
  process.on('unhandledRejection', hear);
  try {
    for (const items of [() => { throw new Error('now'); }, () => Promise.reject(new Error('later'))]) {
      const one = await open('', [{ open: '@', items }]);
      type(one, '@a');
      await new Promise((resolve) => setTimeout(resolve, 5));
      assert.equal(remarkIn(one), 'No results');
      assert.equal(one.field.value, '@a');
    }
  } finally {
    process.off('unhandledRejection', hear);
    for (const each of others) process.on('unhandledRejection', each);
  }
  assert.deepEqual(errors, ['now', 'later']);
});

test('a hundred are drawn of more, and the count is said once typing rests', async (t) => {
  const one = await open('', [{ open: ':', items: Array.from({ length: 1500 }, (_, i) => ({ label: `n${i}` })) }]);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  /** jsdom's window has a clock of its own. */
  const { setTimeout: own, clearTimeout: clear } = win;
  win.setTimeout = globalThis.setTimeout;
  win.clearTimeout = globalThis.clearTimeout;
  try {
    const spoken = () => one.host.querySelector('.cm-announced').textContent;
    type(one, ':n');
    assert.deepEqual([rowsIn(one).length, remarkIn(one)], [100, '100 of 1,500']);
    t.mock.timers.tick(900);
    type(one, '1499');
    assert.deepEqual([rowsIn(one), spoken()], [['n1499'], '']);
    t.mock.timers.tick(999);
    assert.equal(spoken(), '');
    t.mock.timers.tick(2);
    assert.equal(spoken(), 'Results: 1');
    type(one, 'z');
    t.mock.timers.tick(1001);
    assert.equal(spoken(), 'No results');
  } finally {
    win.setTimeout = own;
    win.clearTimeout = clear;
  }
});

test('a press chooses, and takes no focus; one elsewhere in the list does nothing', async () => {
  const one = await open('');
  type(one, '/');
  const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  const row = listOf(one).querySelectorAll('[role="option"]')[2];
  row.dispatchEvent(down);
  assert.deepEqual([down.defaultPrevented, one.view.hasFocus], [true, true]);
  listOf(one).querySelector('[data-vera-part="group-label"]').click();
  assert.equal(one.field.value, '/');
  row.querySelector('[data-vera-part="option-label"]').click();
  assert.deepEqual([one.field.value, listOf(one), one.view.hasFocus], ['- ', null, true]);
});

test('beforesuggest says what comes and may refuse it; so may beforeformat a command', async () => {
  for (const [name, typed] of [['beforesuggest', '/lin'], ['beforesuggest', '/h'], ['beforeformat', '/h']]) {
    const one = await open('a ');
    const heard = [];
    for (const each of ['beforesuggest', 'beforeformat'])
      one.host.addEventListener(each, (event) => {
        heard.push([each, event.detail]);
        if (each === name) event.preventDefault();
      });
    type(one, typed);
    press(one, 'Enter');
    assert.deepEqual([one.field.value, listOf(one) !== null, heard.map(([each]) => each)], [`a ${typed}`, true, name === 'beforesuggest' ? [name] : ['beforesuggest', name]]);
    const { open: sign, query, item } = heard[0][1];
    assert.deepEqual([sign, query, item], ['/', typed.slice(1), BLOCKS[typed === '/h' ? 0 : 3]]);
    const { change } = heard.at(-1)[1];
    const text = one.field.value;
    assert.equal(text.slice(0, change.from) + change.insert + text.slice(change.to), typed === '/h' ? '# a ' : 'a [words](https://)');
  }
});

test('a composition filters it, and its keys are its own; a read-only text and a full one write nothing', async () => {
  const one = await open('');
  type(one, '/');
  one.view.dispatch({ changes: { from: 1, insert: 'h' }, selection: { anchor: 2 }, userEvent: 'input.type.compose' });
  assert.deepEqual(rowsIn(one), ['Heading 1', 'Heading 2']);
  for (const more of [{ isComposing: true }, { keyCode: 229 }]) {
    const two = await open('');
    type(two, '/h');
    press(two, 'Enter', more);
    assert.equal(two.field.value, '/h\n', 'not the menu\'s');
  }
  type(one, 'e');
  one.field.readOnly = true;
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(listOf(one), null);
  const full = await open('');
  full.field.maxLength = 4;
  await new Promise((resolve) => setTimeout(resolve, 5));
  type(full, '/lin');
  press(full, 'Enter');
  assert.equal(full.field.value, '/lin');
});

test('what the page wrote on the textarea since is kept beside the choice', async () => {
  const one = await open('');
  type(one, '/bul');
  one.field.value = `first\n${one.field.value}`;
  press(one, 'Enter');
  assert.equal(one.field.value, 'first\n- ');
});

test('focus that goes closes it; one plugin serves two editors', async () => {
  const plugin = suggest({ triggers: TRIGGERS });
  const [one, two] = [await open('', null, '', [plugin]), await open('', null, '', [plugin])];
  one.view.focus();
  type(one, '/h');
  assert.deepEqual([rowsIn(one).length, listOf(two)], [2, null]);
  two.view.focus();
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(listOf(one), null);
  type(two, ':s');
  assert.deepEqual([rowsIn(two), listOf(one)], [['smile', 'small'], null]);
});

/** The same keys in an editor with no menu: until something is chosen the two texts are one, and a choice is the only thing that parts them. */
test('any typing with the menu coming and going writes what it writes without one, but for what was chosen (seeded)', async () => {
  const LETTERS = ['/', ':', ' /', ' /', ' :', ' :', '\n/', 'h', 'h', 's', 's', 'b', 'l', 'l', 'c', ' ', '\n', 'e', '`', '*', '(', '-', 'z', ')'];
  const KEYS = ['Backspace', 'Backspace', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape', 'Enter', 'Enter', 'ArrowDown', 'ArrowUp'];
  let seen = 0;
  let chosen = 0;
  for (const seed of extendSeeds([1, 2, 3, 4])) {
    let state = seed;
    const next = (n) => (state = (state * 48271) % 2147483647) % n;
    const [one, two] = [await open(''), await open('', null)];
    /** A key goes to the editor that has the focus, and a page has one: without it, `two` hid the signs at its caret after a choice in `one`, and Backspace took a sign whole. */
    for (const { view } of [one, two]) Object.defineProperty(view, 'hasFocus', { value: true });
    const heard = [];
    one.host.addEventListener('beforesuggest', ({ detail }) => heard.push(detail.change));
    for (let step = 0; step < 300; step++) {
      const shown = listOf(one) !== null;
      const active = activeIn(one);
      const before = one.field.value;
      const key = next(4) === 0 ? KEYS[next(KEYS.length)] : null;
      const letter = key === null ? LETTERS[next(LETTERS.length)] : '';
      seen += shown ? 1 : 0;
      heard.length = 0;
      if (key === null) type(one, letter);
      else press(one, key);
      const say = `seed ${seed}, step ${step}: ${key ?? JSON.stringify(letter)} in ${JSON.stringify(before)}`;
      if (heard.length > 0) {
        chosen++;
        const [{ from, to, insert, select }] = heard;
        assert.equal(key === 'Enter' && active !== null, true, `${say}: only Enter on a row chooses`);
        assert.equal(one.field.value, before.slice(0, from) + insert + before.slice(to), say);
        assert.deepEqual([one.view.state.selection.main.from, one.view.state.selection.main.to], [...select], say);
        two.view.dispatch({ changes: { from: 0, to: two.view.state.doc.length, insert: one.field.value }, selection: { anchor: select[0], head: select[1] } });
      } else if (shown && ((key === 'ArrowDown' || key === 'ArrowUp') && active !== null || key === 'Escape')) assert.equal(one.field.value, before, say);
      else if (key === null) type(two, letter);
      else press(two, key);
      assert.equal(one.field.value, two.field.value, say);
      /** With no layout, two editors with no menu in either go to other places by these. */
      if (!/^(?:Arrow|Home|End)/.test(key ?? '')) assert.equal(caretOf(one), caretOf(two), say);
      else two.view.dispatch({ selection: one.view.state.selection });
    }
  }
  assert.ok(seen > 200 && chosen > 10, `CONTROL: open at ${seen} steps, ${chosen} chosen`);
});
