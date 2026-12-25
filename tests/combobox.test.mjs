/**
 * **<vera-combobox> over the author's own input, datalist and rows, in jsdom, through the built bundle, both builds**: what it
 * adds and takes off again, what a text finds, the keys, a choice and its events, rows rewritten under the active one,
 * `strict`, what is said, and the development warnings. jsdom has no popovers, layout or editing, so a stand-in here keeps
 * which popover is open; real focus, undo, `change` at blur, placement, scrolling and a form's submit are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  if (String(args[0]).trim().endsWith('(combobox-tag-goes)')) goes.push(String(args[0]));
  else if (!String(args[0]).includes('anchor-clipped')) said.push(String(args[0]));
};

const open = new Set();
const { matches } = win.Element.prototype;
win.Element.prototype.matches = function (selector) {
  return selector === ':popover-open' ? open.has(this) : matches.call(this, selector);
};
win.HTMLElement.prototype.showPopover = function () {
  const event = new win.Event('beforetoggle', { cancelable: true });
  event.newState = 'open';
  if (this.dispatchEvent(event)) open.add(this);
};
win.HTMLElement.prototype.hidePopover = function () {
  open.delete(this);
  win.setTimeout(() => this.dispatchEvent(new win.Event('toggle')), 0);
};
win.Element.prototype.getClientRects = () => [1];

const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/combobox');

const wait = (ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await wait(0);
  }
  flush();
};
const $ = (selector) => document.querySelector(selector);
const input = () => $('input');
const list = () => $('[data-vera-part="list"]');
const isOpen = () => open.has(list());
/** The rows shown, the active one starred. */
const rows = () => [...list().querySelectorAll('[role="option"]')].filter((row) => !row.hidden).map((row) => `${row.getAttribute('aria-selected') === 'true' ? '*' : ''}${row.textContent}`);
/** The row the input points at, by its id. */
const pointed = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '')?.textContent ?? null;
const fresh = async (markup) => {
  document.body.innerHTML = '';
  await settle();
  open.clear();
  said.length = 0;
  document.body.innerHTML = markup;
  await settle();
  input()?.focus();
  return $('vera-combobox');
};
const press = async (key, more = {}, at = input()) => {
  const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...more });
  at.dispatchEvent(event);
  await settle();
  return event;
};
const type = async (value, inputType = 'insertText', more = {}) => {
  input().dispatchEvent(new win.InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType, ...more }));
  input().value = value;
  input().dispatchEvent(new win.InputEvent('input', { bubbles: true, inputType, ...more }));
  await settle();
};
const click = async (node) => {
  const event = new win.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 });
  node.dispatchEvent(event);
  await settle();
  return event;
};
const commit = async () => {
  input().dispatchEvent(new win.Event('change', { bubbles: true }));
  await settle();
};
const heard = (host) => {
  const log = [];
  for (const name of ['beforecomboboxselect', 'input', 'change', 'comboboxselect']) host.addEventListener(name, (event) => log.push(event.type));
  return log;
};
/** The node is what `markup` says, whatever the order of its attributes: an attribute put back comes last. */
const same = (node, markup) => {
  const template = document.createElement('template');
  template.innerHTML = markup;
  return node.isEqualNode(template.content.firstElementChild);
};
const codes = () => said.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);
const spoken = () => $('[data-vera-announce]')?.textContent ?? '';

const CITIES = '<option>Oslo</option><option value="Paris">France</option><option>São Paulo</option><option>Porto</option>';
const COMBOBOX = (attributes = '', options = CITIES, own = '') => `<vera-combobox${attributes}><label>City <input name="city" list="c"${own}></label><datalist id="c">${options}</datalist></vera-combobox>`;

