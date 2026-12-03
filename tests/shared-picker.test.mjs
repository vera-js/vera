/**
 * **components-utils' `createPicker`, alone**: an input, a button and a popover with nothing a component would put in it. Why it
 * closed, where focus goes, an opening refused before and after it was prepared, the rest of the press that chose, the write
 * and its events, the author's own button and what is given back. Through the built bundle, both builds, in jsdom with a
 * stand-in for popovers (`popovers.mjs`); the reasons the platform itself gives are read in `browser/time-picker.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction } from './dist.mjs';
import { popovers } from './popovers.mjs';

const { createPicker, labelName } = await import(`../packages/components-utils/dist/${isProduction ? 'vera-components-utils.min.js' : 'development/vera-components-utils.js'}`);
const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true });
const win = dom.window;
const { document } = win;
const open = popovers(win);
const settle = () => new Promise((resolve) => win.setTimeout(resolve, 5));

let released = () => {};
/** A picker around `markup`'s input, its calls in `log`. `more` overrides any of its options. */
const make = (markup = '<label>Start <input name="t" value="1"></label>', more = {}) => {
  released();
  document.body.innerHTML = `<form><x-host>${markup}</x-host></form><button id="else">Else</button>`;
  const host = document.querySelector('x-host');
  const input = host.querySelector('input');
  const log = [];
  const picker = createPicker({
    host,
    input,
    name: 'demo',
    opens: 'listbox',
    icon: 'M0 0',
    popup: null,
    words: () => 'Choose',
    prepare: () => (log.push('prepare'), true),
    focus: () => {
      log.push('focus');
      picker.popup.firstElementChild?.focus();
    },
    follow: () => log.push('follow'),
    closed: (why) => log.push(`closed ${why}`),
    ...more,
  });
  if (picker.popup.firstElementChild === null) picker.popup.innerHTML = '<button type="button">In</button>';
  released = picker.release;
  return { host, input, log, picker, inside: picker.popup.firstElementChild };
};
const key = (node, name, more = {}, type = 'keydown') => {
  const event = new win.KeyboardEvent(type, { key: name, bubbles: true, cancelable: true, composed: true, ...more });
  node.dispatchEvent(event);
  return event;
};

test('the button and the popover say what they are; the button opens it, then closes it and says why', async () => {
  const { host, log, picker } = make();
  const { trigger, popup } = picker;
  assert.equal(host.querySelector('label').nextElementSibling === trigger, true);
  assert.deepEqual(['aria-haspopup', 'aria-label', 'type', 'popovertarget'].map((name) => trigger.getAttribute(name)), ['listbox', 'Choose, Start', 'button', popup.id]);
  assert.deepEqual(['role', 'aria-label', 'popover'].map((name) => popup.getAttribute(name)), ['listbox', 'Choose, Start', 'auto']);
  assert.equal(picker.shown(), false, 'CONTROL');
  trigger.click();
  await settle();
  assert.equal(picker.shown(), true);
  assert.deepEqual(log, ['prepare', 'focus']);
  trigger.click();
  await settle();
  assert.equal(picker.shown(), false);
  assert.deepEqual(log, ['prepare', 'focus', 'closed trigger']);
  assert.equal(document.activeElement === trigger, true);
});

test('why it closed: the caller, Escape, focus leaving, the input turned off, a script', async () => {
  const { input, log, picker, inside } = make();
  const again = async () => {
    picker.popup.showPopover();
    await settle();
    log.length = 0;
  };
  await again();
  picker.close('chosen');
  assert.deepEqual(log, ['closed chosen']);
  await settle();
  await again();
  key(inside, 'Escape');
  picker.popup.hidePopover();
  assert.deepEqual(log, ['closed escape']);
  await settle();
  await again();
  key(inside, 'Escape');
  await settle();
  picker.popup.hidePopover();
  assert.deepEqual(log, ['closed unknown'], 'a task later the key is no reason any more: a script');
  await settle();
  await again();
  document.querySelector('#else').focus();
  assert.deepEqual(log, ['closed focus']);
  assert.equal(document.activeElement.id, 'else', 'not taken back');
  await settle();
  await again();
  input.readOnly = true;
  picker.refresh();
  assert.deepEqual(log, ['closed off']);
  assert.equal(document.activeElement === input, true, 'the button is disabled now');
  assert.equal(picker.trigger.disabled, true);
});

test('a press outside is told from one inside', async () => {
  const { log, picker, inside } = make();
  for (const [node, why] of [[inside, 'unknown'], [document.querySelector('#else'), 'outside']]) {
    picker.popup.showPopover();
    await settle();
    log.length = 0;
    node.dispatchEvent(new win.Event('pointerdown', { bubbles: true, composed: true }));
    picker.popup.hidePopover();
    assert.deepEqual(log, [`closed ${why}`]);
    await settle();
  }
});

