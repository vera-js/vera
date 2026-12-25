/**
 * **<vera-date-picker> over the author's own date input, in jsdom, through the built bundle, both builds**: what it adds
 * and takes off again, the one truth between the input and the calendar both ways, the keys it takes from the field, what
 * a chosen, refused and canceled day do, reset, disabled and read-only, the names, and the development warnings. jsdom has
 * no popovers: `popovers.mjs` stands in; real focus, Escape, the press outside,
 * placement and the form's validity are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { popovers } from './popovers.mjs';

/** The net's named limit: jsdom cannot parse some CSS an engine accepts (anchor positioning, @starting-style). */
const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => {
  if (!/^Could not parse CSS stylesheet/.test(error.message)) said.push(String(error.stack ?? error));
});
const dom = new JSDOM('<!doctype html><html lang="en-US"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(date-picker-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const open = popovers(win);

const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/date-picker');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => win.setTimeout(resolve, 0));
  }
  flush();
};
const fresh = async (markup) => {
  document.body.innerHTML = '';
  open.clear();
  await settle();
  said.length = 0;
  document.body.innerHTML = markup;
  await settle();
  return document.querySelector('vera-date-picker');
};
const $ = (selector) => document.querySelector(selector);
const input = () => $('input[type="date"]');
const trigger = () => $('[data-vera-part="trigger"]');
const popup = () => $('[data-vera-part="popup"]');
const isOpen = () => open.has(popup());
const cell = (date) => $(`td[data-date="${date}"]`);
const focused = () => document.activeElement.getAttribute('data-date') ?? document.activeElement.getAttribute('data-vera-part') ?? document.activeElement.localName;
const press = async (key, more = {}) => {
  const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...more });
  document.activeElement.dispatchEvent(event);
  await settle();
  return event;
};
const click = async (node) => {
  node.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
  await settle();
};
const heard = () => {
  const log = [];
  for (const type of ['input', 'change']) document.body.addEventListener(type, (event) => log.push(`${type} ${event.target.localName}`));
  return log;
};
const codes = () => said.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);
const LABELED = (attributes = '', host = '') => `<vera-date-picker${host}><label>Departure <input type="date" name="d"${attributes}></label></vera-date-picker>`;

test('at rest: a named button after the label, an empty popover, no calendar made, and nothing said', async () => {
  const host = await fresh(LABELED(' value="2026-12-16"'));
  assert.equal(host.querySelector('label').nextElementSibling, trigger(), 'not in the label, whose text names the input');
  assert.equal(trigger().type, 'button');
  assert.equal(trigger().getAttribute('popovertarget'), popup().id);
  assert.equal(trigger().getAttribute('aria-label'), 'Choose date, Departure');
  assert.equal(popup().getAttribute('popover'), 'auto');
  assert.equal(popup().getAttribute('role'), 'dialog');
  assert.equal(popup().getAttribute('aria-label'), 'Choose date, Departure');
  assert.equal($('vera-calendar'), null, 'made at the first opening');
  assert.deepEqual(said, []);
  await click(trigger());
  assert.notEqual($('vera-calendar table'), null, 'CONTROL: opened, it is there');
});

test('a picker never opened writes no style: removed before any opening, the input is as the author wrote it, and an anchor-name of their own stands (CONTROL: one opening names it)', async () => {
  await fresh(LABELED());
  assert.equal(input().hasAttribute('style'), false, 'at rest, no style on the input');
  assert.equal(popup().hasAttribute('style'), false, 'nor on the popup');
  await click(trigger());
  assert.match(input().style.getPropertyValue('anchor-name'), /^--_vera-date-picker-/, 'CONTROL: one opening names it');
  assert.equal(popup().style.getPropertyValue('--_vera-date-picker-anchor'), input().style.getPropertyValue('anchor-name'), 'the popup points at it');
  const plainHost = await fresh(LABELED());
  const plain = input();
  plainHost.remove();
  await settle();
  assert.equal(plain.hasAttribute('style'), false, 'removed before any opening, nothing of ours is left');
  const ownHost = await fresh(LABELED(' style="anchor-name: --page"'));
  const own = input();
  assert.equal(own.style.getPropertyValue('anchor-name'), '--page', 'CONTROL: the author\'s name is read');
  ownHost.remove();
  await settle();
  assert.equal(own.style.getPropertyValue('anchor-name'), '--page', 'removed before any opening, the author\'s own stands');
});

