/**
 * **<vera-time-picker> over the author's own time input, in jsdom, through the built bundle, both builds**: the arithmetic of
 * its times alone, then what is offered from `interval`, `min`, `max`, `step` and a `<datalist>`, which time gets focus, what
 * a choice writes and says, the keys, reset, what is given back, and the development warnings. jsdom has no popovers:
 * `popovers.mjs` stands in. Every expected label is asked of `Intl` here, so no row knows the machine's language; real
 * focus, Escape, the press outside, scrolling and the form's submission are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { popovers } from './popovers.mjs';
import { inRange, intervalOf, minutesOf, nearestOf, passesMidnight, timeOf, timesBetween } from '../packages/components/time-picker/src/time-picker/times.ts';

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
console.warn = (...args) => (String(args[0]).trim().endsWith('(time-picker-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));
const open = popovers(win);

const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/time-picker');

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
  return document.querySelector('vera-time-picker');
};
const $ = (selector) => document.querySelector(selector);
const input = () => $('input');
const trigger = () => $('[data-vera-part="trigger"]');
const popup = () => $('[data-vera-part="popup"]');
const items = () => [...document.querySelectorAll('[data-vera-part="option"]')];
const isOpen = () => open.has(popup());
/** A time as the list writes it, with the browser's language whatever it is here. */
const spoken = (time, hourCycle = 'h23') => new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'UTC', hourCycle }).format(new Date(`1970-01-01T${time}:00Z`));
const texts = () => items().map((item) => item.textContent);
const item = (time) => items().find((each) => each.textContent === spoken(time));
/** The focused option's text, or the part or the tag of what is focused instead. */
const focused = () => {
  const at = document.activeElement;
  return at.getAttribute('role') === 'option' ? at.textContent : (at.getAttribute('data-vera-part') ?? at.localName);
};
const press = async (key, more = {}) => {
  const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...more });
  document.activeElement.dispatchEvent(event);
  await settle();
  return event;
};
const click = async (node) => {
  const event = new win.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 });
  node.dispatchEvent(event);
  await settle();
  return event;
};
const heard = () => {
  const log = [];
  for (const type of ['input', 'change']) document.body.addEventListener(type, (event) => log.push(`${type} ${event.target.localName}`));
  return log;
};
const codes = () => said.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);
/** `h23` throughout, so a row's times have one form. */
const PICKER = (attributes = '', host = '', after = '') => `<vera-time-picker hour-cycle="h23"${host}><label>Start <input type="time" name="t"${attributes}></label>${after}</vera-time-picker>`;

test('times: what a time input can say is read, and nothing else', () => {
  assert.deepEqual(['00:00', '09:15', '23:59', '09:15:30', '09:15:30.5'].map(minutesOf), [0, 555, 1439, 555.5, 555 + 30.5 / 60]);
  assert.deepEqual(['', '9:15', '24:00', '09:60', '09:15:60', ' 09:15', '09:15 PM', '09:15:'].map(minutesOf), Array(8).fill(null));
  assert.deepEqual([0, 555, 1439, 1440, 1500].map(timeOf), ['00:00', '09:15', '23:59', '00:00', '01:00']);
});

test('times: an interval is a positive number of whole minutes, else 30', () => {
  assert.deepEqual([null, '', '0', '-5', 'soon', 'Infinity', 'NaN'].map(intervalOf), Array(7).fill(30));
  assert.deepEqual(['15', '1', '7.4', '0.001', '2000'].map(intervalOf), [15, 1, 7, 1, 2000]);
});