test('refused by the input, by prepare, and by the page after prepare: nothing shows, and the next opening works', async () => {
  let ready = false;
  const { input, log, picker } = make(undefined, { prepare: () => (log.push('prepare'), ready) });
  input.disabled = true;
  picker.popup.showPopover();
  assert.deepEqual([picker.shown(), log.length], [false, 0], 'disabled: not prepared');
  input.disabled = false;
  picker.popup.showPopover();
  assert.deepEqual([picker.shown(), log], [false, ['prepare']]);
  ready = true;
  picker.popup.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true });
  input.focus();
  key(input, 'F4');
  await settle();
  assert.equal(picker.shown(), false, 'canceled after our listener');
  assert.deepEqual(log, ['prepare', 'prepare'], 'never focused, never closed');
  picker.trigger.click();
  await settle();
  assert.equal(picker.shown(), true, 'CONTROL');
  picker.close('chosen');
  assert.equal(document.activeElement === picker.trigger, true, 'the refused key is not its opener');
});

test('Space, F4 and Alt+ArrowDown in a time input open it and focus comes back to the input; other keys do nothing', async () => {
  const { input, picker } = make('<label>Start <input type="time" name="t" value="01:00"></label>');
  for (const [name, more] of [[' ', {}], ['F4', {}], ['ArrowDown', { altKey: true }]]) {
    input.focus();
    assert.equal(key(input, name, more).defaultPrevented, true, name);
    await settle();
    assert.equal(picker.shown(), true, name);
    picker.close('chosen');
    await settle();
    assert.equal(document.activeElement === input, true, name);
  }
  for (const [name, more] of [['ArrowDown', {}], ['F4', { altKey: true }], [' ', { ctrlKey: true }], ['Enter', {}]]) {
    assert.equal(key(input, name, more).defaultPrevented, false, name);
    assert.equal(picker.shown(), false, name);
  }
});

test('in an input that takes text Space is text; F4 and Alt+ArrowDown still open (CONTROL: Space in a date input opens)', async () => {
  for (const [type, opens] of [['text', false], ['search', false], ['number', false], ['date', true]]) {
    const { input, picker } = make(`<input type="${type}" aria-label="Start">`);
    input.focus();
    assert.deepEqual([key(input, ' ').defaultPrevented, picker.shown()], [opens, opens], type);
  }
  for (const [name, more] of [['F4', {}], ['ArrowDown', { altKey: true }]]) {
    const { input, picker } = make('<input aria-label="Start">');
    input.focus();
    key(input, name, more);
    assert.equal(picker.shown(), true, name);
  }
});

test('the rest of the press that chose is canceled where focus went; the next press is not', async () => {
  const { input, picker, inside } = make();
  inside.addEventListener('keydown', (event) => picker.close('chosen', event));
  input.focus();
  key(input, 'F4');
  await settle();
  key(inside, 'Enter');
  assert.equal(document.activeElement === input, true);
  assert.equal(key(input, 'Enter', { repeat: true }).defaultPrevented, true);
  assert.equal(key(input, 'Enter', {}, 'keyup').defaultPrevented, true);
  assert.equal(key(input, 'Enter').defaultPrevented, false, 'CONTROL: a press of its own submits');
});

test('write: the prototype\'s setter, the events named, once each; nothing while the input is off', () => {
  const { input, picker } = make();
  const log = [];
  for (const type of ['input', 'change']) document.body.addEventListener(type, (event) => log.push(`${type} ${event.composed}`));
  Object.defineProperty(input, 'value', { configurable: true, get: () => 'own', set: () => { log.push('own setter'); } });
  assert.equal(picker.write('2', ['input']), true);
  assert.equal(picker.write('2', ['change']), true);
  assert.deepEqual(log, ['input true', 'change false']);
  delete input.value;
  assert.equal(input.value, '2', 'CONTROL: it arrived');
  input.readOnly = true;
  assert.equal(picker.write('3', ['input']), false);
  assert.equal(input.value, '2');
  assert.equal(log.length, 2);
});

test('typing, a changed attribute and a reset are followed only while it shows', async () => {
  const { input, log, picker } = make();
  const say = () => input.dispatchEvent(new win.Event('input', { bubbles: true }));
  say();
  document.querySelector('form').reset();
  await settle();
  assert.deepEqual(log, []);
  picker.popup.showPopover();
  await settle();
  log.length = 0;
  say();
  assert.deepEqual(log, ['follow'], 'CONTROL');
  document.querySelector('form').reset();
  assert.equal(log.length, 1, 'not before the values are back');
  await settle();
  assert.equal(log.length, 2);
});