test('opening shows the input\'s date and limits, and focuses its day; with no date, the tab stop', async () => {
  await fresh(LABELED(' value="2026-12-16" min="2026-12-07" max="2027-01-20"'));
  await click(trigger());
  assert.equal(isOpen(), true);
  assert.equal(focused(), '2026-12-16');
  assert.equal(cell('2026-12-06').getAttribute('aria-disabled'), 'true');
  assert.equal(cell('2026-12-07').getAttribute('aria-disabled'), null, 'CONTROL: min itself');
  await fresh(LABELED(' min="9000-05-04"'));
  await click(trigger());
  assert.equal(focused(), '9000-05-04', 'a min ahead of today holds the first month');
});

test('a chosen day is written to the input, said once by it, and focus is back on the button', async () => {
  await fresh(LABELED(' value="2026-12-16"'));
  const log = heard();
  await click(trigger());
  await click(cell('2026-12-18'));
  assert.equal(input().value, '2026-12-18');
  assert.deepEqual(log, ['input input', 'change input'], 'never the calendar\'s own pair');
  assert.equal(isOpen(), false);
  assert.equal(focused(), 'trigger');
  await click(trigger());
  await press('ArrowRight');
  assert.equal(isOpen(), true, 'CONTROL: moving is not choosing');
  await press('Enter');
  assert.equal(input().value, '2026-12-19');
  assert.equal(isOpen(), false);
});

test('the day already chosen closes and says nothing; a refused day and a canceled one keep it open', async () => {
  const host = await fresh(LABELED(' value="2026-12-16" min="2026-12-10"'));
  const log = heard();
  await click(trigger());
  await click(cell('2026-12-09'));
  assert.equal(isOpen(), true, 'before min');
  host.addEventListener('beforecalendarselect', (event) => event.preventDefault(), { once: true });
  await click(cell('2026-12-20'));
  assert.equal(isOpen(), true, 'canceled');
  assert.equal(input().value, '2026-12-16');
  await press(' ', { ctrlKey: true });
  assert.equal(isOpen(), true, 'a key with a modifier is not a choice');
  await press('Enter', { repeat: true });
  assert.deepEqual([isOpen(), input().value], [true, '2026-12-16'], 'an Enter still held from the opening is not a choice');
  await click(cell('2026-12-16'));
  assert.equal(isOpen(), false);
  assert.deepEqual(log, []);
});

const RANGE = (first = '', last = '') => `<vera-date-picker><label>From <input type="date" name="a"${first}></label><label>To <input type="date" name="b"${last}></label></vera-date-picker>`;
const both = () => [...document.querySelectorAll('input')].map((node) => node.value);
const ends = () => [...document.querySelectorAll('td[aria-selected="true"]')].map((node) => node.getAttribute('data-date').slice(8)).join(' ');

test('two inputs are a range: one button, two presses, each input told once after both are written (CONTROL: one input takes one press)', async () => {
  await fresh(RANGE(' value="2026-12-09" min="2026-12-02"', ' value="2026-12-11" max="2026-12-28"'));
  assert.equal(document.querySelectorAll('[data-vera-part="trigger"]').length, 1);
  assert.equal(trigger().getAttribute('aria-label'), 'Choose date, From, To');
  assert.equal(trigger().previousElementSibling.textContent.trim(), 'To', 'after the last');
  const log = [];
  for (const type of ['input', 'change']) document.body.addEventListener(type, (event) => log.push(`${type} ${event.target.name} ${both().join('/')}`));
  await click(trigger());
  assert.deepEqual([focused(), ends()], ['2026-12-09', '09 10 11']);
  assert.deepEqual([cell('2026-12-01').getAttribute('aria-disabled'), cell('2026-12-29').getAttribute('aria-disabled')], ['true', 'true'], 'min from the first, max from the last');
  await click(cell('2026-12-29'));
  assert.equal(isOpen(), true, 'a refused day closes nothing');
  await click(cell('2026-12-11'));
  assert.deepEqual([isOpen(), both()], [true, ['2026-12-09', '2026-12-11']], 'a first press, though the day was the range\'s end');
  await click(cell('2026-12-07'));
  assert.deepEqual([isOpen(), both(), focused()], [false, ['2026-12-07', '2026-12-11'], 'trigger']);
  assert.deepEqual(log, ['input a 2026-12-07/2026-12-11', 'change a 2026-12-07/2026-12-11'], 'the last did not change, so it says nothing');
  await click(trigger());
  await click(cell('2026-12-14'));
  await click(cell('2026-12-16'));
  assert.deepEqual(log.slice(2), ['input a', 'change a', 'input b', 'change b'].map((line) => `${line} 2026-12-14/2026-12-16`));
  await click(trigger());
  await click(cell('2026-12-14'));
  await click(cell('2026-12-16'));
  assert.deepEqual([isOpen(), log.length], [false, 6], 'the same range again closes and says nothing');
  await fresh(LABELED(' value="2026-12-09"'));
  await click(trigger());
  await click(cell('2026-12-11'));
  assert.deepEqual([isOpen(), both()], [false, ['2026-12-11']], 'CONTROL');
});