test('an edit that is announced and refused leaves the row active', async () => {
  await fresh(COMBOBOX());
  await type('o');
  await press('ArrowDown');
  const active = pointed();
  assert.notEqual(active, null, 'CONTROL');
  input().dispatchEvent(new win.InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText' }));
  assert.equal(pointed(), null, 'nothing is active as the text is about to change');
  await settle();
  assert.equal(pointed(), active);
});

test('at rest: the list attribute is off, the list is after the label and closed, nothing is drawn or said; all of it comes off again', async () => {
  const markup = COMBOBOX('', CITIES, ' aria-controls="mine" autocomplete="street-address"');
  const host = await fresh(markup);
  assert.equal(input().hasAttribute('list'), false);
  assert.equal(input().getAttribute('role'), 'combobox');
  assert.equal(input().getAttribute('aria-expanded'), 'false');
  assert.equal(input().getAttribute('aria-controls'), list().id);
  assert.equal(input().getAttribute('autocomplete'), 'street-address', "the author's own stays");
  assert.equal($('label').contains(list()), false, 'inside it, its text would join the name');
  assert.equal(list().getAttribute('popover'), 'manual');
  assert.equal(isOpen(), false);
  assert.deepEqual(rows(), []);
  assert.deepEqual(said, []);
  await press('ArrowDown');
  assert.equal(rows().length, 4, 'CONTROL: there was something to take off');
  host.remove();
  await settle();
  assert.equal(same(host, markup), true, host.outerHTML);
  assert.equal(same(host, markup.replace('Porto', 'Lima')), false, 'CONTROL: the comparison tells');
});

test('what the page wrote over ours since is the page\'s, and is not taken off (CONTROL: ours is)', async () => {
  const host = await fresh(COMBOBOX());
  const field = input();
  assert.deepEqual([field.getAttribute('role'), field.getAttribute('autocomplete')], ['combobox', 'off'], 'CONTROL: ours');
  field.setAttribute('role', 'searchbox');
  field.setAttribute('aria-controls', 'mine');
  host.remove();
  await settle();
  assert.deepEqual([field.getAttribute('role'), field.getAttribute('aria-controls')], ['searchbox', 'mine']);
  assert.deepEqual([field.hasAttribute('autocomplete'), field.hasAttribute('aria-expanded')], [false, false], 'CONTROL');
});

test('autocomplete="off" is written where the author wrote none', async () => {
  await fresh(COMBOBOX());
  assert.equal(input().getAttribute('autocomplete'), 'off');
});

test('a list attribute written again while served is taken off, and its new id is followed', async () => {
  const host = await fresh(`${COMBOBOX()}<datalist id="d"><option>Lima</option></datalist>`);
  await press('ArrowDown');
  assert.equal(rows().length, 4, 'CONTROL: the first list');
  input().setAttribute('list', 'd');
  await settle();
  assert.equal(input().hasAttribute('list'), false);
  assert.deepEqual(rows(), ['Lima']);
  host.remove();
  await settle();
  assert.equal(host.querySelector('input').getAttribute('list'), 'd');
});

test('the datalist may come later, be replaced, and change', async () => {
  const host = await fresh('<vera-combobox><label>City <input list="late"></label></vera-combobox>');
  assert.equal((await press('ArrowDown')).defaultPrevented, false, 'CONTROL: nothing to open, so the key is the caret\'s');
  document.body.insertAdjacentHTML('beforeend', '<div><datalist id="late"><option>Oslo</option></datalist></div>');
  await settle();
  assert.deepEqual(rows(), ['Oslo'], 'asked for before it came');
  $('datalist').outerHTML = '<datalist id="late"><option>Lima</option></datalist>';
  await settle();
  assert.deepEqual(rows(), ['Lima']);
  $('datalist').firstElementChild.setAttribute('value', 'Quito');
  await settle();
  assert.deepEqual(rows(), ['Quito Lima']);
  assert.ok(host.isConnected);
});

test('a datalist that is moved is followed where it is now: another one put in its place there is served', async () => {
  const host = await fresh('<vera-combobox><label>City <input list="c"></label></vera-combobox><p><datalist id="c"><option>Oslo</option></datalist></p><section></section>');
  await press('ArrowDown');
  assert.deepEqual(rows(), ['*Oslo'], 'CONTROL');
  $('section').append($('datalist'));
  await settle();
  $('section').innerHTML = '<datalist id="c"><option>Lima</option></datalist>';
  await settle();
  assert.deepEqual(rows(), ['Lima']);
  host.remove();
});

test('a missing datalist is looked for at each use, and the whole root is observed only while the user waits', async () => {
  /** Each observer's live observations of the document that look for an id, which only this element's do. */
  const roots = new Map();
  const { observe, disconnect } = win.MutationObserver.prototype;
  win.MutationObserver.prototype.observe = function (target, settings) {
    if (target === document && settings.attributeFilter?.includes('id')) roots.set(this, settings);
    return observe.call(this, target, settings);
  };
  win.MutationObserver.prototype.disconnect = function () {
    roots.delete(this);
    return disconnect.call(this);
  };
  try {
    const host = await fresh('<vera-combobox><label>City <input list="late"></label></vera-combobox>');
    assert.equal(roots.size, 0, 'idle');
    await press('ArrowDown');
    assert.equal(roots.size, 1, 'CONTROL: waiting');
    await press('Escape');
    assert.equal(roots.size, 0, 'done waiting');
    document.body.insertAdjacentHTML('beforeend', '<div><datalist id="late"><option>Oslo</option></datalist></div>');
    await settle();
    assert.equal(isOpen(), false, 'idle, it opens nothing');
    await press('ArrowDown');
    assert.deepEqual([isOpen(), rows(), roots.size], [true, ['*Oslo'], 0], 'and the next key finds it');
    $('datalist').parentNode.remove();
    await press('Escape');
    await press('ArrowDown');
    assert.equal(roots.size, 1, 'CONTROL: waiting again');
    host.remove();
    await settle();
    assert.equal(roots.size, 0);
  } finally {
    Object.assign(win.MutationObserver.prototype, { observe, disconnect });
  }
});

test('a press on a label only focuses the input, the label around it or elsewhere; a click on the input opens, with no pointer before it', async () => {
  for (const markup of [COMBOBOX(), COMBOBOX().replace('<label>City <input', '<input id="i"').replace('</label>', '<label for="i">City</label>')]) {
    await fresh(markup);
    let clicks = 0;
    input().addEventListener('click', () => clicks++);
    await click($('label'));
    assert.deepEqual([clicks, isOpen()], [1, false], 'CONTROL: the platform did click the input');
    await click(input());
    assert.equal(isOpen(), true, 'CONTROL');
  }
  await fresh(COMBOBOX());
  $('label').addEventListener('click', (event) => event.preventDefault(), { once: true });
  await click($('label'));
  await click(input());
  assert.equal(isOpen(), true, 'a label press the page canceled is not remembered');
});

test('the open button\'s disabled: ours comes off with its reason or at the end, and the page\'s own stays', async () => {
  const markup = COMBOBOX().replace('<datalist', '<button data-vera-part="trigger">Show</button><datalist');
  let host = await fresh(markup);
  const trigger = () => host.querySelector('button');
  input().disabled = true;
  await settle();
  assert.equal(trigger().disabled, true, 'CONTROL: ours');
  input().disabled = false;
  await settle();
  assert.equal(trigger().disabled, false);
  trigger().disabled = true;
  await settle();
  assert.equal(trigger().disabled, true, 'the page disabled it while served');
  input().readOnly = true;
  await settle();
  input().readOnly = false;
  await settle();
  assert.equal(trigger().disabled, true, 'and the input\'s own coming and going leaves that');
  host.remove();
  await settle();
  assert.equal(trigger().disabled, true, 'and so does the end');
  host = await fresh(markup.replace('<button', '<button disabled'));
  trigger().disabled = false;
  await settle();
  host.remove();
  await settle();
  assert.equal(trigger().disabled, false, 'nor is what it was at first written back');
  host = await fresh(markup);
  input().disabled = true;
  await settle();
  host.remove();
  await settle();
  assert.equal(trigger().disabled, false, 'CONTROL: ours comes off at the end');
});

test('what a text finds: any part of the value or the label, case and marks aside, in document order', async () => {
  await fresh(COMBOBOX());
  for (const [text, found] of [
    ['p', ['Paris France', 'São Paulo', 'Porto']],
    ['PAUL', ['São Paulo']],
    ['sao', ['São Paulo']],
    ['fran', ['Paris France']],
    [' oslo ', ['Oslo']],
  ]) {
    await type(text);
    assert.deepEqual([isOpen(), rows()], [true, found], text);
  }
  await type('xyz');
  assert.equal(isOpen(), false, 'nothing found, nothing shown');
  await type('');
  assert.equal(rows().length, 4);
});

test('what a text finds: each word of it, in any order (CONTROL: a word that is not there finds nothing)', async () => {
  await fresh(COMBOBOX());
  await type('paulo sao');
  assert.deepEqual([isOpen(), rows()], [true, ['São Paulo']]);
  await type('paulo rio');
  assert.equal(isOpen(), false, 'CONTROL');
});

test('Turkish: "istanbul" finds "İstanbul" in a Turkish page', async () => {
  await fresh(`<div lang="tr">${COMBOBOX(' count-label="{total} öneri" more-label="{shown}/{total}" empty-label="Öneri yok" loading-label="Yükleniyor"', '<option>İstanbul</option><option>Ankara</option>')}</div>`);
  await type('istanbul');
  assert.deepEqual(rows(), ['İstanbul']);
  assert.deepEqual(said, []);
});

test('an option is text and never markup; an empty one is left out', async () => {
  await fresh(COMBOBOX('', '<option value="&lt;img src=x&gt;">&lt;b&gt;B&lt;/b&gt;</option><option value=""></option>'));
  await press('ArrowDown');
  assert.deepEqual(rows(), ['*<img src=x> <b>B</b>']);
  assert.equal(list().querySelector('img, b'), null);
});

test('arrows open, move, and wrap through the input; the active row is pointed at and selected', async () => {
  await fresh(COMBOBOX());
  assert.equal((await press('ArrowDown')).defaultPrevented, true);
  assert.deepEqual([pointed(), rows()[0]], ['Oslo', '*Oslo']);
  await press('ArrowUp');
  assert.equal(pointed(), null, 'the input itself');
  assert.equal(rows().some((row) => row.startsWith('*')), false);
  await press('ArrowUp');
  assert.equal(pointed(), 'Porto');
  await press('ArrowDown');
  assert.equal(pointed(), null);
  assert.equal(document.activeElement === input(), true);
});

test('the first Down or Up goes to the row that is the field\'s own text, once until the list closes; after typing it goes from the start', async () => {
  const LETTERS = '<option>A</option><option>B</option><option>C</option><option>D</option>';
  const from = async (value, ...keys) => {
    for (const key of keys) await press(key);
    const at = pointed();
    await press('Escape');
    assert.equal(input().value, value, 'CONTROL: nothing was taken');
    return at;
  };
  await fresh(COMBOBOX(' filter="none"', LETTERS, ' value="C"'));
  assert.equal(await from('C', 'ArrowDown'), 'C', 'closed: Down opens it there');
  assert.equal(await from('C', 'ArrowUp'), 'C');
  await click(input());
  assert.deepEqual([isOpen(), pointed()], [true, null], 'open, and nothing active');
  assert.equal(await from('C', 'ArrowDown', 'ArrowDown'), 'D', 'the next moves on');
  assert.equal(await from('C', 'ArrowUp', 'ArrowUp'), 'B');
  assert.equal(await from('C', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown'), 'A', 'past the end it goes through the input to the first, not back to its own');
  assert.equal(await from('C', 'ArrowDown', 'ArrowLeft', 'ArrowDown'), 'A', 'only the first');

  await type('B');
  assert.equal(await from('B', 'ArrowDown'), 'A', 'typed with the list open: from the start');
  assert.equal(await from('B', 'ArrowDown'), 'B', 'closed since, so its own again');
  await press('ArrowDown');
  await press('ArrowDown');
  await press('Enter');
  assert.equal(input().value, 'C');
  assert.equal(await from('C', 'ArrowDown'), 'C', 'after a choice, the chosen');

  input().value = 'no row';
  assert.equal(await from('no row', 'ArrowDown'), 'A', 'CONTROL: a text that is no row');
  input().value = '';
  assert.equal(await from('', 'ArrowUp'), 'D', 'CONTROL: an empty field');

  await fresh(COMBOBOX(' filter="none"', LETTERS.replace('<option>B', '<option disabled>B'), ' value="B"'));
  assert.equal(await from('B', 'ArrowDown'), 'C', 'its own is disabled: on from it');
  assert.equal(await from('B', 'ArrowUp'), 'A');
});

test('start-at: with the field empty, the first arrow goes to that row, and nothing is chosen; a text of its own, or no such row, is as without it', async () => {
  const LETTERS = '<option>A</option><option>B</option><option>C</option><option>D</option>';
  const from = async (key) => {
    await press(key);
    const at = [pointed(), input().value];
    await press('Escape');
    return at;
  };
  const host = await fresh(COMBOBOX(' filter="none" start-at="C"', LETTERS));
  await click(input());
  assert.deepEqual([isOpen(), pointed(), input().value], [true, null, ''], 'open, nothing active, nothing written');
  assert.deepEqual(await from('ArrowDown'), ['C', '']);
  assert.deepEqual(await from('ArrowUp'), ['C', '']);
  input().value = 'B';
  assert.deepEqual(await from('ArrowDown'), ['B', 'B'], 'the field\'s own text first');
  input().value = 'no row';
  assert.deepEqual(await from('ArrowDown'), ['A', 'no row'], 'a text that is no row');
  input().value = '';
  host.setAttribute('start-at', 'Z');
  assert.deepEqual(await from('ArrowDown'), ['A', ''], 'CONTROL: no such row');
});

test('the first Down goes to the field\'s own row when the rows come or are written again after the list opened', async () => {
  await fresh(COMBOBOX(' filter="none"', '', ' value="C"'));
  $('datalist').setAttribute('aria-busy', 'true');
  await click(input());
  assert.equal(isOpen(), true, 'CONTROL: open, and loading');
  $('datalist').innerHTML = '<option>A</option><option>C</option>';
  $('datalist').removeAttribute('aria-busy');
  await settle();
  await press('ArrowDown');
  assert.equal(pointed(), 'C');
});

test('Alt+Down opens without moving, Alt+Up closes', async () => {
  await fresh(COMBOBOX());
  await press('ArrowDown', { altKey: true });
  assert.deepEqual([isOpen(), pointed()], [true, null]);
  await press('ArrowUp', { altKey: true });
  assert.equal(isOpen(), false);
});

test('Enter: with nothing active it is the form\'s, the list open; with a row active it is taken, held down too', async () => {
  const host = await fresh(COMBOBOX());
  await type('o');
  assert.equal(isOpen(), true);
  assert.equal((await press('Enter')).defaultPrevented, false);
  assert.equal(input().value, 'o');
  const log = heard(host);
  await press('ArrowDown');
  assert.equal((await press('Enter')).defaultPrevented, true);
  assert.equal(input().value, 'Oslo');
  assert.equal(isOpen(), false);
  assert.equal((await press('Enter', { repeat: true })).defaultPrevented, true, 'the same press, held');
  assert.equal((await press('Enter')).defaultPrevented, false, 'CONTROL: a new press is the form\'s');
  assert.deepEqual(log, ['beforecomboboxselect', 'input', 'comboboxselect'], 'and no change of ours');
});

test('the README\'s recipe saves a settled value once: chosen and left, typed and left, left again untouched', async () => {
  const readme = readFileSync(new URL('../packages/components/combobox/README.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const recipes = [...readme.matchAll(/<!-- recipe -->\n```js\n([^]*?)```/g)].map(([, body]) => body).filter((body) => body.includes('let saved'));
  assert.equal(recipes.length, 1, 'CONTROL: the recipe is there');
  await fresh('');
  const saves = [];
  /** Its code as printed, but for the import: the element is registered here already. */
  new Function('console', recipes[0].replace(/^import .*\n/, ''))({ log: (...args) => saves.push(args.join(' ')) });
  await settle();
  input().focus();
  const log = heard($('vera-combobox'));

  await type('o');
  await press('ArrowDown');
  await press('Enter');
  assert.deepEqual(saves, ['save Oslo'], 'at the choice');
  /** jsdom fires no `change` as an input is left, so each `commit` here stands in for the engine's own. */
  await commit();
  assert.deepEqual(log.filter((name) => name !== 'input'), ['beforecomboboxselect', 'comboboxselect', 'change'], 'CONTROL: both events came');
  assert.deepEqual(saves, ['save Oslo'], 'left after the choice: no second save');

  await type('Rome');
  assert.equal(saves.length, 1, 'typing alone saves nothing');
  await commit();
  assert.deepEqual(saves, ['save Oslo', 'save Rome'], 'typed and left');
  await commit();
  assert.equal(saves.length, 2, 'left again, untouched');
});

test('the events carry the author\'s own option; a canceled choice changes nothing and leaves the list open', async () => {
  const host = await fresh(COMBOBOX());
  const details = [];
  let refuse = true;
  host.addEventListener('beforecomboboxselect', (event) => refuse && event.preventDefault());
  host.addEventListener('comboboxselect', (event) => details.push(event.detail));
  await type('fra');
  await press('ArrowDown');
  await press('Enter');
  assert.deepEqual([input().value, isOpen(), details.length], ['fra', true, 0]);
  refuse = false;
  await press('Enter');
  assert.equal(details.length, 1);
  const { option, ...rest } = details[0];
  assert.deepEqual(rest, { value: 'Paris', label: 'France', reason: 'keyboard' });
  assert.equal(option === host.querySelector('option[value="Paris"]'), true);
});

test('a press on a row takes it; pointerdown on the list is canceled, so focus stays', async () => {
  const host = await fresh(COMBOBOX());
  const reasons = [];
  host.addEventListener('comboboxselect', (event) => reasons.push(event.detail.reason));
  await click(input());
  assert.equal(isOpen(), true);
  const row = [...list().querySelectorAll('[role="option"]')][1];
  const down = new win.Event('pointerdown', { bubbles: true, cancelable: true, composed: true });
  row.firstElementChild.dispatchEvent(down);
  assert.equal(down.defaultPrevented, true);
  await click(row.firstElementChild);
  assert.deepEqual([input().value, reasons, isOpen()], ['Paris', ['pointer'], false]);
});

test('a disabled option is shown and reached, and Enter on it neither chooses nor submits', async () => {
  const host = await fresh(COMBOBOX('', '<option disabled>Oslo</option><option>Lima</option>'));
  const log = heard(host);
  await press('ArrowDown');
  assert.equal(pointed(), 'Oslo');
  assert.equal(list().querySelector('[role="option"]').getAttribute('aria-disabled'), 'true');
  assert.equal((await press('Enter')).defaultPrevented, true);
  await click(list().querySelector('[role="option"]'));
  assert.deepEqual([input().value, log], ['', []]);
  await press('ArrowDown');
  await press('Enter');
  assert.equal(input().value, 'Lima', 'CONTROL: the next one is taken');
});

test('any change of the text, and Left, Right, Home and End, clear the active row first; those keys stay the caret\'s', async () => {
  await fresh(COMBOBOX());
  for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
    await press('ArrowDown');
    assert.equal(pointed(), 'Oslo', `CONTROL: ${key}`);
    assert.equal((await press(key)).defaultPrevented, false);
    assert.equal(pointed(), null, key);
  }
  await press('ArrowDown');
  let atEdit = 'not asked';
  input().addEventListener('beforeinput', () => (atEdit = pointed()));
  input().dispatchEvent(new win.InputEvent('beforeinput', { bubbles: true, inputType: 'deleteContentBackward' }));
  assert.equal(atEdit, null, 'gone before the text changes');
});

test('keys are left alone during a composition, by isComposing and by 229; the suggestions follow the text', async () => {
  await fresh(COMBOBOX());
  await type('p', 'insertCompositionText', { isComposing: true });
  assert.deepEqual(rows(), ['Paris France', 'São Paulo', 'Porto']);
  for (const more of [{ isComposing: true }, { keyCode: 229 }])
    for (const key of ['ArrowDown', 'Enter']) {
      assert.equal((await press(key, more)).defaultPrevented, false, key);
      assert.equal(pointed(), null, key);
    }
  await press('ArrowDown');
  assert.equal(pointed(), 'Paris France', 'CONTROL: the same key, no composition');
  assert.equal((await press('Enter', { keyCode: 229 })).defaultPrevented, false);
  assert.equal(input().value, 'p', 'the Enter that ends a composition takes nothing');
});

test('Escape closes and is heard by nothing else; closed, it goes on; Tab closes and is not canceled', async () => {
  await fresh(COMBOBOX());
  let outside = 0;
  const count = () => outside++;
  document.body.addEventListener('keydown', count);
  await press('ArrowDown', { altKey: true });
  outside = 0;
  const first = await press('Escape');
  assert.deepEqual([first.defaultPrevented, isOpen(), outside], [true, false, 0]);
  const second = await press('Escape');
  assert.deepEqual([second.defaultPrevented, outside], [false, 1]);
  await press('ArrowDown');
  const tab = await press('Tab');
  assert.deepEqual([tab.defaultPrevented, isOpen(), input().value], [false, false, '']);
  document.body.removeEventListener('keydown', count);
});

test('the active row follows its value when the rows are rewritten; gone, nothing is active and Enter is the form\'s', async () => {
  await fresh(COMBOBOX(' filter="none"'));
  await press('ArrowDown');
  await press('ArrowDown');
  assert.equal(pointed(), 'Paris France');
  const before = list().querySelector('[aria-selected="true"]');
  $('datalist').innerHTML = '<option>Lima</option><option>Quito</option><option value="Paris">France</option>';
  await settle();
  assert.equal(pointed(), 'Paris France');
  assert.equal(list().querySelector('[aria-selected="true"]') === before, true, 'the same node, so it is not read again');
  $('datalist').innerHTML = '<option>Lima</option><option>Quito</option>';
  await settle();
  assert.deepEqual([pointed(), isOpen()], [null, true]);
  assert.equal((await press('Enter')).defaultPrevented, false);
  assert.equal(input().value, '');
});

test('filter="none" shows every option, and an answer that comes after an empty one opens the list again', async () => {
  await fresh(COMBOBOX(' filter="none"'));
  await type('zzz');
  assert.equal(rows().length, 4);
  $('datalist').innerHTML = '';
  await settle();
  assert.equal(isOpen(), false);
  $('datalist').innerHTML = '<option>Lima</option>';
  await settle();
  assert.deepEqual([isOpen(), rows()], [true, ['Lima']]);
  await press('Escape');
  $('datalist').innerHTML = '<option>Quito</option>';
  await settle();
  assert.equal(isOpen(), false, 'dismissed, a late answer opens nothing');
});

test('aria-busy on the datalist shows the loading line, with the old rows', async () => {
  await fresh(COMBOBOX(' filter="none" loading-label="Wait"'));
  await type('o');
  const more = () => list().querySelector('[data-vera-part="more"]');
  assert.equal(more().hidden, true, 'CONTROL');
  $('datalist').setAttribute('aria-busy', 'true');
  await settle();
  assert.deepEqual([more().hidden, more().textContent, rows().length, list().getAttribute('aria-busy')], [false, 'Wait', 4, 'true']);
  $('datalist').removeAttribute('aria-busy');
  await settle();
  assert.deepEqual([more().hidden, list().hasAttribute('aria-busy')], [true, false]);
});

test('100 rows are drawn at most, and "100 of 412" is seen and said; the count is said once typing rests', async () => {
  await fresh(COMBOBOX('', Array.from({ length: 412 }, (_, at) => `<option>Room ${at}</option>`).join('')));
  await type('room');
  assert.equal(rows().length, 100);
  const more = list().querySelector('[data-vera-part="more"]');
  assert.deepEqual([more.hidden, more.textContent, more.getAttribute('aria-hidden')], [false, '100 of 412', 'true']);
  assert.equal(spoken().includes('100 of 412'), false, 'CONTROL: not while typing');
  await wait(1500);
  assert.ok(spoken().includes('100 of 412'), spoken());
  await type('room 41');
  await wait(1500);
  /** Each word anywhere, as the README says: 41, 141, 241, 341, 410 and 411. */
  assert.ok(spoken().includes('Suggestions: 6'), spoken());
  await type('room x');
  await wait(1500);
  assert.ok(spoken().includes('No suggestions'), spoken());
});

test('auto-highlight marks the first that can be chosen once forward typing rests, and never after a deletion', async () => {
  await fresh(COMBOBOX(' auto-highlight', '<option disabled>Porto</option><option>Paris</option>'));
  await type('p');
  assert.equal(pointed(), null, 'not at once');
  await wait(600);
  assert.equal(pointed(), 'Paris');
  await type('pa');
  await type('p', 'deleteContentBackward');
  await wait(600);
  assert.deepEqual([pointed(), isOpen()], [null, true]);
  await fresh(COMBOBOX());
  await type('p');
  await wait(600);
  assert.equal(pointed(), null, 'CONTROL: without the attribute');
});

test('the open button shows every suggestion whatever the text, closes again, and is no tab stop', async () => {
  const host = await fresh('<vera-combobox><label>City <input list="c" value="Oslo"></label><button data-vera-part="trigger">Show</button><datalist id="c"><option>Oslo</option><option>Lima</option></datalist></vera-combobox>');
  const trigger = $('[data-vera-part="trigger"]');
  assert.deepEqual([trigger.type, trigger.getAttribute('tabindex'), trigger.getAttribute('aria-expanded')], ['button', '-1', 'false']);
  await click(input());
  assert.deepEqual(rows(), ['Oslo'], 'CONTROL: a press on the input filters');
  await click(trigger);
  assert.equal(isOpen(), false);
  await click(trigger);
  assert.deepEqual([rows(), trigger.getAttribute('aria-expanded')], [['Oslo', 'Lima'], 'true']);
  input().disabled = true;
  await settle();
  assert.deepEqual([trigger.disabled, isOpen()], [true, false]);
  host.remove();
  await settle();
  assert.deepEqual([trigger.disabled, trigger.hasAttribute('tabindex')], [false, false]);
});

test('a read-only or disabled input opens nothing', async () => {
  for (const attribute of ['readonly', 'disabled']) {
    await fresh(COMBOBOX('', CITIES, ` ${attribute}`));
    await press('ArrowDown');
    await click(input());
    assert.equal(isOpen(), false, attribute);
  }
  await fresh(COMBOBOX());
  await press('ArrowDown');
  assert.equal(isOpen(), true, 'CONTROL');
});

test('autofill, a spelling correction and a script\'s event open nothing', async () => {
  await fresh(COMBOBOX());
  input().value = 'p';
  input().dispatchEvent(new win.Event('input', { bubbles: true }));
  await settle();
  await type('pa', 'insertReplacementText');
  assert.equal(isOpen(), false);
  await type('p');
  assert.equal(isOpen(), true, 'CONTROL');
});

test('rows of the author\'s own: value, text, a heading left alone, filtered by hidden, and all of it taken off again', async () => {
  const markup = '<vera-combobox><label>Fruit <input></label><ul data-vera-part="list"><li role="presentation">In season</li><li data-value="apple"><b>Apple</b>, red</li><li>Pear</li><li aria-disabled="true">Plum</li></ul></vera-combobox>';
  const host = await fresh(markup);
  const ul = $('ul');
  assert.equal(list() === ul, true);
  await type('red');
  assert.deepEqual(rows(), ['Apple, red']);
  assert.equal($('li[role="presentation"]').hidden, false);
  await press('ArrowDown');
  await press('Enter');
  assert.equal(input().value, 'apple');
  await type('p');
  ul.insertAdjacentHTML('afterbegin', '<li>Grape</li>');
  await settle();
  assert.deepEqual(rows(), ['Grape', 'Apple, red', 'Pear', 'Plum']);
  host.remove();
  await settle();
  assert.equal(same(host, markup.replace('<li role="presentation">', '<li>Grape</li><li role="presentation">')), true, host.outerHTML);
});

test('strict: refused at change with the text kept, pardoned as soon as it is a suggestion, in any case', async () => {
  await fresh(COMBOBOX(' strict strict-message="No such city"'));
  await type('Osl');
  assert.equal(input().validity.valid, true, 'not while typing');
  await commit();
  assert.deepEqual([input().validationMessage, input().value], ['No such city', 'Osl']);
  await type('OSLO');
  assert.equal(input().validity.valid, true);
  await commit();
  assert.deepEqual([input().validity.valid, input().value], [true, 'OSLO'], 'and the text is left alone');
  await type('sao paulo');
  await commit();
  assert.equal(input().validity.valid, false, 'a missing mark is another text');
  await type('');
  await commit();
  assert.equal(input().validity.valid, true, 'empty is required\'s to judge');
  await fresh(COMBOBOX());
  await type('Osl');
  await commit();
  assert.equal(input().validity.valid, true, 'CONTROL: without strict');
});

test('strict: the page\'s own message is never replaced or cleared; ours goes when the element does', async () => {
  const host = await fresh(COMBOBOX(' strict'));
  const field = input();
  field.setCustomValidity('Taken');
  await type('zz');
  await commit();
  assert.equal(field.validationMessage, 'Taken');
  await type('Oslo');
  await commit();
  assert.equal(field.validationMessage, 'Taken');
  field.setCustomValidity('');
  await type('zz');
  await commit();
  assert.equal(field.validationMessage, 'Choose one of the suggestions.', 'CONTROL: ours');
  host.remove();
  await settle();
  assert.equal(field.validity.valid, true);
});

test('strict with filter="none": a choice stays valid when the page\'s next list lacks it; nothing is judged while loading', async () => {
  await fresh(COMBOBOX(' strict filter="none"'));
  await press('ArrowDown');
  await press('Enter');
  $('datalist').innerHTML = '<option>Lima</option>';
  await commit();
  assert.deepEqual([input().value, input().validity.valid], ['Oslo', true]);
  $('datalist').setAttribute('aria-busy', 'true');
  await type('zz');
  await commit();
  assert.equal(input().validity.valid, true, 'loading');
  $('datalist').removeAttribute('aria-busy');
  await settle();
  assert.equal(input().validity.valid, false, 'judged when the answer is there');
});

test('a form\'s reset closes the list and takes our message off, a task later', async () => {
  await fresh(`<form>${COMBOBOX(' strict')}</form>`);
  await type('zz');
  await commit();
  await type('o');
  assert.deepEqual([input().validity.valid, isOpen()], [false, true], 'CONTROL');
  $('form').reset();
  await settle();
  assert.deepEqual([input().value, input().validity.valid, isOpen()], ['', true, false]);
});

test('a reset the page canceled leaves a refused text refused (CONTROL: one it lets through takes it off)', async () => {
  await fresh(`<form>${COMBOBOX(' strict')}</form>`);
  await type('zz');
  await commit();
  $('form').addEventListener('reset', (event) => event.preventDefault(), { once: true });
  $('form').reset();
  await settle();
  await type('zzz');
  assert.deepEqual([input().value, input().validity.valid], ['zzz', false]);
  $('form').reset();
  await settle();
  assert.deepEqual([input().value, input().validity.valid], ['', true], 'CONTROL');
});

test('a page that cancels a reset, asks, and resets from inside its listener takes our message off (CONTROL: refused before)', async () => {
  await fresh(`<form>${COMBOBOX(' strict')}</form>`);
  await type('zz');
  await commit();
  assert.equal(input().validity.customError, true, 'CONTROL');
  $('form').addEventListener('reset', (event) => (event.preventDefault(), $('form').reset()), { once: true });
  $('form').reset();
  await settle();
  assert.deepEqual([input().value, input().validity.customError], ['', false]);
});

test('it is placed by the part "box" around the input, else by <vera-input>\'s box, else by the input; a box beside the input is none', async () => {
  const rect = win.Element.prototype.getBoundingClientRect;
  /** jsdom lays nothing out, so each box says its own place and width, as `data-at`. */
  win.Element.prototype.getBoundingClientRect = function () {
    const [left, width] = (this.getAttribute('data-at') ?? '0 0').split(' ').map(Number);
    return { left, width, x: left, right: left + width, top: 0, y: 0, bottom: 0, height: 0 };
  };
  const placed = async (around) => {
    await fresh(`<div data-vera-part="box" data-at="99 999"><vera-combobox>${around}<datalist id="c">${CITIES}</datalist></vera-combobox></div>`);
    await click(input());
    assert.equal(isOpen(), true);
    const { left, minWidth } = list().style;
    return [left, minWidth];
  };
  const INPUT = '<input list="c" aria-label="City" data-at="40 100">';
  try {
    assert.deepEqual(await placed(INPUT), ['40px', '100px'], 'the input; a box outside the element is not its own');
    assert.deepEqual(await placed(`<div data-vera-input-host data-at="30 200">${INPUT}</div>`), ['30px', '200px'], "vera-input's");
    assert.deepEqual(await placed(`<div data-vera-part="box" data-at="20 300"><div data-vera-input-host data-at="30 200">${INPUT}</div></div>`), ['20px', '300px'], 'the part, over both');
    assert.deepEqual(await placed(`<div data-vera-part="box" data-at="20 300"></div>${INPUT}`), ['40px', '100px'], 'CONTROL: beside it');
  } finally {
    win.Element.prototype.getBoundingClientRect = rect;
  }
});

test('a press outside closes it; one refused in beforetoggle is not taken for open', async () => {
  const host = await fresh(`${COMBOBOX()}<p>outside</p>`);
  await click(input());
  assert.equal(isOpen(), true);
  $('p').dispatchEvent(new win.Event('pointerdown', { bubbles: true, composed: true }));
  assert.deepEqual([isOpen(), input().getAttribute('aria-expanded')], [false, 'false']);
  list().addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true });
  await click(input());
  assert.deepEqual([isOpen(), input().getAttribute('aria-expanded')], [false, 'false']);
  await click(input());
  assert.equal(input().getAttribute('aria-expanded'), 'true', 'CONTROL');
  assert.ok(host.isConnected);
});

test('an input appended after the host, and one swapped, are served; the old one is let go', async () => {
  const host = await fresh('<vera-combobox><datalist id="c"><option>Oslo</option></datalist></vera-combobox>');
  said.length = 0;
  host.insertAdjacentHTML('beforeend', '<input list="c" aria-label="City">');
  await settle();
  const first = input();
  await press('ArrowDown');
  assert.deepEqual(rows(), ['*Oslo']);
  const second = document.createElement('input');
  second.setAttribute('list', 'c');
  second.setAttribute('aria-label', 'City');
  first.replaceWith(second);
  await settle();
  assert.equal(same(first, '<input list="c" aria-label="City">'), true, first.outerHTML);
  assert.equal(host.querySelectorAll('[data-vera-part="list"]').length, 1);
  await press('ArrowDown');
  assert.equal(pointed(), 'Oslo');
});

test('an engine with no popovers keeps its own datalist', async () => {
  const { showPopover } = win.HTMLElement.prototype;
  delete win.HTMLElement.prototype.showPopover;
  try {
    const host = await fresh(COMBOBOX());
    assert.equal(host.outerHTML, COMBOBOX());
  } finally {
    win.HTMLElement.prototype.showPopover = showPopover;
  }
  await fresh(COMBOBOX());
  assert.equal(input().hasAttribute('list'), false, 'CONTROL');
});

test('development says what the markup lacks, and production nothing', async () => {
  const CASES = [
    ['<vera-combobox><input type="checkbox"></vera-combobox>', ['combobox-no-input']],
    ['<vera-combobox><input list="c"><datalist id="c"></datalist></vera-combobox>', ['combobox-no-name']],
    ['<vera-combobox><input aria-label="City"></vera-combobox>', ['combobox-no-suggestions']],
    ['<vera-combobox><input aria-label="City" list="none"></vera-combobox>', ['combobox-no-suggestions']],
    ['<label>City <vera-combobox><input list="c"><datalist id="c"></datalist></vera-combobox></label>', ['combobox-in-label']],
    [COMBOBOX().replace('<datalist', '<button data-vera-part="trigger"></button><datalist'), ['combobox-trigger-no-name']],
    [`<div lang="fr">${COMBOBOX()}</div>`, ['combobox-english-words']],
    [COMBOBOX(), []],
  ];
  for (const [markup, expected] of CASES) {
    await fresh(markup);
    assert.deepEqual(codes(), isProduction ? [] : expected, markup);
  }
});

const STOPS =
  '<option>Anywhere</option><optgroup label="Europe"><option>Oslo</option><option>Porto</option></optgroup><optgroup label="Asia" disabled><option>Osaka</option></optgroup><optgroup label="Europe"><option>Paris</option></optgroup><optgroup><option>Lima</option></optgroup>';
/** The list as drawn: a group as its name and its rows. */
const drawn = () =>
  [...list().children]
    .filter((node) => node.getAttribute('data-vera-part') !== 'more')
    .map((node) => (node.getAttribute('role') === 'group' ? [node.getAttribute('aria-label'), ...[...node.querySelectorAll('[role="option"]')].map((row) => row.textContent)] : node.textContent));

test('an <optgroup> is a named group: one with no match is not shown, two of one name stay two, one with no label adds nothing', async () => {
  await fresh(COMBOBOX('', STOPS));
  await press('ArrowDown', { altKey: true });
  assert.deepEqual(drawn(), ['Anywhere', ['Europe', 'Oslo', 'Porto'], ['Asia', 'Osaka'], ['Europe', 'Paris'], 'Lima']);
  const heading = list().querySelector('[data-vera-part="group-label"]');
  assert.deepEqual([heading.textContent, heading.getAttribute('aria-hidden'), heading.hasAttribute('role'), heading.id], ['Europe', 'true', false, '']);
  await type('p');
  assert.deepEqual(drawn(), [['Europe', 'Porto'], ['Europe', 'Paris']]);
  await type('europe');
  assert.equal(isOpen(), false, 'a heading is not searched');
  await fresh(COMBOBOX());
  await press('ArrowDown', { altKey: true });
  assert.deepEqual([drawn().length, list().querySelector('[role="group"]')], [4, null], 'CONTROL: no <optgroup>, no group');
});

test('the arrows go over the rows of every group in order, past the headings; a press on a heading takes nothing; a disabled group\'s row cannot be chosen', async () => {
  const host = await fresh(COMBOBOX('', STOPS));
  const log = heard(host);
  const walked = [];
  for (let i = 0; i < 7; i++) {
    await press('ArrowDown');
    walked.push(pointed());
  }
  assert.deepEqual(walked, ['Anywhere', 'Oslo', 'Porto', 'Osaka', 'Paris', 'Lima', null]);
  await click(list().querySelector('[data-vera-part="group-label"]'));
  assert.deepEqual([input().value, isOpen()], ['', true]);
  for (let i = 0; i < 4; i++) await press('ArrowDown');
  assert.equal(pointed(), 'Osaka', 'CONTROL');
  await press('Enter');
  assert.deepEqual([input().value, log], ['', []]);
  await press('ArrowDown');
  await press('Enter');
  assert.equal(input().value, 'Paris', 'CONTROL: the next one is taken');
});

test('the count and the 100 drawn are of rows, not of groups', async () => {
  const group = (name, count) => `<optgroup label="${name}">${Array.from({ length: count }, (_, at) => `<option>${name} ${at}</option>`).join('')}</optgroup>`;
  await fresh(COMBOBOX('', group('Room', 60) + group('Hall', 352)));
  await press('ArrowDown', { altKey: true });
  assert.equal(rows().length, 100);
  assert.deepEqual(drawn().map((each) => [each[0], each.length - 1]), [['Room', 60], ['Hall', 40]]);
  assert.equal(list().querySelector('[data-vera-part="more"]').textContent, '100 of 412');
});

test('the same groups written again keep every node and the active row; a new label renames, and options taken out of a group leave it', async () => {
  await fresh(COMBOBOX(' filter="none"', STOPS));
  await press('ArrowDown');
  await press('ArrowDown');
  const nodes = () => [...list().querySelectorAll('*')];
  const before = nodes();
  $('datalist').innerHTML = STOPS;
  await settle();
  assert.equal(nodes().length === before.length && nodes().every((node, at) => node === before[at]), true, 'the same nodes, in the same places');
  assert.equal(pointed(), 'Oslo');
  $('optgroup').label = 'Nordic';
  await settle();
  assert.deepEqual([drawn()[1], pointed()], [['Nordic', 'Oslo', 'Porto'], 'Oslo']);
  $('datalist').innerHTML = '<option>Oslo</option><option>Porto</option>';
  await settle();
  assert.deepEqual([drawn(), pointed(), list().querySelector('[role="group"]')], [['Oslo', 'Porto'], 'Oslo', null]);
});

/** The text, with its selection in brackets. */
const completed = () => {
  const { value, selectionStart, selectionEnd } = input();
  return selectionStart === selectionEnd ? value : `${value.slice(0, selectionStart)}[${value.slice(selectionStart, selectionEnd)}]${value.slice(selectionEnd)}`;
};

test('complete-inline adds the rest of the first suggestion that starts with the text, selected; the list stays the typed text\'s', async () => {
  const host = await fresh(COMBOBOX(' complete-inline'));
  assert.equal(input().getAttribute('aria-autocomplete'), 'both');
  const events = [];
  host.addEventListener('input', () => events.push([input().value, input().value.slice(0, input().selectionStart)]));
  await type('o');
  assert.equal(completed(), 'o[slo]');
  assert.deepEqual([rows(), pointed()], [['Oslo', 'São Paulo', 'Porto'], null]);
  assert.deepEqual(events, [['o', 'o'], ['oslo', 'o']], 'the letter, then the completion, once each');
  $('datalist').insertAdjacentHTML('beforeend', '<option>Lyon</option>');
  await settle();
  assert.deepEqual(rows(), ['Oslo', 'São Paulo', 'Porto', 'Lyon'], 'drawn again, by the typed text');
  await fresh(COMBOBOX());
  await type('o');
  assert.deepEqual([completed(), input().getAttribute('aria-autocomplete')], ['o', 'list'], 'CONTROL: without the attribute');
});

test('complete-inline: what was typed stays as typed, case and marks aside; a label is not completed, nor a suggestion that only holds the text', async () => {
  await fresh(COMBOBOX(' complete-inline', '<option>Harp</option><option>Piano</option><option value="Paris">France</option><option>São Paulo</option><option>Ame\u0301lie</option><option>İzmir</option>'));
  for (const [text, whole] of [
    ['p', 'p[iano]'],
    ['PAR', 'PAR[is]'],
    ['sao', 'sao[ Paulo]'],
    ['SÃO P', 'SÃO P[aulo]'],
    ['ame', 'ame[lie]'],
    ['iz', 'iz[mir]'],
    ['fra', 'fra'],
    ['arp', 'arp'],
    ['piano', 'piano'],
  ]) {
    await type(text);
    assert.equal(completed(), whole, text);
  }
});

test('complete-inline: never after a deletion, a paste or in a composition, nor with the caret inside the text', async () => {
  await fresh(COMBOBOX(' complete-inline'));
  for (const [how, more] of [
    ['deleteContentBackward', {}],
    ['insertFromPaste', {}],
    ['insertReplacementText', {}],
    ['insertCompositionText', { isComposing: true }],
    ['insertText', { isComposing: true }],
  ]) {
    await type('o', how, more);
    assert.equal(completed(), 'o', how);
    await type('o');
    assert.equal(completed(), 'o[slo]', `CONTROL: ${how}`);
  }
  input().value = 'os';
  input().setSelectionRange(1, 1);
  input().dispatchEvent(new win.InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  await settle();
  assert.equal(input().value, 'os');
});

test('complete-inline: never from a disabled option, nor past maxlength, nor to a text strict refuses', async () => {
  await fresh(COMBOBOX(' complete-inline', '<option disabled>Oslo</option><optgroup label="Closed" disabled><option>Osorno</option></optgroup><option>Osaka</option>'));
  await type('os');
  assert.equal(completed(), 'os[aka]');
  await type('osl');
  assert.equal(completed(), 'osl');
  await fresh(COMBOBOX(' complete-inline', CITIES, ' maxlength="3"'));
  await type('o');
  assert.equal(completed(), 'o');
  await fresh(COMBOBOX(' complete-inline', CITIES, ' maxlength="4"'));
  await type('o');
  assert.equal(completed(), 'o[slo]', 'CONTROL: it fits');
  await fresh(COMBOBOX(' complete-inline strict'));
  await type('sao');
  assert.equal(completed(), 'sao', '"sao Paulo" would be refused');
  await type('são');
  assert.equal(completed(), 'são[ Paulo]', 'CONTROL');
  await commit();
  assert.equal(input().validity.valid, true);
});

test('complete-inline: Escape gives the typed text back and closes, in one edit; Enter and Tab keep the whole text and are not canceled', async () => {
  const host = await fresh(COMBOBOX(' complete-inline'));
  await type('o');
  const log = heard(host);
  const escape = await press('Escape');
  assert.deepEqual([completed(), isOpen(), escape.defaultPrevented, log], ['o', false, true, ['input']]);
  assert.equal((await press('Escape')).defaultPrevented, false, 'CONTROL: the next one is not ours');
  await type('o');
  log.length = 0;
  const enter = await press('Enter');
  assert.deepEqual([completed(), isOpen(), enter.defaultPrevented, log], ['oslo', false, false, []], 'and the caret is after it');
  await type('o');
  assert.equal(completed(), 'o[slo]', 'CONTROL: again');
  const tab = await press('Tab');
  assert.deepEqual([input().value, isOpen(), tab.defaultPrevented], ['oslo', false, false]);
});

test('complete-inline: an Enter before the completion came submits the text as typed, and nothing is added after it', async () => {
  await fresh(COMBOBOX(' complete-inline'));
  input().value = 'o';
  input().dispatchEvent(new win.InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  const event = new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  input().dispatchEvent(event);
  assert.deepEqual([input().value, event.defaultPrevented], ['o', false]);
  await settle();
  assert.equal(input().value, 'o');
});

test('complete-inline: an arrow leaves the text and moves to a row, which Enter takes; with auto-highlight the row completed from is the active one', async () => {
  const PLAY = '<option>Harp</option><option>Piano</option>';
  await fresh(COMBOBOX(' complete-inline', PLAY));
  await type('p');
  await press('ArrowDown');
  assert.deepEqual([completed(), pointed()], ['p[iano]', 'Harp']);
  await press('Enter');
  assert.equal(completed(), 'Harp');
  await fresh(COMBOBOX(' complete-inline auto-highlight', PLAY));
  await type('p');
  await wait(600);
  assert.equal(pointed(), 'Piano');
  await press('Enter');
  assert.equal(completed(), 'Piano', 'its own capitals');
  await fresh(COMBOBOX(' auto-highlight', PLAY));
  await type('p');
  await wait(600);
  assert.equal(pointed(), 'Harp', 'CONTROL: the first one, without it');
});

test('complete-inline may come and go: aria-autocomplete follows, and comes off at the end; the author\'s own stays', async () => {
  const host = await fresh(COMBOBOX());
  const field = input();
  assert.equal(field.getAttribute('aria-autocomplete'), 'list', 'CONTROL');
  host.setAttribute('complete-inline', '');
  await settle();
  assert.equal(field.getAttribute('aria-autocomplete'), 'both');
  host.removeAttribute('complete-inline');
  await settle();
  assert.equal(field.getAttribute('aria-autocomplete'), 'list');
  host.remove();
  await settle();
  assert.equal(field.hasAttribute('aria-autocomplete'), false);
  await fresh(COMBOBOX(' complete-inline', CITIES, ' aria-autocomplete="inline"'));
  assert.equal(input().getAttribute('aria-autocomplete'), 'inline');
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<div data-vera-combobox>/);
});