test('times: from min to max, counted from min, past midnight where min is the later', () => {
  const said = (min, max, interval) => timesBetween(min && minutesOf(min), max && minutesOf(max), interval).map(timeOf);
  assert.deepEqual(said('08:10', '10:00', 30), ['08:10', '08:40', '09:10', '09:40']);
  assert.deepEqual(said('08:00', '09:00', 30), ['08:00', '08:30', '09:00'], 'max itself');
  assert.deepEqual(said('22:30', '00:30', 30), ['22:30', '23:00', '23:30', '00:00', '00:30']);
  assert.deepEqual(said('22:30', null, 60), ['22:30', '23:30'], 'no max: the day ends');
  assert.deepEqual(said(null, '01:00', 30), ['00:00', '00:30', '01:00']);
  assert.deepEqual(said('09:00', '09:00', 30), ['09:00']);
  assert.deepEqual(said('08:00:30', '08:03', 1), ['08:01', '08:02', '08:03'], 'whole minutes');
  assert.equal(said(null, null, 1).length, 1440);
  assert.equal(new Set(said('00:01', '00:00', 1)).size, 1440, 'a whole day around, each once');
});

test('times: within the limits, around midnight too', () => {
  const at = (time, min, max) => inRange(minutesOf(time), minutesOf(min), minutesOf(max));
  assert.deepEqual(['07:59', '08:00', '18:00', '18:01'].map((time) => at(time, '08:00', '18:00')), [false, true, true, false]);
  assert.deepEqual(['21:59', '22:00', '00:00', '04:00', '04:01'].map((time) => at(time, '22:00', '04:00')), [false, true, true, true, false]);
  assert.deepEqual(['00:00', '23:59'].map((time) => at(time, '', '')), [true, true]);
  assert.deepEqual([passesMidnight(60, 30), passesMidnight(30, 60), passesMidnight(60, null), passesMidnight(30, 30)], [true, false, false, false]);
});

test('times: the nearest, the earlier of two as near in any order, and through midnight only where the limits pass it', () => {
  const near = (times, at, around = false) => times[nearestOf(times.map(minutesOf), minutesOf(at), around)];
  assert.equal(near(['09:00', '09:30'], '09:10'), '09:00');
  assert.equal(near(['09:00', '09:30'], '09:20'), '09:30');
  assert.equal(near(['09:00', '09:30'], '09:15'), '09:00');
  assert.equal(near(['09:30', '09:00'], '09:15'), '09:00');
  assert.equal(near(['09:00', '09:30'], '09:15:01'), '09:30', 'seconds count');
  assert.equal(near(['23:30', '00:00'], '23:50', true), '00:00');
  assert.equal(near(['00:00', '23:30'], '23:50'), '23:30');
  assert.equal(near(['23:30', '00:00'], '23:45', true), '23:30');
  assert.equal(near(['23:50', '00:20'], '00:05', true), '23:50', 'the earlier is yesterday\'s');
  assert.equal(near(['08:00', '18:00'], '23:00'), '18:00');
  assert.equal(nearestOf([], 5, false), -1);
});

test('at rest: a named button after the label, an empty list, and nothing said', async () => {
  const host = await fresh(PICKER(' value="09:00"'));
  assert.equal(host.querySelector('label').nextElementSibling === trigger(), true);
  assert.deepEqual(['aria-haspopup', 'aria-label', 'popovertarget'].map((name) => trigger().getAttribute(name)), ['listbox', 'Choose time, Start', popup().id]);
  assert.deepEqual(['role', 'aria-label', 'popover', 'tabindex'].map((name) => popup().getAttribute(name)), ['listbox', 'Choose time, Start', 'auto', '-1']);
  assert.equal(items().length, 0, 'made at the opening');
  await click(trigger());
  assert.equal(items().length, 48, 'CONTROL: a day of half hours');
  assert.equal(items().every((each) => each.getAttribute('role') === 'option'), true);
  assert.equal(popup().lang, new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).resolvedOptions().locale);
  assert.deepEqual(said, []);
});