test('the author\'s own button and popover are used and given back, with what the page changed since', async () => {
  const markup = '<input aria-label="Start" style="color:red"><button data-vera-part="trigger">Open</button><div id="mine" popover></div>';
  const { host, input, picker } = make(markup);
  assert.equal(host.querySelectorAll('button[data-vera-part]').length, 1);
  picker.release();
  released = () => {};
  assert.equal(host.querySelector('[data-vera-part="popup"]'), null, 'the made popover goes');
  const button = host.querySelector('button');
  const mine = host.querySelector('#mine');
  const second = createPicker({
    host, input, name: 'demo', opens: 'dialog', icon: '', popup: mine,
    words: () => 'Choose', prepare: () => true, focus: () => {}, follow: () => {},
  });
  assert.equal(button.hasAttribute('aria-label'), false, 'its words are the author\'s');
  assert.equal(mine.getAttribute('role'), 'dialog', 'CONTROL: served');
  mine.setAttribute('role', 'group');
  second.release();
  assert.equal(mine.getAttribute('role'), 'group', 'the page\'s since');
  assert.equal(mine.hasAttribute('popover'), true);
  for (const name of ['aria-label', 'data-vera-demo']) assert.equal(mine.hasAttribute(name), false, name);
  for (const name of ['popovertarget', 'type', 'aria-haspopup', 'data-vera-demo']) assert.equal(button.hasAttribute(name), false, name);
  assert.equal(input.getAttribute('style').replace(/[ ;]/g, ''), 'color:red');
});

test('a name the page gives the popover is not written over at an opening, nor taken off (CONTROL: ours is)', async () => {
  const { picker } = make();
  const { popup } = picker;
  popup.setAttribute('aria-label', 'Times');
  popup.showPopover();
  await settle();
  assert.equal(popup.getAttribute('aria-label'), 'Times');
  picker.release();
  released = () => {};
  assert.equal(popup.getAttribute('aria-label'), 'Times');
  const again = make();
  again.picker.release();
  released = () => {};
  assert.equal(again.picker.popup.hasAttribute('aria-label'), false, 'CONTROL');
});

test('a button of the author\'s that is disabled stays so; one the page disables since is told from ours', () => {
  const { input, picker } = make('<input aria-label="S"><button data-vera-part="trigger">O</button>');
  const at = (disabled) => {
    input.disabled = disabled;
    picker.refresh();
    return picker.trigger.disabled;
  };
  assert.deepEqual([at(true), at(false)], [true, false]);
  picker.trigger.disabled = true;
  assert.equal(at(false), true);
  picker.trigger.disabled = false;
  assert.equal(at(false), false, 'CONTROL');
});

test('in a label around everything, the button\'s name does not grow, and its words are not in the label\'s', () => {
  released();
  document.body.innerHTML = '<label>Start <x-host><input></x-host></label>';
  const host = document.querySelector('x-host');
  const picker = createPicker({
    host, input: host.firstElementChild, name: 'demo', opens: 'listbox', icon: '', popup: null,
    words: () => 'Choose', prepare: () => true, focus: () => {}, follow: () => {},
  });
  released = picker.release;
  picker.rename();
  picker.rename();
  assert.equal(picker.trigger.getAttribute('aria-label'), 'Choose, Start');
  assert.notEqual(labelName(host.firstElementChild), 'Start', 'CONTROL: read whole, the label has the button in it');
});

test('stale: a button or a popover taken out, or a button of the author\'s that came', () => {
  for (const [change, expected] of [
    [() => {}, false],
    [({ picker }) => picker.trigger.remove(), true],
    [({ picker }) => picker.popup.remove(), true],
    [({ host }) => host.insertAdjacentHTML('beforeend', '<button data-vera-part="trigger">x</button>'), true],
  ]) {
    const made = make();
    change(made);
    assert.equal(made.picker.stale(), expected);
  }
});

test('released while it shows: it closes, focus is on the input, nothing is left to hear or wait for', async () => {
  const { host, input, log, picker } = make();
  picker.popup.showPopover();
  await settle();
  log.length = 0;
  const { popup } = picker;
  picker.release();
  released = () => {};
  assert.deepEqual(log, ['closed released']);
  assert.equal(open.has(popup), false);
  assert.equal(document.activeElement === input, true);
  assert.equal(host.innerHTML, '<label>Start <input name="t" value="1"></label>');
  key(input, ' ');
  input.dispatchEvent(new win.Event('input', { bubbles: true }));
  document.querySelector('form').reset();
  await settle();
  assert.deepEqual(log, ['closed released']);
});
