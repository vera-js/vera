/**
 * **<vera-mention-input> over the author's own field and datalists, in jsdom, through the built bundle, both builds**: what opens it
 * and what does not, the keys, a choice and its events, two triggers, rows the page writes, and what comes off again. jsdom has no
 * popovers, layout or editing, so a stand-in keeps which popover is open; the caret's place, undo and real keys are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const said = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
const virtualConsole = new VirtualConsole();
/** The net's named limit: jsdom cannot parse some CSS an engine accepts (@starting-style). */
virtualConsole.on('jsdomError', (error) => {
  if (!/^Could not parse CSS stylesheet/.test(error.message)) said.push(String(error.stack ?? error));
});
const dom = new JSDOM('<!doctype html><html lang="en-US"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
/** jsdom computes no transform, filter or containment, so every ancestor reads as one that clips: the net's limit. */
console.warn = console.error = (...args) => {
  if (String(args[0]).trim().endsWith('(mention-input-tag-goes)')) goes.push(String(args[0]));
  else if (!String(args[0]).includes('anchor-clipped')) said.push(String(args[0]));
};
const open = new Set();
const { matches } = win.Element.prototype;
win.Element.prototype.matches = function (selector) {
  return selector === ':popover-open' ? open.has(this) : matches.call(this, selector);
};
win.HTMLElement.prototype.showPopover = function () {
  open.add(this);
};
win.HTMLElement.prototype.hidePopover = function () {
  open.delete(this);
};
win.Element.prototype.getClientRects = () => [1];
/** How often the caret was measured. Past a limit it throws, so an element that measures without end, all in microtasks, is red and does not hang the suite. */
let measured = 0;
win.Range.prototype.getBoundingClientRect = () => {
  if (++measured > 200) throw new Error('the caret is measured without end');
  return { left: 0, top: 0, width: 0, height: 0 };
};

const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/mention-input');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => win.setTimeout(resolve, 0));
  }
};
const $ = (selector) => document.querySelector(selector);
const field = () => $('textarea,input');
const list = () => $('[data-vera-part="list"]');
/** The rows shown, the active one starred; null while closed. */
const rows = () => (open.has(list()) ? [...list().querySelectorAll('[role="option"]')].map((row) => `${row.getAttribute('aria-selected') === 'true' ? '*' : ''}${row.textContent}`) : null);
const PEOPLE = '<option value="ann">Ann Lee</option><option value="bo">Bo Díez</option><option value="cy" disabled>Cy Ek</option>';
const MARKUP = (host = '', lists = `<datalist>${PEOPLE}</datalist>`, control = '<textarea></textarea>') => `<vera-mention-input${host}><label>Comment ${control}</label>${lists}</vera-mention-input>`;
const fresh = async (markup = MARKUP()) => {
  document.body.innerHTML = '';
  await settle();
  open.clear();
  said.length = 0;
  measured = 0;
  document.body.innerHTML = markup;
  await settle();
  field()?.focus();
  return $('vera-mention-input');
};
/** The text as it stands after an edit; the caret at its end, or at the bar. */
const type = async (text, inputType = 'insertText') => {
  const caret = text.includes('|') ? text.indexOf('|') : text.length;
  field().dispatchEvent(new win.InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType }));
  field().value = text.replace('|', '');
  field().setSelectionRange(caret, caret);
  field().dispatchEvent(new win.InputEvent('input', { bubbles: true, inputType }));
  await settle();
};
const press = async (key, more = {}) => {
  const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...more });
  field().dispatchEvent(event);
  await settle();
  return event.defaultPrevented;
};

test('it opens after the trigger at the start, a space, a bracket or a line break, and not in an address or past a space', async () => {
  await fresh();
  for (const text of ['@a', 'Hi @a', '(@a', 'one\n@a', '“@a', 'a@b @a', '@a| after']) {
    await type('');
    await type(text);
    assert.deepEqual(rows(), ['*ann Ann Lee'], JSON.stringify(text));
  }
  for (const text of ['x@a', 'a@b.c', '@ann lee', '@|', 'plain', '@a\n']) {
    await type('');
    await type(text);
    if (text === '@|') assert.deepEqual(rows(), ['ann Ann Lee', 'bo Bo Díez', 'cy Cy Ek'], 'the bare trigger: every row, and none is active');
    else assert.equal(rows(), null, JSON.stringify(text));
  }
  assert.deepEqual(said, []);
});