test('the list is made from interval, min and max, and what step refuses is not in it', async () => {
  await fresh(PICKER(' min="08:00" max="09:30"', ' interval="15"'));
  await click(trigger());
  const all = ['08:00', '08:15', '08:30', '08:45', '09:00', '09:15', '09:30'];
  assert.deepEqual(texts(), all.map((time) => spoken(time)));
  input().step = '1800';
  await settle();
  const probe = document.createElement('input');
  probe.type = 'time';
  Object.assign(probe, { min: '08:00', step: '1800', value: '08:15' });
  assert.equal(probe.validity.stepMismatch, true, 'CONTROL: jsdom judges step');
  assert.deepEqual(texts(), ['08:00', '08:30', '09:00', '09:30'].map((time) => spoken(time)), 'followed while open');
  await fresh(PICKER(' min="23:00" max="00:30"'));
  await click(trigger());
  assert.deepEqual(texts(), ['23:00', '23:30', '00:00', '00:30'].map((time) => spoken(time)));
});

test('with a step and no min the times count from the value attribute, as the platform does (CONTROL: with no step, from midnight)', async () => {
  await fresh(PICKER(' value="09:10" max="01:30"'));
  await click(trigger());
  assert.deepEqual(texts(), ['00:00', '00:30', '01:00', '01:30'].map((time) => spoken(time)), 'CONTROL');
  await fresh(PICKER(' value="09:40" step="1800" max="01:30"'));
  await click(trigger());
  assert.deepEqual(texts(), ['00:10', '00:40', '01:10'].map((time) => spoken(time)));
  await fresh(PICKER(' value="09:10" step="60" max="01:00"'));
  await click(trigger());
  assert.deepEqual(texts(), ['00:00', '00:30', '01:00'].map((time) => spoken(time)), 'a step of a minute refuses none');
});

test('hour-cycle writes the list, and a word that is none of the two is as if absent', async () => {
  for (const [value, cycle] of [['h23', 'h23'], ['h12', 'h12']]) {
    const host = await fresh(PICKER(' min="14:30" max="14:30"'));
    host.setAttribute('hour-cycle', value);
    await click(trigger());
    assert.deepEqual(texts(), [spoken('14:30', cycle)]);
  }
  assert.notEqual(spoken('14:30', 'h12'), spoken('14:30', 'h23'), 'CONTROL: the two differ');
  const host = await fresh(PICKER(' min="14:30" max="14:30"'));
  host.setAttribute('hour-cycle', 'h99');
  await click(trigger());
  assert.deepEqual(texts(), [new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'UTC' }).format(870 * 60_000)]);
});

test('at the opening: the input\'s own time is selected and focused; a nearest one is focused and not selected; none, the first', async () => {
  const selected = () => items().filter((each) => each.getAttribute('aria-selected') === 'true').map((each) => each.textContent);
  for (const [value, at, chosen] of [['09:30', '09:30', ['09:30']], ['09:40', '09:30', []], ['09:15', '09:00', []], ['09:30:10', '09:30', []], ['', '00:00', []]]) {
    await fresh(PICKER(` step="1" value="${value}"`));
    await click(trigger());
    assert.equal(focused(), spoken(at), value);
    assert.deepEqual(selected(), chosen.map((time) => spoken(time)), value);
    assert.equal(items().filter((each) => each.tabIndex === 0).length, 1, 'one tab stop');
  }
});

test('the arrows, Home and End move and write nothing; Enter writes once, closes, and focus is on the button', async () => {
  await fresh(PICKER(' value="09:30"'));
  const log = heard();
  await click(trigger());
  for (const [key, time] of [['ArrowDown', '10:00'], ['ArrowUp', '09:30'], ['End', '23:30'], ['ArrowDown', '23:30'], ['Home', '00:00'], ['ArrowUp', '00:00']]) {
    await press(key);
    assert.equal(focused(), spoken(time), key);
  }
  assert.deepEqual([input().value, log.length, isOpen()], ['09:30', 0, true]);
  assert.equal((await press('Enter', { repeat: true })).defaultPrevented, true);
  await press('Enter', { ctrlKey: true });
  assert.equal(isOpen(), true, 'neither the press that opened it nor one with a modifier is a choice');
  await press('Enter');
  assert.equal(input().value, '00:00');
  assert.deepEqual(log, ['input input', 'change input']);
  assert.equal(isOpen(), false);
  assert.equal(focused(), 'trigger');
});