test('a range half given, the wrong way round, or canceled; and each input opens on its own day', async () => {
  await fresh(RANGE('', ' value="2027-02-11"'));
  await click(trigger());
  assert.deepEqual([focused(), ends()], ['2027-02-11', ''], 'the one there is, and no range');
  await press('Escape');
  popup().hidePopover();
  await settle();
  assert.deepEqual(both(), ['', '2027-02-11']);
  await fresh(RANGE(' value="2026-12-20"', ' value="2026-12-09"'));
  await click(trigger());
  assert.equal(ends(), '');
  assert.deepEqual(said, [], 'and nothing is said of a range the user typed');
  await fresh(RANGE(' value="2026-12-20"', ' value="2027-01-09"'));
  document.querySelectorAll('input')[1].focus();
  await press(' ');
  assert.equal(focused(), '2027-01-09');
  popup().addEventListener('beforecalendarselect', (event) => event.preventDefault(), { once: true });
  await click(cell('2027-01-11'));
  await click(cell('2027-01-13'));
  assert.deepEqual([isOpen(), both()], [true, ['2026-12-20', '2027-01-09']], 'canceled by the page');
  await click(cell('2027-01-14'));
  assert.deepEqual([isOpen(), both()], [false, ['2027-01-11', '2027-01-14']]);
  assert.equal(document.activeElement.name, 'b', 'back to the input it was opened from');
});

test('a range left with its first day only is forgotten at the next opening (CONTROL: that day was marked)', async () => {
  await fresh(RANGE(' value="2026-12-09"', ' value="2026-12-11"'));
  await click(trigger());
  await click(cell('2026-12-20'));
  assert.equal(document.querySelectorAll('[data-range~="preview"]').length > 0, true, 'CONTROL');
  popup().hidePopover();
  await settle();
  await click(trigger());
  assert.deepEqual([document.querySelectorAll('[data-range~="preview"]').length, ends()], [0, '09 10 11']);
  await click(cell('2026-12-22'));
  assert.deepEqual([isOpen(), both()], [true, ['2026-12-09', '2026-12-11']], 'a first press again');
});

test('a second input that comes later makes a range, and one that goes makes a day again', async () => {
  const host = await fresh(LABELED(' value="2026-12-09"', ' trigger-label="Pick"'));
  const second = document.createElement('input');
  second.type = 'date';
  second.value = '2026-12-10';
  second.setAttribute('aria-label', 'Return');
  host.querySelector('label').after(second);
  await settle();
  assert.equal(trigger().getAttribute('aria-label'), 'Pick, Departure, Return');
  await click(trigger());
  assert.equal(ends(), '09 10');
  second.remove();
  await settle();
  assert.equal(trigger().getAttribute('aria-label'), 'Pick, Departure');
  await click(trigger());
  await click(cell('2026-12-15'));
  assert.deepEqual([isOpen(), both()], [false, ['2026-12-15']]);
});

test('a datetime-local input: the day is written and the time kept, held within min and max (CONTROL: a date alone gets no time)', async () => {
  const timed = (attributes) => fresh(`<vera-date-picker><label>Pickup <input type="datetime-local" ${attributes}></label></vera-date-picker>`);
  await timed('value="2026-12-16T14:30" min="2026-12-07T09:00" max="2026-12-24T12:00"');
  await click(trigger());
  assert.deepEqual([focused(), ends()], ['2026-12-16', '16']);
  assert.deepEqual([cell('2026-12-06').getAttribute('aria-disabled'), cell('2026-12-07').getAttribute('aria-disabled')], ['true', null]);
  await click(cell('2026-12-18'));
  assert.deepEqual([both(), isOpen()], [['2026-12-18T14:30'], false]);
  await click(trigger());
  await click(cell('2026-12-24'));
  assert.deepEqual(both(), ['2026-12-24T12:00'], 'the last day ends at noon');
  await timed('min="2026-12-07T09:00"');
  await click(trigger());
  document.querySelector('vera-calendar').month = '2026-12';
  await settle();
  await click(cell('2026-12-07'));
  assert.deepEqual(both(), ['2026-12-07T09:00'], 'the first day begins at nine');
  await click(trigger());
  document.querySelector('input').value = '';
  await click(cell('2026-12-09'));
  assert.deepEqual(both(), ['2026-12-09T00:00'], 'no time yet');
  await fresh(LABELED(' value="2026-12-16"'));
  await click(trigger());
  await click(cell('2026-12-18'));
  assert.deepEqual(both(), ['2026-12-18'], 'CONTROL');
});