test('the mirror that measures the caret is no change of the page: one letter is a few readings, and then none', async () => {
  await fresh();
  await type('@a');
  const once = measured;
  assert.ok(once > 0, 'CONTROL: it was measured');
  assert.ok(once <= 3, `${once} readings for one letter`);
  await settle();
  assert.equal(measured, once);
  assert.deepEqual(said, []);
});

test('only typing opens it: not a script, a correction or an undo', async () => {
  await fresh();
  for (const how of ['', 'insertReplacementText', 'historyUndo']) {
    await type('@a', how);
    assert.equal(rows(), null, how);
  }
  await type('@an');
  assert.notEqual(rows(), null, 'CONTROL');
});

test('Enter after the bare trigger is a new line and Tab leaves; from the first letter both take the active row', async () => {
  await fresh();
  await type('@');
  assert.equal(await press('Enter'), false);
  assert.equal(await press('Tab'), false);
  await type('Hi @b');
  assert.equal(await press('Enter', { ctrlKey: true }), false, 'a modifier is the page\'s');
  assert.equal(await press('Tab', { shiftKey: true }), false);
  assert.equal(await press('Tab'), true);
  assert.equal(field().value, 'Hi @bo ');
  assert.equal(field().selectionStart, 7);
  assert.equal(rows(), null);
  await type('@a| after');
  assert.equal(await press('Enter'), true);
  assert.equal(field().value, '@ann after', 'no second space');
});

test('the arrows go through the rows and past the field itself; a disabled row is not taken', async () => {
  await fresh();
  await type('@');
  await press('ArrowDown');
  assert.deepEqual(rows(), ['*ann Ann Lee', 'bo Bo Díez', 'cy Cy Ek']);
  assert.equal(document.getElementById(field().getAttribute('aria-activedescendant')).textContent, 'ann Ann Lee');
  await press('ArrowUp');
  assert.equal(field().hasAttribute('aria-activedescendant'), false);
  await press('ArrowUp');
  assert.deepEqual(rows(), ['ann Ann Lee', 'bo Bo Díez', '*cy Cy Ek']);
  await press('Enter');
  assert.equal(field().value, '@');
});

test('Escape closes it and is heard by nothing else, and it stays closed for that word', async () => {
  await fresh();
  let heard = 0;
  document.body.addEventListener('keydown', () => heard++, { once: true });
  await type('@a');
  assert.equal(await press('Escape'), true);
  assert.equal(heard, 0);
  await type('@an');
  assert.equal(rows(), null);
  await type('@an @b');
  assert.deepEqual(rows(), ['*bo Bo Díez'], 'another word');
  await press('Escape');
  await press('Escape');
  assert.equal(heard, 1, 'CONTROL: closed, it is the page\'s');
});

test('the caret moved out of the word closes it', async () => {
  await fresh();
  await type('Hi @a');
  assert.notEqual(rows(), null, 'CONTROL');
  field().setSelectionRange(1, 1);
  document.dispatchEvent(new win.Event('selectionchange'));
  assert.equal(rows(), null);
  field().setSelectionRange(5, 5);
  document.dispatchEvent(new win.Event('selectionchange'));
  assert.equal(rows(), null, 'and back into it does not open it');
});

test('selectionchange is heard only while a query is open: none at rest, one from the trigger to the close', async () => {
  const counts = { add: 0, remove: 0 };
  const { addEventListener: add, removeEventListener: remove } = document;
  document.addEventListener = function (type, ...rest) {
    if (type === 'selectionchange') counts.add++;
    return add.call(this, type, ...rest);
  };
  document.removeEventListener = function (type, ...rest) {
    if (type === 'selectionchange') counts.remove++;
    return remove.call(this, type, ...rest);
  };
  try {
    await fresh();
    assert.deepEqual(counts, { add: 0, remove: 0 }, 'at rest');
    await type('@a');
    assert.notEqual(rows(), null, 'CONTROL: open');
    await type('@an');
    assert.deepEqual(counts, { add: 1, remove: 0 }, 'one for the query, however it grows');
    await press('Escape');
    assert.deepEqual(counts, { add: 1, remove: 1 }, 'and off at the close');
  } finally {
    delete document.addEventListener;
    delete document.removeEventListener;
  }
});