test('Space and a press choose; the time already there closes and says nothing', async () => {
  await fresh(PICKER(' value="09:30"'));
  const log = heard();
  await click(trigger());
  await press(' ');
  assert.deepEqual([isOpen(), log.length], [false, 0]);
  await click(trigger());
  assert.equal((await click(item('11:00'))).defaultPrevented, true, 'a label around the element does not get the press');
  assert.equal(input().value, '11:00');
  assert.deepEqual([isOpen(), log], [false, ['input input', 'change input']], 'CONTROL');
});

test('typing goes by what is read and by HH:MM', async () => {
  const host = await fresh(PICKER(' min="08:00" max="18:00" value="08:00"', ' interval="60"'));
  host.setAttribute('hour-cycle', 'h12');
  const at = (time) => spoken(time, 'h12');
  for (const typed of ['14', '14:00']) {
    await click(trigger());
    for (const key of typed) document.activeElement.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true }));
    assert.equal(focused(), at('14:00'), typed);
    assert.equal(input().value, '08:00', 'and writes nothing');
    popup().hidePopover();
    await settle();
    /** The buffer is warm for half a second. */
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
  await click(trigger());
  const word = at('14:00')[0];
  await press(word);
  const first = items().slice(1).find((each) => each.textContent.startsWith(word));
  assert.equal(focused(), first.textContent, 'CONTROL: the words alone');
});

test('"22" finds 22:00 in a 24-hour list', async () => {
  await fresh(PICKER(' min="19:00" max="23:00"'));
  await click(trigger());
  await press('2');
  assert.equal(focused(), spoken('20:00'), 'CONTROL');
  document.activeElement.dispatchEvent(new win.KeyboardEvent('keydown', { key: '2', bubbles: true, cancelable: true, composed: true }));
  assert.equal(focused(), spoken('22:00'));
});

test('a datalist replaces the made times: its labels, a taken slot that is reached and not chosen, and what cannot be offered left out', async () => {
  const list =
    '<datalist id="slots"><option value="09:15" label="Early"></option><option value="10:40" disabled></option><option value="13:05">Late</option>' +
    '<option value="07:00"></option><option value="9:30"></option><option value="11:00:00"></option><option value="11:30"></option></datalist>';
  await fresh(PICKER(' list="slots" min="08:00" max="18:00"', '', list));
  assert.equal(input().hasAttribute('list'), false, 'off while served');
  const log = heard();
  await click(trigger());
  assert.deepEqual(texts(), ['Early', spoken('10:40'), 'Late', spoken('11:30')]);
  await press('ArrowDown');
  assert.equal(focused(), spoken('10:40'));
  assert.equal(document.activeElement.getAttribute('aria-disabled'), 'true');
  await press('Enter');
  await click(document.activeElement);
  assert.deepEqual([isOpen(), input().value, log.length], [true, '', 0]);
  await press('ArrowDown');
  await press('Enter');
  assert.equal(input().value, '13:05', 'CONTROL');
  await click(trigger());
  await press('ArrowUp');
  $('datalist').insertAdjacentHTML('beforeend', '<option value="17:00" label="Last"></option>');
  await settle();
  assert.equal(texts().at(-1), 'Last', 'followed while open');
  assert.equal(focused(), spoken('10:40'), 'and focus is on the same time, not on the one in the input');
});

test('typing while open reads no datalist whole, and an edit to one outside the element is followed (CONTROL: the edit shows)', async () => {
  await fresh(`${PICKER(' list="slots"')}<datalist id="slots"><option value="09:00"></option><option value="10:00"></option></datalist>`);
  await click(trigger());
  const list = $('datalist');
  const { get } = Object.getOwnPropertyDescriptor(win.Element.prototype, 'innerHTML');
  let reads = 0;
  Object.defineProperty(list, 'innerHTML', { configurable: true, get() {
    reads++;
    return get.call(this);
  } });
  try {
    for (const value of ['09:00', '10:00', '09:00']) {
      input().value = value;
      input().dispatchEvent(new win.Event('input', { bubbles: true }));
    }
    assert.equal(reads, 0, 'three keys, no reading of the whole list');
    list.insertAdjacentHTML('beforeend', '<option value="11:00" label="Late"></option>');
    input().dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.equal(texts().at(-1), 'Late', 'CONTROL: an edit in the same task is followed');
  } finally {
    delete list.innerHTML;
  }
});