test('clear-label makes a button that empties the input and closes; the page\'s own is used in its place (CONTROL: with neither there is none)', async () => {
  const clear = () => popup().querySelector('[data-vera-part="clear"]');
  await fresh(LABELED(' value="2026-12-16"'));
  await click(trigger());
  assert.equal(clear(), null, 'CONTROL');
  await fresh(LABELED(' value="2026-12-16"', ' clear-label="<b>Empty</b>"'));
  assert.equal(clear(), null, 'none before an opening');
  const log = heard();
  await click(trigger());
  assert.deepEqual([clear().textContent, clear().type, clear().disabled], ['<b>Empty</b>', 'button', false], 'a word, never markup');
  await click(clear());
  assert.deepEqual([both(), isOpen(), focused(), log], [[''], false, 'trigger', ['input input', 'change input']]);
  await click(trigger());
  assert.equal(clear().disabled, true, 'nothing to clear');
  input().value = '2026-12-20';
  input().dispatchEvent(new win.Event('input', { bubbles: true }));
  await settle();
  assert.equal(clear().disabled, false, 'typed while open');
  await click(cell('2026-12-22'));
  await click(trigger());
  assert.equal(popup().querySelectorAll('[data-vera-part="clear"]').length, 1, 'made once');
  await fresh('<vera-date-picker clear-label="No"><input type="date" aria-label="A" value="2026-12-09"><input type="date" aria-label="B" value="2026-12-11"><div data-vera-part="popup" popover><vera-calendar></vera-calendar><button type="button" data-vera-part="clear">Mine</button></div></vera-date-picker>');
  await click(trigger());
  assert.deepEqual([popup().querySelectorAll('[data-vera-part="clear"]').length, clear().textContent], [1, 'Mine']);
  await click(clear());
  assert.deepEqual([both(), isOpen()], [['', ''], false], 'both ends of a range');
});

const PRESET = (value) => `<button type="button" data-vera-part="preset" value="${value}">${value}</button>`;
const day = (offset) => {
  const now = new Date();
  const at = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset));
  return at.toISOString().slice(0, 10);
};

test('a preset writes its days and closes, by date and by today; outside min and max it does nothing (CONTROL: inside it does)', async () => {
  const one = (attributes, ...values) => fresh(`<vera-date-picker><input type="date" aria-label="A" ${attributes}><div data-vera-part="popup" popover><vera-calendar></vera-calendar>${values.map(PRESET).join('')}</div></vera-date-picker>`);
  const preset = (value) => popup().querySelector(`button[value="${value}"]`);
  await one('min="2026-12-07" max="2999-12-31"', '2026-12-24', '2026-12-01', 'today+400');
  const log = heard();
  await click(trigger());
  assert.deepEqual([...popup().querySelectorAll('[data-vera-part="preset"]')].map((node) => node.getAttribute('aria-disabled')), [null, 'true', null]);
  await click(preset('2026-12-01'));
  assert.deepEqual([both(), isOpen(), log], [[''], true, []], 'outside');
  await click(preset('2026-12-24'));
  assert.deepEqual([both(), isOpen(), focused(), log], [['2026-12-24'], false, 'trigger', ['input input', 'change input']], 'CONTROL');
  await click(trigger());
  await click(preset('today+400'));
  assert.deepEqual(both(), [day(400)]);
  await fresh(`<vera-date-picker><input type="date" aria-label="A"><input type="date" aria-label="B"><div data-vera-part="popup" popover><vera-calendar></vera-calendar>${['today-6/today', '2026-12-24/2026-12-26'].map(PRESET).join('')}</div></vera-date-picker>`);
  await click(trigger());
  await click(preset('today-6/today'));
  assert.deepEqual(both(), [day(-6), day(0)]);
  await click(trigger());
  await click(preset('2026-12-24/2026-12-26'));
  assert.deepEqual([both(), said], [['2026-12-24', '2026-12-26'], []]);
});

test('a preset that names no days for its picker does nothing, and development says so', async () => {
  for (const bad of ['', 'tomorrow', '2026-02-30', 'today/today', 'today+', '2026-12-24/']) {
    await fresh(`<vera-date-picker><input type="date" aria-label="A"><div data-vera-part="popup" popover><vera-calendar></vera-calendar>${PRESET(bad)}</div></vera-date-picker>`);
    await click(trigger());
    await click(popup().querySelector('[data-vera-part="preset"]'));
    assert.deepEqual([both(), isOpen()], [[''], true], bad);
    assert.deepEqual(codes(), isProduction ? [] : ['date-picker-bad-preset'], bad);
  }
  await fresh(`<vera-date-picker><input type="date" aria-label="A"><input type="date" aria-label="B"><div data-vera-part="popup" popover><vera-calendar></vera-calendar>${PRESET('today/today-1')}</div></vera-date-picker>`);
  await click(trigger());
  await click(popup().querySelector('[data-vera-part="preset"]'));
  assert.deepEqual([both(), isOpen()], [['', ''], true], 'the wrong way round');
});

