/**
 * **<vera-toolbar> over the author's own controls**, through its real bundle in jsdom: the role and tab stops it writes
 * at connect, the arrows, Home and End, a field keeping the keys its caret needs (and losing them at its edge), pressed
 * toggles and radios with their cancelable event pair, separators, what is not an item, what it warns (once, with a
 * code), and its listeners gone with the element. jsdom has no layout, no `:dir()` from layout and no focus ring: right
 * to left, visibility skipping and the look are an engine's to answer. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('error', (...args) => said.push(String(args[0])));
virtualConsole.on('warn', (...args) => said.push(String(args[0])));
virtualConsole.on('jsdomError', (error) => said.push(String(error.stack ?? error)));
console.warn = (...args) => said.push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;

const { flush } = await load('core');
await load('vera-components/toolbar');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const FORMAT =
  '<button id="bold" type="button" aria-pressed="false">Bold</button>' +
  '<button id="italic" type="button" aria-pressed="false">Italic</button>' +
  '<hr id="rule">' +
  '<span role="radiogroup" aria-label="Align">' +
  '<button id="left" type="button" role="radio" aria-checked="true">Left</button>' +
  '<button id="center" type="button" role="radio" aria-checked="false">Center</button>' +
  '</span>' +
  '<input id="find" aria-label="Find" value="abc">';
const mount = async (inner = FORMAT, attributes = 'aria-label="Formatting"') => {
  const holder = doc.createElement('div');
  holder.innerHTML = `<vera-toolbar ${attributes}>${inner}</vera-toolbar>`;
  doc.body.append(holder);
  await settle();
  return holder.firstElementChild;
};
const drop = (el) => el.parentElement.remove();
const byId = (el, id) => el.querySelector(`#${id}`);
const key = (target, name, init = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
const stops = (el) => [...el.querySelectorAll('[tabindex="0"]')].map((item) => item.id);
const saidOnce = (code) => {
  const lines = said.splice(0);
  if (isProduction) return assert.deepEqual(lines, [], 'production: nothing said');
  assert.equal(lines.length, 1, lines.join(' | '));
  assert.match(lines[0], code);
  assert.match(lines[0], /^\[vera\] /);
};

test('at connect: role="toolbar", no tabindex until focus enters, then one tab stop where it landed; separators turned across; nothing is said', async () => {
  said.length = 0;
  const el = await mount();
  assert.equal(el.getAttribute('role'), 'toolbar');
  assert.equal(el.hasAttribute('aria-orientation'), false, 'horizontal is the role default, so it is not written');
  assert.equal(el.querySelectorAll('[tabindex]').length, 0, 'nothing written at connect: each control is its own stop, as served');
  byId(el, 'bold').focus();
  assert.deepEqual(stops(el), ['bold']);
  assert.equal(el.querySelectorAll('[tabindex="-1"]').length, 4, 'every other control is out of the Tab order');
  assert.equal(byId(el, 'rule').getAttribute('role'), 'separator');
  assert.equal(byId(el, 'rule').getAttribute('aria-orientation'), 'vertical');
  assert.deepEqual(said.splice(0), []);
  drop(el);
});

test('Right and Left move between controls and wrap; Home and End go to the ends', async () => {
  const el = await mount();
  const bold = byId(el, 'bold');
  bold.focus();
  assert.equal(key(bold, 'ArrowRight'), false, 'a key the toolbar handles is preventDefaulted');
  assert.equal(doc.activeElement.id, 'italic');
  key(doc.activeElement, 'ArrowRight');
  assert.equal(doc.activeElement.id, 'left', 'into the radio group: each radio is a toolbar item');
  key(doc.activeElement, 'Home');
  assert.equal(doc.activeElement.id, 'bold');
  key(doc.activeElement, 'End');
  assert.equal(doc.activeElement.id, 'find', 'End from a button reaches the last control (from a field, Home and End are the field\'s)');
  bold.focus();
  key(doc.activeElement, 'ArrowLeft');
  assert.equal(doc.activeElement.id, 'find', 'wraps past the start');
  assert.deepEqual(stops(el), ['find'], 'the tab stop follows focus');
  drop(el);
});

test('a text field keeps Left while its caret can move back, and leaves at its start; keeps Home and End always', async () => {
  const el = await mount();
  const find = byId(el, 'find');
  find.focus();
  find.setSelectionRange(2, 2);
  assert.equal(key(find, 'ArrowLeft'), true, 'kept: not preventDefaulted, so the caret moves');
  assert.equal(doc.activeElement, find);
  assert.equal(key(find, 'Home'), true, 'Home is the field\'s');
  assert.equal(doc.activeElement, find);
  find.setSelectionRange(0, 2);
  assert.equal(key(find, 'ArrowLeft'), true, 'a selection collapses first');
  assert.equal(doc.activeElement, find);
  find.setSelectionRange(0, 0);
  assert.equal(key(find, 'ArrowLeft'), false, 'at the start, Left leaves the field');
  assert.equal(doc.activeElement.id, 'center');
  drop(el);
});

test('a text field keeps Right until its end, then Right leaves (wrapping to the first control)', async () => {
  const el = await mount();
  const find = byId(el, 'find');
  find.focus();
  find.setSelectionRange(1, 1);
  assert.equal(key(find, 'ArrowRight'), true);
  assert.equal(doc.activeElement, find);
  find.setSelectionRange(3, 3);
  assert.equal(key(find, 'ArrowRight'), false);
  assert.equal(doc.activeElement.id, 'bold');
  drop(el);
});

test('a button keeps nothing: the plant for the field rows (the same keys on a button move at once)', async () => {
  const el = await mount();
  const center = byId(el, 'center');
  center.focus();
  assert.equal(key(center, 'ArrowLeft'), false);
  assert.equal(doc.activeElement.id, 'left');
  drop(el);
});

test('with toggles: a pressed toggle flips on a press, after a cancelable beforetoolbartoggle, then toolbartoggle with the new state', async () => {
  const el = await mount(FORMAT, 'aria-label="Formatting" toggles');
  const bold = byId(el, 'bold');
  const seen = [];
  el.addEventListener('beforetoolbartoggle', (event) => seen.push(['before', event.detail.item.id, event.detail.on, event.detail.reason]));
  el.addEventListener('toolbartoggle', (event) => seen.push(['after', event.detail.item.id, event.detail.on, bold.getAttribute('aria-pressed')]));
  bold.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  assert.equal(bold.getAttribute('aria-pressed'), 'true');
  bold.click();
  assert.equal(bold.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(seen, [
    ['before', 'bold', true, 'pointer'],
    ['after', 'bold', true, 'true'],
    ['before', 'bold', false, 'keyboard'],
    ['after', 'bold', false, 'false'],
  ]);
  const stop = (event) => event.preventDefault();
  el.addEventListener('beforetoolbartoggle', stop);
  bold.click();
  assert.equal(bold.getAttribute('aria-pressed'), 'false', 'a canceled toggle stays as it was');
  drop(el);
});

test('with toggles: a radio checks on a press and clears its group; pressing the checked one does nothing', async () => {
  const el = await mount(FORMAT, 'aria-label="Formatting" toggles');
  let fired = 0;
  el.addEventListener('toolbartoggle', () => fired++);
  byId(el, 'center').click();
  assert.equal(byId(el, 'center').getAttribute('aria-checked'), 'true');
  assert.equal(byId(el, 'left').getAttribute('aria-checked'), 'false');
  byId(el, 'center').click();
  assert.equal(byId(el, 'center').getAttribute('aria-checked'), 'true');
  assert.equal(fired, 1, 'a checked radio pressed again fires nothing');
  drop(el);
});

test('with toggles: Space presses a control that is not a native button; an aria-disabled toggle stays reachable but does not flip', async () => {
  const el = await mount(
    '<span id="mark" role="button" aria-pressed="false">Mark</span><button id="off" type="button" aria-pressed="false" aria-disabled="true">Off</button><button id="go" type="button">Go</button>',
    'aria-label="Marks" toggles',
  );
  const mark = byId(el, 'mark');
  mark.focus();
  assert.equal(key(mark, ' '), false);
  assert.equal(mark.getAttribute('aria-pressed'), 'true');
  key(mark, 'ArrowRight');
  assert.equal(doc.activeElement.id, 'off', 'aria-disabled is reachable');
  byId(el, 'off').click();
  assert.equal(byId(el, 'off').getAttribute('aria-pressed'), 'false');
  drop(el);
});

test('without toggles, aria-pressed is the page\'s own: a button whose handler flips it ends ON after one press, and a radio is left as it was; with toggles, only then does the toolbar write', async () => {
  const el = await mount(FORMAT);
  const bold = byId(el, 'bold');
  /** A framework's state, rendered into the attribute by its own handler. */
  let on = false;
  bold.addEventListener('click', () => bold.setAttribute('aria-pressed', String((on = !on))));
  let fired = 0;
  el.addEventListener('toolbartoggle', () => fired++);
  bold.click();
  assert.equal(bold.getAttribute('aria-pressed'), 'true', 'flipped once, by the page');
  byId(el, 'center').click();
  assert.equal(byId(el, 'center').getAttribute('aria-checked'), 'false', 'the radio is the page\'s');
  assert.equal(fired, 0);
  const span = await mount('<span id="s" role="button" aria-pressed="false">S</span><button>B</button><button>C</button>', 'aria-label="Marks"');
  let clicks = 0;
  byId(span, 's').addEventListener('click', () => clicks++);
  byId(span, 's').focus();
  assert.equal(key(byId(span, 's'), ' '), true, 'Space on a non-native control is the page\'s too');
  assert.equal(clicks, 0);
  el.setAttribute('toggles', '');
  await settle();
  byId(el, 'italic').click();
  assert.equal(byId(el, 'italic').getAttribute('aria-pressed'), 'true', 'CONTROL: with toggles the toolbar flips it');
  drop(el);
  drop(span);
});