test('its own writes in the popup do not make it look for its input again (CONTROL: a node of the page\'s does)', async () => {
  const host = await fresh(PICKER());
  const own = host.querySelector.bind(host);
  let looks = 0;
  host.querySelector = (selector) => {
    if (selector === 'input[type="time"]') looks++;
    return own(selector);
  };
  try {
    await click(trigger());
    await press('ArrowDown');
    await press('Enter');
    assert.equal(looks, 0, 'opening, moving and choosing');
    host.append(document.createElement('span'));
    await settle();
    assert.equal(looks, 1, 'CONTROL');
  } finally {
    delete host.querySelector;
  }
});

test('the list attribute is given back when the element goes, and not over one the page wrote since', async () => {
  const host = await fresh(PICKER(' list="slots"'));
  const field = input();
  host.remove();
  await settle();
  assert.equal(field.getAttribute('list'), 'slots');
  assert.equal(host.innerHTML, '<label>Start <input type="time" name="t" list="slots"></label>');
  document.body.append(host);
  await settle();
  assert.equal(field.hasAttribute('list'), false, 'CONTROL: served again');
  host.remove();
  field.setAttribute('list', 'mine');
  await settle();
  assert.equal(field.getAttribute('list'), 'mine');
});

/** The reader's clock, stopped at a time of today; put back by the answer. */
const clockAt = (hours, minutes) => {
  const RealDate = Date;
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      if (args.length > 0) super(...args);
      else super(2026, 11, 16, hours, minutes, 41);
    }
  };
  return () => {
    globalThis.Date = RealDate;
  };
};

test('now-label puts a first row that writes the reader\'s own time, read when it is chosen (CONTROL: without it the first row is a time)', async () => {
  await fresh(PICKER(' value="09:00"'));
  await click(trigger());
  assert.equal(texts()[0], spoken('00:00'), 'CONTROL');
  let back = clockAt(14, 7);
  try {
    await fresh(PICKER(' value="09:00"', ' now-label="<i>Now</i>"'));
    const log = heard();
    await click(trigger());
    assert.deepEqual([texts()[0], texts()[1], focused()], ['<i>Now</i>', spoken('00:00'), spoken('09:00')], 'a word, never markup; the input\'s own time has the focus');
    back();
    back = clockAt(14, 9);
    await click(items()[0]);
    assert.deepEqual([input().value, isOpen(), log], ['14:09', false, ['input input', 'change input']], 'two minutes after the opening');
    await fresh(PICKER('', ' now-label="Now"'));
    await click(trigger());
    assert.deepEqual([focused(), items()[0].getAttribute('aria-selected')], ['Now', 'false'], 'no time yet: it has the focus, and is no selection');
    await press('Enter');
    assert.equal(input().value, '14:09');
    await fresh(PICKER(' value="13:58"', ' now-label="Now"'));
    await click(trigger());
    assert.equal(focused(), spoken('14:00'), 'never the nearest to a time that is typed');
  } finally {
    back();
  }
});