test('a script\'s write is what the next opening shows, the month paged to before forgotten', async () => {
  await fresh(LABELED(' value="2026-12-16"'));
  await click(trigger());
  await press('PageDown');
  assert.equal(focused(), '2027-01-16', 'CONTROL: paged');
  popup().hidePopover();
  await settle();
  await click(trigger());
  assert.equal(focused(), '2026-12-16', 'the same date, its month again');
  popup().hidePopover();
  await settle();
  input().value = '2030-06-15';
  await click(trigger());
  assert.equal(focused(), '2030-06-15');
});

test('while open, what is typed and what the input\'s attributes say are followed', async () => {
  await fresh(LABELED(' value="2026-12-16"'));
  await click(trigger());
  input().value = '2026-12-24';
  input().dispatchEvent(new win.Event('input', { bubbles: true }));
  await settle();
  assert.equal(cell('2026-12-24').getAttribute('aria-selected'), 'true');
  input().min = '2026-12-20';
  await settle();
  assert.equal(cell('2026-12-19').getAttribute('aria-disabled'), 'true');
  assert.equal(cell('2026-12-20').getAttribute('aria-disabled'), null, 'CONTROL');
});

test('Space, F4 and Alt+ArrowDown in the input open the calendar and give focus back to the input; other keys are the engine\'s', async () => {
  await fresh(LABELED(' value="2026-12-16"'));
  for (const [key, more] of [[' ', {}], ['F4', {}], ['ArrowDown', { altKey: true }]]) {
    input().focus();
    assert.equal((await press(key, more)).defaultPrevented, true, key);
    assert.equal(focused(), '2026-12-16', key);
    popup().hidePopover();
    await settle();
    assert.equal(focused(), 'input', key);
  }
  for (const [key, more] of [['ArrowDown', {}], ['1', {}], ['F4', { altKey: true }], [' ', { ctrlKey: true }], ['Tab', {}]]) {
    assert.equal((await press(key, more)).defaultPrevented, false, `${key} ${JSON.stringify(more)}`);
    assert.equal(isOpen(), false, key);
  }
});

test('focus leaving the element closes it; focus going to its own input does not', async () => {
  await fresh(`${LABELED(' value="2026-12-16"')}<button id="after">After</button>`);
  await click(trigger());
  input().focus();
  await settle();
  assert.equal(isOpen(), true, 'CONTROL: the input is inside');
  $('#after').focus();
  await settle();
  assert.equal(isOpen(), false);
  assert.equal(document.activeElement.id, 'after', 'and it stays there');
});

test('a reset is followed while open', async () => {
  await fresh(`<form>${LABELED(' value="2026-12-16"')}</form>`);
  input().value = '2026-12-20';
  await click(trigger());
  assert.equal($('td[aria-selected]').getAttribute('data-date'), '2026-12-20', 'CONTROL');
  $('form').reset();
  await settle();
  assert.equal($('td[aria-selected]').getAttribute('data-date'), '2026-12-16');
});

test('disabled and read-only: the button is off, nothing opens it, and one set while open closes it', async () => {
  for (const name of ['disabled', 'readonly']) {
    await fresh(LABELED(` value="2026-12-16" ${name}`));
    assert.equal(trigger().disabled, true, name);
    popup().showPopover();
    assert.equal(isOpen(), false, `${name}: a script's opening too`);
    input().removeAttribute(name);
    await settle();
    assert.equal(trigger().disabled, false, name);
    await click(trigger());
    assert.equal(isOpen(), true, `${name}: CONTROL`);
    input().setAttribute(name, '');
    await settle();
    assert.equal(isOpen(), false, name);
  }
  await fresh(`<fieldset disabled>${LABELED(' value="2026-12-16"')}</fieldset>`);
  popup().showPopover();
  assert.equal(isOpen(), false, 'a disabled fieldset');
});