test('spin-like inputs keep Up and Down in a vertical toolbar; with no reported caret they keep Left and Right too', async () => {
  const el = await mount('<button id="a">A</button><input id="when" type="date" aria-label="When"><input id="n" type="number" aria-label="N"><button id="b">B</button>', 'aria-label="Tools" orientation="vertical"');
  for (const id of ['when', 'n']) {
    const field = byId(el, id);
    field.focus();
    assert.equal(key(field, 'ArrowDown'), true, `${id}: Down is the field's`);
    assert.equal(doc.activeElement, field, id);
  }
  byId(el, 'a').focus();
  assert.equal(key(byId(el, 'a'), 'ArrowDown'), false, 'CONTROL: a button\'s Down moves');
  assert.equal(doc.activeElement.id, 'when');
  drop(el);
  const row = await mount('<button id="a">A</button><input id="when" type="date" aria-label="When"><button id="b">B</button>');
  const when = byId(row, 'when');
  when.focus();
  assert.equal(key(when, 'ArrowRight'), true, 'a date field moves between its own segments');
  assert.equal(doc.activeElement, when);
  drop(row);
});

test('a disabled control is passed over; controls inside a popup, a hidden subtree or another toolbar are not items', async () => {
  const el = await mount(
    '<button id="a" type="button">A</button><button id="b" type="button" disabled>B</button><button id="c" type="button">C</button>' +
      '<div role="menu"><button id="m" role="menuitem">M</button></div><div hidden><button id="h">H</button></div>' +
      '<vera-toolbar aria-label="Inner"><button id="i1">1</button><button id="i2">2</button><button id="i3">3</button></vera-toolbar>',
  );
  await settle();
  const a = byId(el, 'a');
  a.focus();
  key(a, 'ArrowRight');
  assert.equal(doc.activeElement.id, 'c');
  key(doc.activeElement, 'ArrowRight');
  assert.equal(doc.activeElement.id, 'a', 'wraps: the menu item, the hidden button and the inner toolbar\'s are not items');
  assert.equal(byId(el, 'm').hasAttribute('tabindex'), false, 'the menu\'s item is left to the menu');
  said.length = 0;
  drop(el);
});