test('now keeps to step, min and max, and stays out of the author\'s own slots', async () => {
  const back = clockAt(14, 9);
  try {
    await fresh(PICKER(' step="900" min="08:00"', ' now-label="Now" interval="15"'));
    await click(trigger());
    await click(items()[0]);
    assert.deepEqual([input().value, input().validity.stepMismatch], ['14:15', false], 'the nearest quarter');
    await fresh(PICKER(' min="15:00" max="18:00"', ' now-label="Now"'));
    await click(trigger());
    assert.equal(items()[0].getAttribute('aria-disabled'), 'true');
    await click(items()[0]);
    assert.deepEqual([input().value, isOpen()], ['', true], 'not open yet');
    await fresh(PICKER(' min="14:08:30" max="14:08:40"', ' now-label="Now"'));
    await click(trigger());
    assert.deepEqual([isOpen(), items().length], [false, 0], 'no whole minute between the limits: now alone does not open it');
    await fresh(PICKER(' min="14:08" max="14:10"', ' now-label="Now"'));
    await click(trigger());
    assert.deepEqual([isOpen(), items().length], [true, 2], 'CONTROL');
    await fresh(PICKER(' list="s"', ' now-label="Now"', '<datalist id="s"><option value="09:15"></option></datalist>'));
    await click(trigger());
    assert.deepEqual(texts(), [spoken('09:15')]);
  } finally {
    back();
  }
});

test('clear-label puts a row before the times that empties the input as an edit does; with nothing to clear it cannot be chosen', async () => {
  const back = clockAt(14, 9);
  try {
    await fresh(PICKER(' value="09:00"', ' clear-label="<b>Clear</b>"'));
    const log = heard();
    const state = () => [items()[0].getAttribute('aria-disabled'), items()[0].getAttribute('aria-selected')];
    await click(trigger());
    assert.deepEqual([texts().slice(0, 2), state(), focused()], [['<b>Clear</b>', spoken('00:00')], [null, 'false'], spoken('09:00')], 'a word, never markup');
    await click(items()[0]);
    assert.deepEqual([input().value, isOpen(), log.splice(0)], ['', false, ['input input', 'change input']]);
    await click(trigger());
    assert.deepEqual([state(), focused()], [['true', 'false'], spoken('00:00')], 'the first time has the focus, not the row');
    await click(items()[0]);
    assert.deepEqual([isOpen(), log], [true, []], 'nothing to clear');
    input().value = '09:00';
    input().dispatchEvent(new win.Event('input', { bubbles: true }));
    assert.deepEqual(state(), [null, 'false'], 'typed while it is open');
    await press('Home');
    await press('Enter');
    assert.deepEqual([input().value, isOpen()], ['', false], 'by the keys');

    await fresh(PICKER('', ' clear-label="Clear" now-label="Now"'));
    await click(trigger());
    assert.deepEqual([texts().slice(0, 3), focused()], [['Now', 'Clear', spoken('00:00')], 'Now']);
    await fresh(PICKER(' value="13:58"', ' clear-label="Clear" now-label="Now"'));
    await click(trigger());
    assert.equal(focused(), spoken('14:00'), 'never the nearest');
    await fresh(PICKER(' value="09:15" list="s"', ' clear-label="Clear"', '<datalist id="s"><option value="09:15"></option></datalist>'));
    await click(trigger());
    assert.deepEqual(texts(), ['Clear', spoken('09:15')], 'before the author\'s own slots too');
    await fresh(PICKER(' value="09:00" min="14:08:30" max="14:08:40"', ' clear-label="Clear"'));
    await click(trigger());
    assert.equal(isOpen(), false, 'not alone');
    await fresh(PICKER(' value="09:00" readonly', ' clear-label="Clear"'));
    await click(trigger());
    assert.equal(isOpen(), false, 'a read-only input opens no list');
    await fresh(PICKER(' value="09:00"'));
    await click(trigger());
    assert.equal(texts()[0], spoken('00:00'), 'CONTROL: without it the first row is a time');
    $('vera-time-picker').setAttribute('clear-label', 'Clear');
    await settle();
    assert.deepEqual([texts()[0], focused()], ['Clear', spoken('09:00')], 'written while it is open');
  } finally {
    back();
  }
});