test('an author\'s own popover, opened once, keeps no anchor pointer of ours when the element goes, nor an empty style (CONTROL: open, it has one)', async () => {
  const host = await fresh(
    '<vera-date-picker><label>Week <input type="date" value="2026-12-16"></label><div data-vera-part="popup" popover></div></vera-date-picker>',
  );
  const box = popup();
  await click(trigger());
  assert.notEqual(box.style.getPropertyValue('--_vera-date-picker-anchor'), '', 'CONTROL: open, it points at the input');
  host.remove();
  await settle();
  assert.equal(box.style.getPropertyValue('--_vera-date-picker-anchor'), '', 'the pointer goes');
  assert.equal(box.hasAttribute('style'), false, 'no empty style left');
  const styledHost = await fresh(
    '<vera-date-picker><label>Week <input type="date"></label><div data-vera-part="popup" popover style="color: red"></div></vera-date-picker>',
  );
  const own = popup();
  await click(trigger());
  styledHost.remove();
  await settle();
  assert.equal(own.style.color, 'red', 'a style of the author\'s own stays');
  assert.equal(own.style.getPropertyValue('--_vera-date-picker-anchor'), '');
});

test('the author\'s own button and popover are used, their words kept, and given back when the element goes', async () => {
  const host = await fresh(
    '<vera-date-picker><label>Week <input type="date" value="2026-12-16"></label><button data-vera-part="trigger">Open</button>' +
      '<div data-vera-part="popup" popover aria-label="Week"><vera-calendar first-day="mon"></vera-calendar><p>Note</p></div></vera-date-picker>',
  );
  const [button, box] = [trigger(), popup()];
  assert.equal(host.querySelectorAll('[data-vera-part="trigger"], [data-vera-part="popup"]').length, 2, 'none added');
  assert.equal(button.hasAttribute('aria-label'), false);
  assert.equal(box.getAttribute('aria-label'), 'Week');
  await click(button);
  assert.equal(document.querySelectorAll('vera-calendar').length, 1);
  assert.equal(focused(), '2026-12-16');
  await click(cell('2026-12-17'));
  assert.equal(input().value, '2026-12-17');
  assert.equal(button.getAttribute('popovertarget'), box.id, 'CONTROL: wired');
  assert.equal(button.type, 'button', 'never a submit');
  host.remove();
  await settle();
  for (const name of ['popovertarget', 'type', 'data-vera-date-picker-part']) assert.equal(button.hasAttribute(name), false, name);
  for (const name of ['role', 'id', 'data-vera-date-picker-part']) assert.equal(box.hasAttribute(name), false, name);
  assert.equal(box.getAttribute('aria-label'), 'Week', 'the author\'s ARIA is left');
});

test('taken out and put back it is served once; an input that comes later, or is swapped, is served', async () => {
  const host = await fresh(LABELED(' value="2026-12-16"'));
  host.remove();
  await settle();
  assert.equal(host.querySelector('button'), null);
  assert.equal(host.querySelector('input').hasAttribute('data-vera-date-picker-part'), false);
  document.body.append(host);
  await settle();
  assert.equal(host.querySelectorAll('button').length, 1);
  const other = document.createElement('input');
  other.type = 'date';
  other.value = '2027-02-03';
  other.setAttribute('aria-label', 'Return');
  host.querySelector('input').replaceWith(other);
  await settle();
  assert.equal(host.querySelectorAll('button').length, 1);
  assert.equal(trigger().getAttribute('aria-label'), 'Choose date, Return');
  await click(trigger());
  assert.equal(focused(), '2027-02-03');
});

test('a wait of its own ends with the element: a warning due and a reset under way', async () => {
  const host = await fresh(LABELED(' value="2026-12-16"'));
  const { clearTimeout } = win;
  const { setTimeout } = win;
  const waiting = new Set();
  win.setTimeout = (fn, ms) => {
    const id = setTimeout.call(win, () => (waiting.delete(id), fn()), ms);
    waiting.add(id);
    return id;
  };
  win.clearTimeout = (id) => (waiting.delete(id), clearTimeout.call(win, id));
  try {
    const again = host.cloneNode(false);
    again.innerHTML = '<input type="date">';
    const form = document.body.appendChild(document.createElement('form'));
    form.append(again);
    flush();
    const naming = waiting.size;
    assert.ok(naming > 0, 'CONTROL: the naming wait is seen');
    form.reset();
    assert.equal(waiting.size, naming + 1, 'CONTROL: the reset wait too');
    again.remove();
    flush();
    await Promise.resolve();
    flush();
    assert.equal(waiting.size, 0);
  } finally {
    Object.assign(win, { clearTimeout, setTimeout });
  }
  await settle();
  assert.deepEqual(said, []);
});