test('orientation="vertical": aria-orientation, Up and Down move, Left and Right do not; separators turn', async () => {
  const el = await mount('<button id="a">A</button><hr id="rule"><button id="b">B</button><button id="c">C</button>', 'aria-label="Tools" orientation="vertical"');
  assert.equal(el.getAttribute('aria-orientation'), 'vertical');
  assert.equal(byId(el, 'rule').getAttribute('aria-orientation'), 'horizontal');
  byId(el, 'a').focus();
  assert.equal(key(byId(el, 'a'), 'ArrowRight'), true, 'not handled');
  key(byId(el, 'a'), 'ArrowDown');
  assert.equal(doc.activeElement.id, 'b');
  el.removeAttribute('orientation');
  await settle();
  assert.equal(el.hasAttribute('aria-orientation'), false);
  assert.equal(byId(el, 'rule').getAttribute('aria-orientation'), 'vertical');
  drop(el);
});

test('warns once with a code: no label', async () => {
  said.length = 0;
  const el = await mount(FORMAT, '');
  saidOnce(/toolbar-no-label/);
  drop(el);
});

test('warns once with a code: fewer than three controls, counted a task after connect (a framework appending them first says nothing)', async () => {
  said.length = 0;
  const el = await mount('<button>A</button><button>B</button>');
  saidOnce(/toolbar-few/);
  drop(el);
  const holder = doc.createElement('div');
  holder.innerHTML = '<vera-toolbar aria-label="Late"></vera-toolbar>';
  doc.body.append(holder);
  holder.firstElementChild.innerHTML = '<button>A</button><button>B</button><button>C</button>';
  await settle();
  assert.deepEqual(said.splice(0), [], 'filled in the same task: no warning');
  holder.remove();
});

test('the author\'s role and a separator\'s own orientation stay; at release all of ours goes (CONTROL: ours was written)', async () => {
  const el = await mount(`${FORMAT}<hr id="theirs" aria-orientation="horizontal"><span id="spot" role="button">Spot</span>`, 'aria-label="Formatting" role="group"');
  const read = () => [el.getAttribute('role'), el.hasAttribute('data-vera-toolbar'), byId(el, 'rule').getAttribute('role'), byId(el, 'rule').getAttribute('aria-orientation'), byId(el, 'theirs').getAttribute('aria-orientation'), byId(el, 'spot').getAttribute('tabindex')];
  assert.deepEqual(read(), ['group', true, 'separator', 'vertical', 'horizontal', '0'], 'CONTROL: wired, the author\'s kept');
  const holder = el.parentElement;
  el.remove();
  await settle();
  assert.deepEqual(read(), ['group', false, null, null, 'horizontal', null]);
  holder.remove();
});