test('scrolls in one frame place the box once, in the frame (CONTROL: it is placed)', async () => {
  await fresh();
  await type('@a');
  const own = field();
  const read = own.getBoundingClientRect.bind(own);
  let placed = 0;
  own.getBoundingClientRect = () => {
    placed++;
    return read();
  };
  try {
    for (let i = 0; i < 3; i++) own.dispatchEvent(new win.Event('scroll'));
    assert.equal(placed, 0, 'not at each scroll event');
    await new Promise((resolve) => win.requestAnimationFrame(() => win.setTimeout(resolve, 0)));
    assert.equal(placed, 1, 'CONTROL: once, in the frame');
  } finally {
    delete own.getBoundingClientRect;
  }
});

test('the count takes the plural form its language asks (CONTROL: the other form)', async () => {
  const spoken = () => document.querySelector('[data-vera-announce]')?.textContent ?? '';
  /** Said after a pause in the typing, by a timer a busy machine runs late: asked until it is, for 10 s. */
  const said = async (words) => {
    for (let n = 0; n < 200 && !words.test(spoken()); n++) await new Promise((resolve) => win.setTimeout(resolve, 50));
    return words.test(spoken());
  };
  await fresh(MARKUP(' count-label="{total} found" count-label-one="One found"'));
  await type('@ann');
  assert.ok(await said(/One found/), spoken());
  await type('@ann @');
  assert.ok(await said(/\b[23] found/), `CONTROL: ${spoken()}`);
});

test('the events: the query, a choice refused, a value of the page\'s own, and the order', async () => {
  const host = await fresh();
  const log = [];
  host.addEventListener('mentionquery', ({ detail }) => log.push(`${detail.trigger}${detail.query}`));
  host.addEventListener('input', () => log.push('input'));
  host.addEventListener('mentionselect', ({ detail }) => log.push(`chose ${detail.value} ${detail.option.label}`));
  await type('@');
  await type('@a');
  assert.deepEqual(log.splice(0), ['@', 'input', '@a', 'input'], 'the query is told at the field, before its input event reaches the host');
  host.addEventListener('beforementionselect', (event) => event.preventDefault(), { once: true });
  await press('Enter');
  assert.equal(field().value, '@a');
  assert.deepEqual(log.splice(0), []);
  host.addEventListener('beforementionselect', ({ detail }) => (detail.value = 'ann.lee'), { once: true });
  await press('Enter');
  assert.equal(field().value, '@ann.lee ');
  assert.deepEqual(log, ['input', 'chose ann.lee Ann Lee']);
});

test('two triggers, each with its own list, and one for the others', async () => {
  await fresh(MARKUP(' trigger="@ # ##"', `<datalist>${PEOPLE}</datalist><datalist data-trigger="#"><option>urgent</option></datalist>`));
  await type('@a');
  assert.deepEqual(rows(), ['*ann Ann Lee']);
  await type('#u');
  assert.deepEqual(rows(), ['*urgent']);
  await type('##b');
  assert.deepEqual(rows(), ['*bo Bo Díez'], 'the longer trigger, and the list for all');
});

test('rows the page writes are drawn while the list is wanted, and the row a key went to stays active', async () => {
  const host = await fresh(MARKUP(' filter="none"', '<datalist aria-busy="true"></datalist>'));
  await type('@z');
  assert.deepEqual(rows(), [], 'busy, so open');
  assert.equal(list().getAttribute('aria-busy'), 'true');
  const datalist = host.querySelector('datalist');
  datalist.innerHTML = '<option>one</option><option>two</option>';
  datalist.removeAttribute('aria-busy');
  await settle();
  assert.deepEqual(rows(), ['*one', 'two']);
  await press('ArrowDown');
  datalist.innerHTML = '<option>zero</option><option>one</option><option>two</option>';
  await settle();
  assert.deepEqual(rows(), ['zero', 'one', '*two']);
});