test('hostile text in the label and in trigger-label stays text', async () => {
  const hostile = '<img src=x onerror=alert(1)>';
  const host = await fresh('<vera-date-picker><label><span></span><input type="date"></label></vera-date-picker>');
  host.querySelector('span').textContent = hostile;
  host.setAttribute('trigger-label', hostile);
  await click(trigger());
  assert.equal(trigger().getAttribute('aria-label'), `${hostile}, ${hostile}`, 'CONTROL: it arrived');
  assert.equal($('img'), null);
});

test('development says what is missing, and production nothing', async () => {
  const expected = (...list) => (isProduction ? [] : list);
  await fresh(LABELED());
  assert.deepEqual(codes(), [], 'CONTROL: nothing is wrong');
  await fresh('<vera-date-picker><input type="text" aria-label="Departure"></vera-date-picker>');
  assert.deepEqual(codes(), expected('date-picker-no-input'));
  if (!isProduction) assert.match(said[0], /^\[vera\] /);
  await fresh('<vera-date-picker><input type="date"></vera-date-picker>');
  assert.deepEqual(codes(), expected('date-picker-no-name'));
  assert.equal(trigger().getAttribute('aria-label'), 'Choose date');
});

test("an input that stops being served before the popover's toggle is heard closes the author's own popover (CONTROL: it was open)", async () => {
  await fresh('<vera-date-picker><label>D <input type="date" name="d" value="2026-12-16"></label><div data-vera-part="popup" popover></div></vera-date-picker>');
  const mine = popup();
  trigger().click();
  assert.equal(open.has(mine), true, 'CONTROL');
  /** The observer's microtask, before the task `toggle` comes in. */
  input().type = 'text';
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(open.has(mine), false);
});

test('an input that stops being served while a day has focus takes the focus, since the button goes (CONTROL: the day had it)', async () => {
  await fresh('<vera-date-picker><label>When <input type="date" value="2026-12-10"></label></vera-date-picker>');
  trigger().click();
  await settle();
  assert.equal(document.activeElement.getAttribute('data-date'), '2026-12-10', 'CONTROL');
  const field = input();
  field.type = 'text';
  await settle();
  assert.equal(document.activeElement === field, true);
});

test("the button says what it opens, and an author's own aria-haspopup stays", async () => {
  await fresh('<vera-date-picker><input type="date" aria-label="D"></vera-date-picker>');
  assert.equal(trigger().getAttribute('aria-haspopup'), 'dialog');
  await fresh('<vera-date-picker><input type="date" aria-label="D"><button data-vera-part="trigger" aria-haspopup="true">x</button></vera-date-picker>');
  assert.equal(trigger().getAttribute('aria-haspopup'), 'true');
});

test('a range opened from its second input shows that one\'s month, in a calendar of the author\'s and at a later opening (CONTROL: from the first, the first\'s)', async () => {
  const from = async (at) => {
    document.querySelectorAll('input')[at].focus();
    await press(' ');
    return focused();
  };
  const heading = () => $('[data-vera-part="heading"]').textContent;
  await fresh('<vera-date-picker><input type="date" aria-label="A" value="2026-12-20"><input type="date" aria-label="B" value="2027-01-09"><div data-vera-part="popup" popover><vera-calendar></vera-calendar></div></vera-date-picker>');
  assert.deepEqual([await from(1), heading()], ['2027-01-09', 'January 2027'], 'the author\'s, at its first opening');
  popup().hidePopover();
  await settle();
  assert.deepEqual([await from(0), heading()], ['2026-12-20', 'December 2026'], 'CONTROL');
  await fresh(RANGE(' value="2026-12-20"', ' value="2027-01-09"'));
  assert.equal(await from(1), '2027-01-09');
  popup().hidePopover();
  await settle();
  document.querySelectorAll('input')[0].value = '2026-11-20';
  assert.deepEqual([await from(1), heading()], ['2027-01-09', 'January 2027'], 'a value a script wrote since');
});

test('two times on one day: an end earlier than the start is raised to it (CONTROL: on two days each keeps its time)', async () => {
  const timed = async (first, last) => {
    await fresh(`<vera-date-picker><input type="datetime-local" aria-label="A" value="${first}"><input type="${last.length > 10 ? 'datetime-local' : 'date'}" aria-label="B" value="${last}"></vera-date-picker>`);
    await click(trigger());
  };
  await timed('2026-12-10T14:00', '2026-12-12T10:00');
  await click(cell('2026-12-15'));
  await click(cell('2026-12-15'));
  assert.deepEqual([both(), isOpen()], [['2026-12-15T14:00', '2026-12-15T14:00'], false]);
  await timed('2026-12-10T14:00', '2026-12-12T10:00');
  await click(cell('2026-12-15'));
  await click(cell('2026-12-17'));
  assert.deepEqual(both(), ['2026-12-15T14:00', '2026-12-17T10:00'], 'CONTROL');
  await timed('2026-12-10T14:00', '2026-12-12');
  await click(cell('2026-12-15'));
  await click(cell('2026-12-15'));
  assert.deepEqual(both(), ['2026-12-15T14:00', '2026-12-15'], 'a day alone stays a day');
});