test('what is typed while it is open is followed, and a reset', async () => {
  await fresh(`<form>${PICKER(' value="09:00"')}</form>`);
  const selected = () => items().find((each) => each.getAttribute('aria-selected') === 'true')?.textContent;
  await click(trigger());
  assert.equal(selected(), spoken('09:00'), 'CONTROL');
  input().value = '12:00';
  input().dispatchEvent(new win.Event('input', { bubbles: true }));
  assert.equal(selected(), spoken('12:00'));
  $('form').reset();
  await settle();
  assert.equal(selected(), spoken('09:00'));
});

test('disabled and read-only: the button is off, nothing opens it, and one set while open closes it', async () => {
  for (const name of ['disabled', 'readonly']) {
    await fresh(PICKER(` value="09:00" ${name}`));
    assert.equal(trigger().disabled, true, name);
    popup().showPopover();
    assert.equal(isOpen(), false, name);
    input().removeAttribute(name);
    await settle();
    await click(trigger());
    assert.equal(isOpen(), true, `${name}: CONTROL`);
    input().setAttribute(name, '');
    await settle();
    assert.equal(isOpen(), false, name);
  }
});

test('an input that comes later or is swapped is served, and so is one whose button or list was taken out', async () => {
  const host = await fresh('<vera-time-picker hour-cycle="h23"></vera-time-picker>');
  for (const name of ['Start', 'End']) {
    host.innerHTML = `<input type="time" aria-label="${name}" value="09:00">`;
    await settle();
    assert.equal(trigger().getAttribute('aria-label'), `Choose time, ${name}`);
  }
  for (const part of [trigger, popup]) {
    part().remove();
    await settle();
    assert.equal(host.querySelectorAll('[data-vera-part]').length, 2);
    await click(trigger());
    assert.equal(focused(), spoken('09:00'));
    popup().hidePopover();
    await settle();
  }
  host.insertAdjacentHTML('beforeend', '<button data-vera-part="trigger">Mine</button>');
  await settle();
  assert.deepEqual([...host.querySelectorAll('button')].map((each) => each.textContent), ['Mine'], 'the author\'s own takes over');
});

test('a wait of its own ends with the element', async () => {
  const host = await fresh(PICKER());
  const { clearTimeout, setTimeout } = win;
  const waiting = new Set();
  win.setTimeout = (fn, ms) => {
    const id = setTimeout.call(win, () => (waiting.delete(id), fn()), ms);
    waiting.add(id);
    return id;
  };
  win.clearTimeout = (id) => (waiting.delete(id), clearTimeout.call(win, id));
  try {
    const again = host.cloneNode(false);
    again.innerHTML = '<input type="time">';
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

test('hostile text in a slot, the label and trigger-label stays text', async () => {
  const hostile = '<img src=x onerror=alert(1)>';
  const host = await fresh(PICKER(' list="slots"', '', '<datalist id="slots"><option value="09:00"></option></datalist>'));
  $('option').setAttribute('label', hostile);
  host.setAttribute('trigger-label', hostile);
  await click(trigger());
  assert.deepEqual(texts(), [hostile], 'CONTROL: it arrived');
  assert.equal(trigger().getAttribute('aria-label'), `${hostile}, Start`);
  assert.equal($('img'), null);
});

test('development says what is missing, and production nothing', async () => {
  const expected = (...list) => (isProduction ? [] : list);
  await fresh(PICKER());
  await click(trigger());
  assert.deepEqual(codes(), [], 'CONTROL: nothing is wrong');
  await fresh('<vera-time-picker><input type="text" aria-label="Start"></vera-time-picker>');
  assert.deepEqual(codes(), expected('time-picker-no-input'));
  if (!isProduction) assert.match(said[0], /^\[vera\] /);
  await fresh('<vera-time-picker><input type="time"></vera-time-picker>');
  assert.deepEqual(codes(), expected('time-picker-no-name'));
  await fresh(PICKER(' list="none"', '', '<datalist id="none"></datalist>'));
  await click(trigger());
  assert.equal(isOpen(), false);
  assert.deepEqual(codes(), expected('time-picker-no-times'));
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<div data-vera-time-picker>/);
});