test('a separator and a role-only control a framework adds later are wired too (CONTROL: those at connect)', async () => {
  const el = await mount();
  assert.equal(byId(el, 'rule').getAttribute('aria-orientation'), 'vertical', 'CONTROL');
  el.insertAdjacentHTML('beforeend', '<hr id="late"><span id="later" role="button">Later</span>');
  await settle();
  assert.deepEqual([byId(el, 'late').getAttribute('role'), byId(el, 'late').getAttribute('aria-orientation'), byId(el, 'later').getAttribute('tabindex')], ['separator', 'vertical', '0']);
  drop(el);
});

test('the control with the tab stop removed, another takes it; one added is no stop of its own (CONTROL: the stop before)', async () => {
  const el = await mount();
  byId(el, 'italic').focus();
  byId(el, 'italic').blur();
  assert.deepEqual(stops(el), ['italic'], 'CONTROL');
  byId(el, 'italic').remove();
  await settle();
  assert.deepEqual(stops(el), ['bold'], 'Tab can still enter');
  el.insertAdjacentHTML('beforeend', '<button type="button" id="late">Late</button>');
  await settle();
  assert.deepEqual([stops(el), byId(el, 'late').getAttribute('tabindex')], [['bold'], '-1']);
  drop(el);
});

test('nothing in it can take focus as a child changes: the stop waits, and with the stop gone each control is one again, until the next focus', async () => {
  /** jsdom has no checkVisibility: stubbed on the controls, as an engine answers for a toolbar with display: none. */
  const hide = (el, hidden) => {
    for (const item of el.querySelectorAll('button,input')) item.checkVisibility = () => !hidden;
  };
  const el = await mount();
  byId(el, 'italic').focus();
  byId(el, 'italic').blur();
  hide(el, true);
  const before = said.length;
  byId(el, 'left').replaceChildren('Start');
  await settle();
  assert.deepEqual(stops(el), ['italic'], 'hidden, a label replaced: the same stop');
  assert.equal(said.length, before, 'and nothing is said of a toolbar that is only hidden');
  byId(el, 'italic').remove();
  await settle();
  assert.equal(el.querySelectorAll('[tabindex]').length, 0, 'the stop removed too: as served');
  hide(el, false);
  byId(el, 'left').focus();
  assert.deepEqual(stops(el), ['left'], 'shown, the control focus lands on is the one stop');
  drop(el);
});

test('all disabled, a child changed, then the stop enabled: it is still the stop (CONTROL: with none disabled)', async () => {
  for (const off of [false, true]) {
    const el = await mount();
    byId(el, 'italic').focus();
    byId(el, 'italic').blur();
    for (const item of el.querySelectorAll('button,input')) item.disabled = off;
    byId(el, 'left').replaceChildren('Start');
    await settle();
    byId(el, 'italic').disabled = false;
    assert.deepEqual(stops(el), ['italic'], off ? 'all disabled' : 'CONTROL');
    drop(el);
  }
});

test('in a shadow root, focus already inside starts the tab stop when the setup runs again (CONTROL: the same in the document)', async () => {
  for (const shadow of [false, true]) {
    const holder = doc.createElement('div');
    doc.body.append(holder);
    const root = shadow ? holder.attachShadow({ mode: 'open' }) : holder;
    root.innerHTML = `<vera-toolbar aria-label="Formatting">${FORMAT}</vera-toolbar>`;
    await settle();
    const el = root.querySelector('vera-toolbar');
    byId(el, 'italic').focus();
    await settle();
    el.setAttribute('orientation', 'vertical');
    await settle();
    assert.deepEqual(stops(el), ['italic'], shadow ? 'in a shadow root' : 'CONTROL: in the document');
    holder.remove();
  }
});

test('removed: its listeners go and every tabindex is put back as it was found', async () => {
  const el = await mount('<button id="a" tabindex="3">A</button><button id="b">B</button><button id="c" aria-pressed="false">C</button>', 'aria-label="Tools" toggles');
  const holder = el.parentElement;
  el.remove();
  await settle();
  assert.equal(byId(el, 'a').getAttribute('tabindex'), '3');
  assert.equal(byId(el, 'b').hasAttribute('tabindex'), false);
  byId(el, 'c').click();
  assert.equal(byId(el, 'c').getAttribute('aria-pressed'), 'false', 'no toggle once removed');
  holder.remove();
});