test('what is written on the page\'s own clear and preset buttons is given back with the element, and what the page wrote stays', async () => {
  const host = await fresh(
    `<vera-date-picker><input type="date" aria-label="A" min="2026-12-07"><div data-vera-part="popup" popover><vera-calendar></vera-calendar><button type="button" data-vera-part="clear">None</button>${PRESET('2026-12-01')}${PRESET('2026-12-24').replace('<button', '<button aria-disabled="true"')}</div></vera-date-picker>`,
  );
  const clear = popup().querySelector('[data-vera-part="clear"]');
  const [early, theirs] = popup().querySelectorAll('[data-vera-part="preset"]');
  const states = () => [clear.disabled, early.getAttribute('aria-disabled'), theirs.getAttribute('aria-disabled')];
  assert.deepEqual(states(), [false, null, 'true'], 'before an opening');
  await click(trigger());
  assert.deepEqual(states(), [true, 'true', 'true'], 'CONTROL: written');
  await click(theirs);
  assert.deepEqual([both(), isOpen()], [[''], true], 'theirs counts as disabled');
  host.remove();
  await settle();
  assert.deepEqual(states(), [false, null, 'true'], 'given back');
  await fresh('<vera-date-picker><input type="date" aria-label="A" value="2026-12-16"><div data-vera-part="popup" popover><vera-calendar></vera-calendar><button type="button" data-vera-part="clear" disabled>None</button></div></vera-date-picker>');
  await click(trigger());
  assert.equal(popup().querySelector('[data-vera-part="clear"]').disabled, true, 'a button the page disabled stays so, though there is a date to clear');
});

test('a clear or a preset pressed where the press focuses no button gives focus back all the same (CONTROL: focus was nowhere)', async () => {
  for (const part of ['clear', 'preset']) {
    await fresh(`<vera-date-picker><input type="date" aria-label="A" value="2026-12-16"><div data-vera-part="popup" popover><vera-calendar></vera-calendar><button type="button" data-vera-part="clear">None</button>${PRESET('2026-12-24')}</div></vera-date-picker>`);
    await click(trigger());
    document.activeElement.blur();
    assert.deepEqual([focused(), isOpen()], ['body', true], 'CONTROL');
    await click(popup().querySelector(`[data-vera-part="${part}"]`));
    assert.deepEqual([focused(), isOpen()], ['trigger', false], part);
  }
});

test("the author's own popover and button that come some tasks after the input are used, as in a picker drawn whole; the calendar's own changes serve nothing again", async () => {
  const OWN = { popup: '<div data-vera-part="popup" popover id="mine"><vera-calendar first-day="mon"></vera-calendar><button type="button" data-vera-part="trigger">no picker\'s</button></div>', trigger: '<button type="button" data-vera-part="trigger">Pick</button>' };
  const shape = (host) => [...host.querySelectorAll(':scope > *')].map((each) => `${each.localName}.${each.getAttribute('data-vera-part') ?? ''}.${each.id === 'mine' ? 'mine' : each.textContent.trim() === 'Pick' ? 'theirs' : ''}`);
  for (const parts of [['trigger'], ['popup'], ['trigger', 'popup']]) {
    const markup = parts.map((name) => OWN[name]).join('');
    const whole = shape(await fresh(`<vera-date-picker><label>Departure <input type="date" name="d"></label>${markup}</vera-date-picker>`)).sort();
    const host = await fresh(LABELED(' value="2026-12-16"'));
    assert.notDeepEqual(shape(host).sort(), whole, 'CONTROL: ours, until theirs comes');
    host.insertAdjacentHTML('beforeend', markup);
    await settle();
    assert.deepEqual(shape(host).sort(), whole, `late: ${parts}`);
    const made = host.querySelector(':scope > button');
    await click(made);
    assert.equal(isOpen(), true, 'it opens');
    assert.equal(host.querySelectorAll('[data-vera-calendar]').length, 1);
    await press('PageDown');
    await press('PageUp');
    assert.equal(isOpen(), true, 'paged, it stays open');
    assert.equal(host.querySelector(':scope > button'), made, 'and nothing was made again');
    await click(cell('2026-12-18'));
    assert.equal(host.querySelector('input').value, '2026-12-18');
  }
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<div data-vera-date-picker>/);
});