test('while it is busy the rows of the query before are not taken', async () => {
  const host = await fresh(MARKUP(' filter="none"', '<datalist><option>ann</option></datalist>'));
  await type('@a');
  assert.deepEqual(rows(), ['*ann'], 'CONTROL');
  host.addEventListener('mentionquery', () => host.querySelector('datalist').setAttribute('aria-busy', 'true'));
  await type('@bo');
  assert.deepEqual(rows(), ['ann']);
  await press('ArrowDown');
  assert.equal(await press('Enter'), false);
  assert.equal(field().value, '@bo');
});

test("a page's own listener on the field, there before the element served it, sees that Enter was the list's", async () => {
  const sent = [];
  document.body.innerHTML = '';
  await settle();
  const holder = document.createElement('div');
  holder.innerHTML = MARKUP();
  holder.querySelector('textarea').addEventListener('keydown', (event) => event.key === 'Enter' && sent.push(event.defaultPrevented));
  document.body.append(holder);
  await settle();
  field().focus();
  await type('@a');
  await press('Enter');
  await press('Enter');
  assert.deepEqual(sent, [true, false]);
});

test('an edit that is refused leaves the row active; one over maxlength is not written; the end of the same name goes with it', async () => {
  await fresh(MARKUP('', undefined, '<textarea maxlength="5"></textarea>'));
  await type('@a');
  field().dispatchEvent(new win.InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText' }));
  assert.deepEqual(rows(), ['ann Ann Lee'], 'CONTROL, as the edit is announced');
  await settle();
  assert.deepEqual(rows(), ['*ann Ann Lee']);
  await press('Enter');
  assert.equal(field().value, '@ann ', 'five letters fit');
  await type('a @a');
  await press('Enter');
  assert.equal(field().value, 'a @a');
  field().removeAttribute('maxlength');
  await type('@an|n');
  await press('Enter');
  assert.equal(field().value, '@ann ');
  await type('@a|bout');
  await press('Enter');
  assert.equal(field().value, '@ann bout', 'CONTROL, another word stays');
});

test('a one-line field, a disabled and a read-only one, and a composition', async () => {
  await fresh(MARKUP('', undefined, '<input>'));
  await type('@a');
  assert.deepEqual(rows(), ['*ann Ann Lee']);
  assert.equal(await press('Enter', { isComposing: true }), false);
  assert.equal(await press('Enter'), true);
  assert.equal(field().value, '@ann ');
  field().readOnly = true;
  await settle();
  await type('@a');
  assert.equal(rows(), null);
});

test('taken out of the page it leaves the markup as it was, and development says what is missing', async () => {
  const markup = MARKUP();
  const host = await fresh(markup);
  await type('@a');
  assert.equal(field().getAttribute('aria-autocomplete'), 'list', 'CONTROL');
  host.remove();
  await settle();
  const template = document.createElement('template');
  template.innerHTML = markup;
  assert.equal(host.isEqualNode(template.content.firstElementChild), true, host.outerHTML);
  assert.deepEqual(said, []);
  await fresh('<vera-mention-input></vera-mention-input>');
  assert.equal(said.filter((line) => line.includes('mention-input-no-field')).length, isProduction ? 0 : 1, said.join());
  await fresh(MARKUP('', '', '<textarea></textarea>').replace('Comment ', ''));
  assert.equal(said.filter((line) => line.includes('mention-input-no-name')).length, isProduction ? 0 : 1, said.join());
  const english = () => said.filter((line) => line.includes('mention-input-english-words'));
  assert.deepEqual(english(), [], 'CONTROL: an English page');
  await fresh(`<div lang="fr">${MARKUP()}</div>`);
  assert.equal(english().length, isProduction ? 0 : 1, said.join());
  if (isProduction) return;
  /** The attributes it asks for are the ones that quiet it. */
  const names = english()[0].match(/Give it (.+?) in that language/)[1].split(', ');
  await fresh(`<div lang="fr">${MARKUP(names.map((name) => ` ${name}="{count} mots"`).join(''))}</div>`);
  assert.deepEqual(english(), [], said.join());
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<div data-vera-mention-input>/);
});
