/**
 * **<vera-calendar> in jsdom, through the built bundle, both builds**: the date edges (month lengths, leap years, year
 * ends, years before 100, zones with daylight saving, each in its own process), the language's week, min and max, the
 * keys, the events, a script's writes, hostile text and the development warnings. jsdom has no form association and no
 * layout: the form, the focus ring and the look are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en-US"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
const warned = [];
console.warn = (...args) => warned.push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/calendar');

/** Past the task the development warnings wait for. */
const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
  await new Promise((resolve) => win.setTimeout(resolve, 5));
  flush();
};
const fresh = async (markup) => {
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  document.body.innerHTML = markup;
  await settle();
  return document.querySelector('vera-calendar');
};
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const days = () => $$('td[data-date]');
const cell = (date) => $(`td[data-date="${date}"]`);
/** The grid's tab stop: exactly one, or the list says how many. */
const stop = () => {
  const stops = $$('td[tabindex="0"]').map((node) => node.getAttribute('data-date'));
  return stops.length === 1 ? stops[0] : stops;
};
const press = (key, more = {}) => {
  const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
  document.activeElement.dispatchEvent(event);
  flush();
  return event;
};
const click = (node) => {
  node.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  flush();
};
/** From a value, focus its day, press, and read where focus is. */
const from = async (value, key, more = {}, attributes = '') => {
  await fresh(`<vera-calendar value="${value}"${attributes}></vera-calendar>`);
  cell(value).focus();
  press(key, more);
  assert.equal(document.activeElement.getAttribute('data-date'), stop(), `${value} ${key}: focus is on the one tab stop`);
  return stop();
};
const codes = () => warned.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);

if (process.env.VERA_ZONE_ROW) {
  const out = { offsets: [new Date(2026, 0, 1).getTimezoneOffset(), new Date(2026, 6, 1).getTimezoneOffset()], naive: new Date('2026-03-08').getDate() };
  await fresh('<vera-calendar value="2026-03-07"></vera-calendar>');
  cell('2026-03-07').focus();
  out.march = [];
  for (let i = 0; i < 3; i++) {
    press('ArrowRight');
    out.march.push(stop());
  }
  out.dates = days().map((node) => node.getAttribute('data-date'));
  out.spoken = cell('2026-03-08').getAttribute('aria-label');
  await fresh('<vera-calendar value="2026-11-01"></vera-calendar>');
  cell('2026-11-01').focus();
  press('ArrowDown');
  out.november = stop();
  /** The reader's own day: 2026-12-02T02:30Z, the evening before in the west. */
  const RealDate = Date;
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length === 0 ? ['2026-12-02T02:30:00Z'] : args));
    }
  };
  await fresh('<vera-calendar></vera-calendar>');
  out.today = $$('td[aria-current="date"]').map((node) => node.getAttribute('data-date'));
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

test('no zone and no daylight saving moves a day; today is the reader\'s own', () => {
  const run = (TZ) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], { encoding: 'utf8', env: { ...process.env, TZ, VERA_ZONE_ROW: '1' } });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const west = run('America/Los_Angeles');
  const east = run('Pacific/Auckland');
  assert.deepEqual([west.offsets, east.offsets], [[480, 420], [-780, -720]], 'CONTROL: the zones are the ones asked for, with daylight saving');
  assert.deepEqual([west.naive, east.naive], [7, 8], 'CONTROL: the classic bug is there to make, west of Greenwich');
  for (const at of [west, east]) {
    assert.deepEqual(at.march, ['2026-03-08', '2026-03-09', '2026-03-10']);
    assert.equal(at.dates.length, 31);
    assert.equal(new Set(at.dates).size, 31, 'no day twice, none missing');
    assert.equal(at.spoken, 'Sunday, March 8, 2026');
    assert.equal(at.november, '2026-11-08');
  }
  assert.deepEqual([west.today, east.today], [['2026-12-01'], ['2026-12-02']]);
});

test('a month is its own days, six rows, in the right columns', async () => {
  await fresh('<vera-calendar value="2026-12-02"></vera-calendar>');
  assert.equal(days().length, 31);
  assert.equal($$('tbody tr').length, 6);
  assert.equal(cell('2026-12-01').cellIndex, 2, 'a Tuesday, the week starting on Sunday');
  assert.equal($('[data-vera-part="heading"]').textContent, 'December 2026');
  assert.equal($('table').getAttribute('role'), 'grid');
  assert.equal($('table').getAttribute('aria-label'), 'December 2026');
  assert.equal(cell('2026-12-02').getAttribute('aria-label'), 'Wednesday, December 2, 2026');
  assert.equal(cell('2026-12-02').textContent, '2');
  assert.deepEqual($$('td[aria-selected]').map((node) => node.getAttribute('data-date')), ['2026-12-02']);
  assert.deepEqual($$('tr[aria-hidden]').map((row) => row.sectionRowIndex), [5], 'the empty row is hidden from a screen reader');
  for (const [month, length] of [['2026-02', 28], ['2028-02', 29], ['1900-02', 28], ['2000-02', 29], ['2026-04', 30]]) {
    await fresh(`<vera-calendar month="${month}"></vera-calendar>`);
    assert.equal(days().length, length, month);
  }
});

test('paging keeps the date, or takes the month\'s last', async () => {
  assert.equal(await from('2026-01-31', 'PageDown'), '2026-02-28');
  assert.equal(await from('2028-01-31', 'PageDown'), '2028-02-29');
  assert.equal(await from('2026-03-31', 'PageUp'), '2026-02-28');
  assert.equal(await from('2026-01-15', 'PageDown'), '2026-02-15', 'CONTROL: a date both months have');
  assert.equal(await from('2028-02-29', 'PageDown', { shiftKey: true }), '2029-02-28');
  assert.equal(await from('2028-02-29', 'PageUp', { shiftKey: true }), '2027-02-28');
  assert.equal(await from('2026-12-31', 'PageDown'), '2027-01-31');
  assert.equal(await from('2026-01-31', 'PageUp'), '2025-12-31');
});

test('the arrows, Home and End, over the ends of months and years', async () => {
  assert.equal(await from('2026-12-31', 'ArrowRight'), '2027-01-01');
  assert.equal(await from('2027-01-01', 'ArrowLeft'), '2026-12-31');
  assert.equal(await from('2028-02-28', 'ArrowRight'), '2028-02-29');
  assert.equal(await from('2026-02-28', 'ArrowRight'), '2026-03-01');
  assert.equal(await from('2026-12-30', 'ArrowDown'), '2027-01-06');
  assert.equal(await from('2026-12-02', 'ArrowUp'), '2026-11-25');
  assert.equal(await from('2026-12-02', 'Home'), '2026-11-29');
  assert.equal(await from('2026-12-02', 'End'), '2026-12-05');
  assert.equal(await from('2026-12-02', 'Home', {}, ' first-day="mon"'), '2026-11-30');
  assert.equal(await from('2026-12-02', 'End', {}, ' first-day="mon"'), '2026-12-06');
});

test('a key with a modifier, or one that is not ours, is left to the page (CONTROL: the plain key is taken)', async () => {
  await fresh('<vera-calendar value="2026-12-02"></vera-calendar>');
  cell('2026-12-02').focus();
  for (const more of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) assert.equal(press('ArrowRight', more).defaultPrevented, false, JSON.stringify(more));
  assert.equal(press('a').defaultPrevented, false);
  assert.equal(stop(), '2026-12-02');
  assert.equal(press('ArrowRight').defaultPrevented, true);
  assert.equal(stop(), '2026-12-03');
});

test('right to left, Left and Right swap and Up and Down do not', async () => {
  const at = async (key) => {
    await fresh('<div dir="rtl"><vera-calendar value="2026-12-16"></vera-calendar></div>');
    cell('2026-12-16').focus();
    press(key);
    return stop();
  };
  assert.equal(await at('ArrowLeft'), '2026-12-17');
  assert.equal(await at('ArrowRight'), '2026-12-15');
  assert.equal(await at('ArrowDown'), '2026-12-23');
  assert.equal(await from('2026-12-16', 'ArrowLeft'), '2026-12-15', 'CONTROL: left to right');
});

test('years before 100, and the first and last day there are', async () => {
  assert.equal(await from('0099-12-31', 'ArrowRight'), '0100-01-01');
  await fresh('<vera-calendar value="0004-02-29"></vera-calendar>');
  assert.equal(days().length, 29, 'year 4, not 1904');
  assert.equal(cell('0004-02-29').getAttribute('aria-selected'), 'true');
  assert.equal(await from('0001-01-01', 'ArrowLeft'), '0001-01-01');
  assert.equal(await from('0001-01-01', 'PageUp'), '0001-01-01');
  assert.equal(await from('9999-12-31', 'ArrowRight'), '9999-12-31');
  assert.equal(await from('9999-12-31', 'PageDown'), '9999-12-31');
});

test('the week is the language\'s, and first-day overrides it', async () => {
  const shape = async (lang, more = '') => {
    await fresh(`<div lang="${lang}"><vera-calendar month="2026-12" previous-label="x" next-label="y"${more}></vera-calendar></div>`);
    return { first: cell('2026-12-01').cellIndex, weekend: [...new Set($$('td[data-weekend]').map((node) => node.cellIndex))].sort(), digits: cell('2026-12-02').textContent, head: $('th').textContent };
  };
  /** 1 December 2026 was a Tuesday. */
  assert.deepEqual(await shape('en-US'), { first: 2, weekend: [0, 6], digits: '2', head: 'Sun' });
  assert.deepEqual(await shape('fr-FR'), { first: 1, weekend: [5, 6], digits: '2', head: 'lun.' });
  const egypt = await shape('ar-EG');
  assert.equal(egypt.first, 3, 'Saturday first');
  assert.equal(egypt.digits, '٢');
  assert.equal((await shape('en-US', ' first-day="mon"')).first, 1);
  assert.equal((await shape('fr-FR', ' first-day="sun"')).first, 2);
});

test('with no week info in the engine, the first day is the region\'s (CONTROL: the method is gone)', async () => {
  const proto = Intl.Locale.prototype;
  const saved = ['getWeekInfo', 'weekInfo'].map((name) => [name, Object.getOwnPropertyDescriptor(proto, name)]).filter(([, held]) => held);
  assert.ok(saved.length > 0, 'CONTROL: this engine has week info to take away');
  for (const [name] of saved) delete proto[name];
  try {
    assert.equal(new Intl.Locale('en').getWeekInfo, undefined, 'CONTROL');
    for (const [lang, first] of [['en', 2], ['en-GB', 1], ['fr', 1], ['ar-EG', 3], ['ja', 2]]) {
      await fresh(`<div lang="${lang}"><vera-calendar month="2026-12"></vera-calendar></div>`);
      assert.equal(cell('2026-12-01').cellIndex, first, lang);
    }
  } finally {
    for (const [name, held] of saved) Object.defineProperty(proto, name, held);
  }
});

test('a language with its own calendar still shows Gregorian dates', async () => {
  await fresh('<div lang="th"><vera-calendar value="2026-12-02" previous-label="x" next-label="y"></vera-calendar></div>');
  assert.match($('[data-vera-part="heading"]').textContent, /2026/);
  assert.match(new Intl.DateTimeFormat('th', { year: 'numeric' }).format(new Date('2026-06-01')), /2569/, 'CONTROL: the language\'s own year is another');
});

test('min and max in mid-month: days past them are shown, focusable and refused; months past them are not reached', async () => {
  const host = await fresh('<vera-calendar value="2026-12-10" min="2026-12-07" max="2027-01-20"></vera-calendar>');
  const refused = () => $$('td[aria-disabled]').map((node) => +node.textContent);
  assert.deepEqual(refused(), [1, 2, 3, 4, 5, 6]);
  assert.equal($('[data-vera-part="previous"]').getAttribute('aria-disabled'), 'true');
  assert.equal($('[data-vera-part="previous"]').disabled, false, 'still focusable, so a press on it never loses focus');
  click($('[data-vera-part="previous"]'));
  assert.equal(host.month ?? '2026-12', '2026-12');
  cell('2026-12-10').focus();
  press('ArrowUp');
  assert.equal(document.activeElement.getAttribute('data-date'), '2026-12-03', 'a refused day is reached');
  press('Enter');
  click(cell('2026-12-04'));
  assert.equal(host.value, '2026-12-10');
  cell('2026-12-04').focus();
  press('ArrowUp');
  assert.equal(stop(), '2026-12-01', 'the arrows stop at the month that holds min');
  press('PageUp');
  assert.equal(stop(), '2026-12-01');
  press('PageDown', { shiftKey: true });
  assert.equal(stop(), '2027-01-01', 'a year on is past max: the last month');
  assert.deepEqual(refused(), [21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]);
  assert.equal($('[data-vera-part="next"]').getAttribute('aria-disabled'), 'true');
  click(cell('2027-01-20'));
  assert.equal(host.value, '2027-01-20', 'CONTROL: max itself is allowed');
});

test('unavailable is asked with ISO dates; its days are focusable and refused', async () => {
  const host = await fresh('<vera-calendar value="2026-12-10"></vera-calendar>');
  const asked = [];
  host.unavailable = (date) => (asked.push(date), date === '2026-12-11');
  await settle();
  assert.ok(asked.includes('2026-12-31'));
  assert.deepEqual($$('td[aria-disabled]').map((node) => node.getAttribute('data-date')), ['2026-12-11']);
  cell('2026-12-10').focus();
  press('ArrowRight');
  assert.equal(document.activeElement.getAttribute('data-date'), '2026-12-11');
  press(' ');
  assert.equal(host.value, '2026-12-10');
  press('ArrowRight');
  press(' ');
  assert.equal(host.value, '2026-12-12', 'CONTROL: the next day is taken');
});

test('a note is a day\'s text and the end of its name; a day without one has neither, and a new function is asked', async () => {
  const host = await fresh('<vera-calendar value="2026-12-10"></vera-calendar>');
  const plain = cell('2026-12-03').getAttribute('aria-label');
  assert.equal(plain, 'Thursday, December 3, 2026', 'CONTROL');
  const asked = [];
  const notes = { '2026-12-03': { text: '••', label: '2 posts' }, '2026-12-04': { label: 'Payday' }, '2026-12-05': { text: '<b>x</b>', label: '<i>y</i>' } };
  host.note = (date) => (asked.push(date), notes[date]);
  await settle();
  assert.deepEqual(asked, days().map((node) => node.getAttribute('data-date')), 'each shown day, once');
  assert.deepEqual($$('td[data-note]').map((node) => [node.getAttribute('data-date'), node.getAttribute('data-note'), node.getAttribute('aria-label')]), [
    ['2026-12-03', '••', `${plain}, 2 posts`],
    ['2026-12-04', '', 'Friday, December 4, 2026, Payday'],
    ['2026-12-05', '<b>x</b>', 'Saturday, December 5, 2026, <i>y</i>'],
  ]);
  assert.equal($$('td b, td i').length, 0, 'text, never markup');
  assert.equal(cell('2026-12-03').textContent, '3', 'the number is alone in its cell');
  click(cell('2026-12-03'));
  assert.equal(host.value, '2026-12-03', 'a noted day is chosen as any other');
  host.note = null;
  await settle();
  assert.equal($$('td[data-note]').length, 0);
  assert.equal(cell('2026-12-03').getAttribute('aria-label'), plain);
  host.setAttribute('selection', 'range');
  host.note = (date) => (date === '2026-12-03' ? { label: 'Payday' } : null);
  await settle();
  assert.equal(cell('2026-12-03').getAttribute('aria-label'), `${plain}, Payday`, 'in a range too');
  assert.equal($$('td[data-note]').length, 1);
});

test('a choice asks, then input and change; canceled, nothing changes; the chosen day again says nothing', async () => {
  const host = await fresh('<vera-calendar value="2026-12-10"></vera-calendar>');
  const heard = [];
  let refuse = true;
  for (const type of ['beforecalendarselect', 'input', 'change'])
    document.body.addEventListener(type, (event) => {
      heard.push([type, host.value, event.detail ?? null]);
      if (type === 'beforecalendarselect' && refuse) event.preventDefault();
    });
  click(cell('2026-12-11'));
  assert.deepEqual(heard, [['beforecalendarselect', '2026-12-10', { value: '2026-12-11', previous: '2026-12-10', reason: 'pointer' }]]);
  assert.equal(host.value, '2026-12-10');
  assert.equal(cell('2026-12-11').hasAttribute('aria-selected'), false);
  refuse = false;
  heard.length = 0;
  cell('2026-12-11').focus();
  press('Enter');
  assert.deepEqual(heard.map(([type, value]) => [type, value]), [['beforecalendarselect', '2026-12-10'], ['input', '2026-12-11'], ['change', '2026-12-11']]);
  assert.equal(heard[0][2].reason, 'keyboard');
  assert.equal(host.getAttribute('value'), '2026-12-10', 'the attribute stays what a reset goes back to');
  heard.length = 0;
  press('Enter');
  click(cell('2026-12-11'));
  assert.deepEqual(heard, []);
});

test('a script\'s value and month are followed, with no event; an attribute\'s too', async () => {
  const host = await fresh('<vera-calendar value="2026-12-10"></vera-calendar>');
  const heard = [];
  for (const type of ['beforecalendarselect', 'input', 'change', 'calendarmonth']) host.addEventListener(type, () => heard.push(type));
  host.value = '2027-03-05';
  await settle();
  assert.equal(stop(), '2027-03-05');
  assert.equal(cell('2027-03-05').getAttribute('aria-selected'), 'true');
  host.month = '2027-02';
  await settle();
  assert.equal($('[data-vera-part="heading"]').textContent, 'February 2027');
  assert.equal(host.value, '2027-03-05');
  host.setAttribute('value', '2025-01-31');
  await settle();
  assert.equal(stop(), '2025-01-31');
  host.value = null;
  await settle();
  assert.deepEqual($$('td[aria-selected]'), []);
  assert.deepEqual(heard, []);
  click($('[data-vera-part="next"]'));
  assert.deepEqual(heard, ['calendarmonth'], 'CONTROL: the user\'s own move is said');
  assert.equal(host.month, '2025-02');
});

test('a month turned by a button is live; while a day has focus the heading is quiet', async () => {
  await fresh('<vera-calendar value="2026-12-10"></vera-calendar>');
  const heading = $('[data-vera-part="heading"]');
  const button = $('[data-vera-part="next"]');
  assert.equal(heading.getAttribute('aria-live'), 'polite');
  cell('2026-12-10').focus();
  press('PageDown');
  assert.equal(heading.textContent, 'January 2027');
  assert.equal(heading.getAttribute('aria-live'), 'off');
  button.focus();
  click(button);
  assert.equal(heading.textContent, 'February 2027');
  assert.equal(heading.getAttribute('aria-live'), 'polite');
  assert.equal(document.activeElement === button, true, 'the button keeps focus');
  assert.equal($$('[aria-live]').length, 1, 'one voice');
});

test('a disabled calendar has no tab stop and takes no choice', async () => {
  const host = await fresh('<vera-calendar value="2026-12-10"></vera-calendar>');
  assert.equal(stop(), '2026-12-10', 'CONTROL');
  host.formDisabledCallback(true);
  await settle();
  assert.deepEqual(stop(), []);
  assert.equal($$('td[tabindex]').length, 0);
  assert.equal($('[data-vera-part="next"]').disabled, true);
  click(cell('2026-12-11'));
  assert.equal(host.value, '2026-12-10');
  host.formDisabledCallback(false);
  await settle();
  click(cell('2026-12-11'));
  assert.equal(host.value, '2026-12-11');
  host.formResetCallback();
  await settle();
  assert.equal(host.value, '2026-12-10', 'a reset goes back to the attribute');
});

test('hostile text in a label and in a value stays text', async () => {
  const host = await fresh('<vera-calendar month="2026-12"></vera-calendar>');
  const hostile = '"><img src=x onerror=alert(1)>';
  host.previousLabel = hostile;
  host.value = hostile;
  await settle();
  assert.equal($('[data-vera-part="previous"]').getAttribute('aria-label'), hostile, 'CONTROL: it arrived');
  assert.equal($('img'), null);
  assert.equal(days().length, 31);
});

test('properties set before the element is connected are kept', async () => {
  document.body.innerHTML = '';
  const host = document.createElement('vera-calendar');
  host.value = '2026-02-14';
  host.unavailable = (date) => date === '2026-02-15';
  document.body.append(host);
  await settle();
  assert.equal(stop(), '2026-02-14');
  assert.equal(cell('2026-02-15').getAttribute('aria-disabled'), 'true');
  host.remove();
  await settle();
  document.body.append(host);
  await settle();
  assert.equal($$('table').length, 1, 'taken out and put back, it renders once');
  assert.equal(stop(), '2026-02-14');
});

test('development says what cannot be read, and production nothing', async () => {
  const said = async (markup) => (await fresh(markup), codes());
  const expected = (...list) => (isProduction ? [] : list);
  assert.deepEqual(await said('<vera-calendar value="2026-12-02" min="2026-01-01"></vera-calendar>'), [], 'CONTROL: nothing is wrong');
  assert.deepEqual(await said('<vera-calendar value="2026-02-30"></vera-calendar>'), expected('calendar-bad-date'));
  assert.deepEqual(await said('<vera-calendar value="12/02/2026"></vera-calendar>'), expected('calendar-bad-date'));
  assert.deepEqual(await said('<vera-calendar month="2026-13"></vera-calendar>'), expected('calendar-bad-month'));
  assert.deepEqual(await said('<vera-calendar first-day="1"></vera-calendar>'), expected('calendar-bad-first-day'));
  assert.deepEqual(await said('<vera-calendar min="2026-12-02" max="2026-12-01"></vera-calendar>'), expected('calendar-empty-range'));
  assert.deepEqual(await said('<div lang="fr"><vera-calendar></vera-calendar></div>'), expected('calendar-english-labels'));
  if (!isProduction) assert.match(warned[0], /^\[vera\] /);
});

test('a name given as a property is on the element as it connects, follows it, and goes with null and undefined', async () => {
  document.body.innerHTML = '';
  await settle();
  const host = document.createElement('vera-calendar');
  host.name = 'when';
  document.body.append(host);
  assert.equal(host.getAttribute('name'), 'when', 'in the same task');
  host.name = 'until';
  await settle();
  assert.equal(host.getAttribute('name'), 'until');
  host.setAttribute('name', 'from');
  await settle();
  assert.deepEqual([host.name, host.getAttribute('name')], ['from', 'from'], 'an attribute written later is the name');
  for (const none of [null, undefined]) {
    host.name = 'when';
    await settle();
    assert.equal(host.getAttribute('name'), 'when', 'CONTROL');
    host.name = none;
    await settle();
    assert.equal(host.hasAttribute('name'), false, String(none));
  }
  for (const none of [null, undefined]) {
    const other = document.createElement('vera-calendar');
    other.name = none;
    document.body.append(other);
    await settle();
    assert.equal(other.hasAttribute('name'), false, `${none} at first`);
  }
});

test('a name in the markup stays, through a move and a return too', async () => {
  const host = await fresh('<vera-calendar name="when"></vera-calendar>');
  assert.deepEqual([host.name, host.getAttribute('name')], ['when', 'when']);
  host.remove();
  await settle();
  document.body.append(host);
  await settle();
  assert.deepEqual([host.name, host.getAttribute('name')], ['when', 'when']);
});

const told = () => $$('td[aria-selected="true"]').map((node) => node.getAttribute('data-date').slice(8)).join(' ');
const ranged = () => $$('td[data-range]').map((node) => `${node.getAttribute('data-date').slice(8)} ${node.getAttribute('data-range')}`);
const events = (el) => {
  const log = [];
  for (const type of ['beforecalendarselect', 'input', 'change']) el.addEventListener(type, () => log.push(type === 'change' ? `change ${el.value}` : type));
  return log;
};

test('a range: two presses in either order, told once at the second; Escape gives the first up (CONTROL: one date takes one press)', async () => {
  let el = await fresh('<vera-calendar month="2026-12"></vera-calendar>');
  let log = events(el);
  click(cell('2026-12-09'));
  assert.deepEqual(log, ['beforecalendarselect', 'input', 'change 2026-12-09'], 'CONTROL');
  assert.deepEqual(ranged(), [], 'CONTROL: no range is marked');
  assert.equal($('table').hasAttribute('aria-multiselectable'), false);
  el = await fresh('<vera-calendar month="2026-12" selection="range"></vera-calendar>');
  log = events(el);
  assert.equal($('table').getAttribute('aria-multiselectable'), 'true');
  click(cell('2026-12-09'));
  assert.deepEqual([log, el.value, told()], [[], null, '09'], 'the first press');
  cell('2026-12-11').dispatchEvent(new win.Event('pointerover', { bubbles: true }));
  flush();
  assert.deepEqual(ranged(), ['09 preview start', '10 preview middle', '11 preview end']);
  click(cell('2026-12-07'));
  assert.deepEqual([log, told()], [['beforecalendarselect', 'input', 'change 2026-12-07/2026-12-09'], '07 08 09']);
  assert.deepEqual(ranged(), ['07 start', '08 middle', '09 end']);
  click(cell('2026-12-20'));
  assert.equal(el.value, '2026-12-07/2026-12-09', 'a new first press keeps the value');
  cell('2026-12-20').focus();
  assert.equal(press('Escape').defaultPrevented, true);
  assert.equal(told(), '07 08 09');
  assert.equal(press('Escape').defaultPrevented, false, 'with none waiting, Escape is the page\'s');
  press('Enter');
  press('Enter');
  assert.equal(el.value, '2026-12-20/2026-12-20', 'one day, by the keyboard');
  assert.deepEqual(ranged(), ['20 start end']);
});

test('a range never covers a day that cannot be chosen: a press past one starts again (CONTROL: short of it is a range)', async () => {
  const el = await fresh('<vera-calendar month="2026-12" selection="range" max="2026-12-24"></vera-calendar>');
  el.unavailable = (date) => date === '2026-12-15';
  await settle();
  click(cell('2026-12-13'));
  click(cell('2026-12-17'));
  assert.deepEqual([el.value, told()], [null, '17'], 'the start moved');
  click(cell('2026-12-28'));
  assert.deepEqual([el.value, told()], [null, '17'], 'past max nothing is chosen');
  click(cell('2026-12-19'));
  assert.equal(el.value, '2026-12-17/2026-12-19', 'CONTROL');
});

test('a changed selection gives up a range that waits for its other end (CONTROL: it waited)', async () => {
  const el = await fresh('<vera-calendar month="2026-12" selection="range"></vera-calendar>');
  click(cell('2026-12-09'));
  assert.deepEqual(ranged(), ['09 preview start end'], 'CONTROL');
  el.selection = null;
  flush();
  el.selection = 'range';
  flush();
  assert.deepEqual([ranged(), told()], [[], '']);
  click(cell('2026-12-11'));
  assert.equal(el.value, null, 'and the next press is a first one');
});

test('a range a page refuses stays open for another end; a script\'s write and a bad value', async () => {
  const el = await fresh('<vera-calendar selection="range" value="2026-12-07/2026-12-09"></vera-calendar>');
  assert.equal(told(), '07 08 09');
  el.addEventListener('beforecalendarselect', (event) => event.preventDefault(), { once: true });
  click(cell('2026-12-20'));
  click(cell('2026-12-28'));
  assert.equal(el.value, '2026-12-07/2026-12-09', 'refused');
  click(cell('2026-12-22'));
  assert.equal(el.value, '2026-12-20/2026-12-22');
  click(cell('2026-12-02'));
  el.value = '2027-01-30/2027-02-02';
  await settle();
  assert.equal($('[data-vera-part="heading"]').textContent, 'January 2027', 'the first day\'s month');
  assert.equal(told(), '30 31', 'and the waiting day is gone');
  for (const bad of ['2026-12-09/2026-12-07', '2026-12-07', '2026-12-07/x']) {
    const next = await fresh(`<vera-calendar selection="range" month="2026-12" value="${bad}"></vera-calendar>`);
    assert.equal(told(), '', bad);
    assert.equal(next.value, bad);
    if (!isProduction) assert.deepEqual(codes(), ['calendar-bad-date'], bad);
  }
});

const captions = () => $$('caption').map((node) => node.textContent);

test('several months: one tab stop, the buttons move them by one, the keys cross them (CONTROL: one month has no caption)', async () => {
  let el = await fresh('<vera-calendar value="2026-12-30"></vera-calendar>');
  assert.deepEqual([$$('table').length, captions(), $$('[data-vera-part="months"]').length], [1, [], 0], 'CONTROL');
  el = await fresh('<vera-calendar value="2026-12-30" months="2"></vera-calendar>');
  const turned = [];
  el.addEventListener('calendarmonth', (event) => turned.push(event.detail.month));
  assert.deepEqual(captions(), ['December 2026', 'January 2027']);
  assert.match($('[data-vera-part="heading"]').textContent, /^December 2026\s–\sJanuary 2027$/);
  assert.equal(days().length, 62);
  assert.equal(new Set(days().map((node) => node.getAttribute('data-date'))).size, 62, 'no day twice');
  assert.equal(stop(), '2026-12-30');
  cell('2026-12-30').focus();
  press('ArrowRight');
  press('ArrowRight');
  assert.deepEqual([stop(), document.activeElement.getAttribute('data-date'), captions(), turned], ['2027-01-01', '2027-01-01', ['December 2026', 'January 2027'], []], 'into the second month: nothing turns');
  press('PageDown');
  assert.deepEqual([stop(), captions(), turned, el.month], ['2027-02-01', ['January 2027', 'February 2027'], ['2027-01'], '2027-01'], 'past it: they follow by one');
  assert.equal(document.activeElement.getAttribute('data-date'), '2027-02-01');
  click($('[data-vera-part="previous"]'));
  assert.deepEqual([stop(), captions(), turned], ['2027-01-01', ['December 2026', 'January 2027'], ['2027-01', '2026-12']], 'the button moves them, and the stop stays in sight');
  click($('[data-vera-part="next"]'));
  assert.equal(stop(), '2027-01-01', 'still shown, so it stays');
});

test('several months stop at min and max, follow a script, and a bad number is one month', async () => {
  let el = await fresh('<vera-calendar value="2027-02-10" min="2026-12-07" max="2027-02-20" months="2"></vera-calendar>');
  assert.deepEqual(captions(), ['January 2027', 'February 2027'], 'none past max while there are enough before it');
  assert.equal($('[data-vera-part="next"]').getAttribute('aria-disabled'), 'true');
  click($('[data-vera-part="next"]'));
  assert.deepEqual(captions(), ['January 2027', 'February 2027']);
  click($('[data-vera-part="previous"]'));
  click($('[data-vera-part="previous"]'));
  assert.deepEqual(captions(), ['December 2026', 'January 2027']);
  assert.equal($('[data-vera-part="previous"]').getAttribute('aria-disabled'), 'true');
  el.value = '2027-01-05';
  await settle();
  assert.deepEqual([captions(), stop()], [['December 2026', 'January 2027'], '2027-01-05'], 'a value in sight turns nothing');
  el.month = '2026-11';
  await settle();
  assert.deepEqual([captions(), stop()], [['November 2026', 'December 2026'], '2026-12-05']);
  el.setAttribute('months', '1');
  await settle();
  assert.deepEqual([$('[data-vera-part="heading"]').textContent, stop(), captions()], ['November 2026', '2026-11-05', []], 'fewer: the first of them stays');
  el = await fresh('<vera-calendar month="2026-12" months="3" value="2027-02-01"></vera-calendar>');
  assert.deepEqual([captions().length, stop()], [3, '2027-02-01'], 'the chosen day has the stop wherever it is shown');
  await fresh('<vera-calendar month="9999-12" months="2"></vera-calendar>');
  assert.deepEqual([captions(), stop()], [['November 9999', 'December 9999'], '9999-12-01'], 'none after the last there is');
  for (const bad of ['0', '13', '2.5', 'two']) {
    await fresh(`<vera-calendar month="2026-12" months="${bad}"></vera-calendar>`);
    assert.equal($$('table').length, 1, bad);
    if (!isProduction) assert.deepEqual(codes(), ['calendar-bad-months'], bad);
  }
});

test('a range covers the end of one month and the start of the next', async () => {
  const el = await fresh('<vera-calendar month="2026-12" months="2" selection="range"></vera-calendar>');
  click(cell('2026-12-30'));
  click(cell('2027-01-02'));
  assert.equal(el.value, '2026-12-30/2027-01-02');
  assert.deepEqual(ranged(), ['30 start', '31 middle', '01 middle', '02 end']);
});

const menu = (which) => $(`[data-vera-part="${which}-menu"]`);
/** As a user's choice in a native select: the value, then its two events. */
const choose = async (which, text) => {
  const select = menu(which);
  select.value = [...select.options].find((option) => option.textContent === text).value;
  for (const type of ['input', 'change']) select.dispatchEvent(new win.Event(type, { bubbles: true, composed: type === 'input' }));
  await settle();
};
const shownIn = (which) => menu(which).selectedOptions[0].textContent;

test('month and year menus: a choice shows that month, and the page hears calendarmonth, no change (CONTROL: a day is a change)', async () => {
  const el = await fresh('<vera-calendar value="2026-12-31" month-menus></vera-calendar>');
  const log = events(el);
  el.addEventListener('calendarmonth', (event) => log.push(event.detail.month));
  assert.deepEqual([shownIn('month'), shownIn('year'), menu('month').options.length], ['December', '2026', 12]);
  assert.deepEqual([menu('month').getAttribute('aria-label'), menu('year').getAttribute('aria-label')], ['month', 'year']);
  assert.deepEqual([menu('year').options[0].textContent, [...menu('year').options].at(-1).textContent], ['1926', '2036'], 'no min and no max');
  await choose('month', 'February');
  assert.deepEqual([log, stop(), shownIn('month'), shownIn('year')], [['2026-02'], '2026-02-28', 'February', '2026']);
  await choose('year', '1990');
  assert.deepEqual([log, stop(), shownIn('month'), shownIn('year')], [['2026-02', '1990-02'], '1990-02-28', 'February', '1990']);
  assert.equal([...menu('year').options].at(-1).textContent, '2036', 'and the way back is still listed');
  click($('[data-vera-part="previous"]'));
  assert.deepEqual([shownIn('month'), shownIn('year')], ['January', '1990'], 'the menus follow the buttons');
  assert.equal(el.value, '2026-12-31');
  click(cell('1990-01-05'));
  assert.equal(log.at(-1), 'change 1990-01-05', 'CONTROL');
});

test('the menus keep to min and max, follow the language\'s order, and quiet the title while they have focus', async () => {
  await fresh('<vera-calendar month="2026-12" min="2026-05-10" max="2027-02-03" month-menus></vera-calendar>');
  const off = () => [...menu('month').options].filter((option) => option.disabled).length;
  assert.deepEqual([[...menu('year').options].map((option) => option.textContent), off()], [['2026', '2027'], 4]);
  await choose('year', '2027');
  assert.deepEqual([shownIn('month'), shownIn('year'), off()], ['February', '2027', 10], 'December 2027 is past max: the last month there is');
  await choose('year', '2026');
  assert.deepEqual([shownIn('month'), shownIn('year')], ['May', '2026']);
  const live = () => $('[data-vera-part="heading"]').getAttribute('aria-live');
  assert.equal(live(), 'polite', 'CONTROL');
  menu('month').focus();
  assert.equal(live(), 'off');
  $('[data-vera-part="next"]').focus();
  assert.equal(live(), 'polite');
  const order = () => $$('[data-vera-part="menus"] select').map((node) => node.getAttribute('data-vera-part'));
  assert.deepEqual(order(), ['month-menu', 'year-menu']);
  await fresh('<div lang="ja"><vera-calendar month="2026-12" month-menus></vera-calendar></div>');
  assert.deepEqual([order(), shownIn('month'), shownIn('year')], [['year-menu', 'month-menu'], '12月', '2026年']);
  const el = await fresh('<vera-calendar month="2026-12" month-menus months="2"></vera-calendar>');
  assert.deepEqual([captions(), shownIn('month')], [['December 2026', 'January 2027'], 'December'], 'they name the first of several');
  el.isDisabled = true;
  await settle();
  assert.deepEqual([menu('month').disabled, menu('year').disabled], [true, true]);
});

/** Each row's number, and the first and last date beside it. */
const weeks = () =>
  $$('tbody tr:not([aria-hidden])').map((row) => {
    const dates = [...row.querySelectorAll('td[data-date]')].map((node) => node.getAttribute('data-date').slice(5));
    return `${row.querySelector('th')?.textContent} ${dates[0]} ${dates.at(-1)}`;
  });

test('week numbers are ISO 8601\'s, over the ends of years (CONTROL: without the attribute there is no such cell)', async () => {
  await fresh('<vera-calendar month="2026-12" first-day="mon"></vera-calendar>');
  assert.equal($$('tbody th, thead td').length, 0, 'CONTROL');
  await fresh('<vera-calendar month="2026-12" first-day="mon" week-numbers></vera-calendar>');
  assert.deepEqual(weeks(), ['49 12-01 12-06', '50 12-07 12-13', '51 12-14 12-20', '52 12-21 12-27', '53 12-28 12-31']);
  assert.equal($$('tbody tr').length, 6, 'and the height stays');
  assert.equal($('thead tr').children.length, 8);
  /** 2021-01-03 is in 2020's week 53; 2024-12-30 is in 2025's week 1; 2023-01-01 is in 2022's week 52. */
  for (const [month, first, last] of [['2021-01', '53 01-01 01-03', '4 01-25 01-31'], ['2024-12', '48 12-01 12-01', '1 12-30 12-31'], ['2023-01', '52 01-01 01-01', '5 01-30 01-31']]) {
    await fresh(`<vera-calendar month="${month}" first-day="mon" week-numbers></vera-calendar>`);
    assert.deepEqual([weeks()[0], weeks().at(-1)], [first, last], month);
  }
  await fresh('<vera-calendar month="2026-12" first-day="sun" week-numbers></vera-calendar>');
  assert.deepEqual(weeks(), ['49 12-01 12-05', '50 12-06 12-12', '51 12-13 12-19', '52 12-20 12-26', '53 12-27 12-31'], 'from Sunday: the number of the row\'s Thursday');
  await fresh('<vera-calendar month="0001-01" first-day="mon" week-numbers></vera-calendar>');
  assert.equal(weeks()[0], '1 01-01 01-07', 'the first week there is');
});

test('a week\'s number is its row\'s header, said in the page\'s language, and no stop for the keys', async () => {
  const named = () => $('tbody th[scope="row"]').getAttribute('aria-label');
  await fresh('<vera-calendar value="2026-12-02" first-day="mon" week-numbers></vera-calendar>');
  assert.equal(named(), 'week 49');
  cell('2026-12-02').focus();
  press('Home');
  assert.equal(stop(), '2026-11-30');
  press('End');
  assert.equal(stop(), '2026-12-06');
  assert.equal($$('th[tabindex]').length, 0);
  await fresh('<div lang="de"><vera-calendar value="2026-12-02" week-numbers></vera-calendar></div>');
  assert.equal(named(), 'Woche 49');
  await fresh('<div lang="ar-EG"><vera-calendar value="2026-12-02" week-numbers></vera-calendar></div>');
  assert.equal(named(), 'الأسبوع ٤٩', 'and its digits');
});

test('several dates: each press adds or takes out, in order (CONTROL: with no selection the last press wins)', async () => {
  let el = await fresh('<vera-calendar selection="multiple" value="2026-12-10"></vera-calendar>');
  const log = events(el);
  click(cell('2026-12-14'));
  click(cell('2026-12-03'));
  assert.deepEqual([el.value, told()], ['2026-12-03 2026-12-10 2026-12-14', '03 10 14']);
  click(cell('2026-12-10'));
  assert.equal(el.value, '2026-12-03 2026-12-14');
  click(cell('2026-12-03'));
  click(cell('2026-12-14'));
  assert.deepEqual([el.value, told(), log.length], ['', '', 15]);
  el = await fresh('<vera-calendar value="2026-12-10"></vera-calendar>');
  click(cell('2026-12-14'));
  assert.equal(el.value, '2026-12-14', 'CONTROL');
  if (isProduction) return;
  await fresh('<vera-calendar selection="many"></vera-calendar>');
  assert.deepEqual(codes(), ['calendar-bad-selection']);
});

test('several months never begin before min\'s, though they reach past max (CONTROL: with room before it, none past max)', async () => {
  await fresh('<vera-calendar months="3" today="2026-12-10" min="2026-12-07" max="2027-01-31"></vera-calendar>');
  assert.deepEqual([captions(), stop()], [['December 2026', 'January 2027', 'February 2027'], '2026-12-10']);
  assert.equal($('[data-vera-part="previous"]').getAttribute('aria-disabled'), 'true');
  await fresh('<vera-calendar months="3" today="2026-12-10" min="2026-05-07" max="2027-01-31"></vera-calendar>');
  assert.deepEqual(captions(), ['November 2026', 'December 2026', 'January 2027'], 'CONTROL');
});

test('the year menu lists no year the first month cannot be in, and says the month shown after a choice min moved', async () => {
  const years = () => [...menu('year').options].map((option) => option.textContent);
  await fresh('<vera-calendar months="2" month-menus month="2026-12" min="2025-03-01" max="2027-01-31"></vera-calendar>');
  assert.deepEqual([years(), captions()], [['2025', '2026'], ['December 2026', 'January 2027']]);
  await fresh('<vera-calendar months="2" month-menus month="2026-12" min="2025-03-01" max="2027-02-28"></vera-calendar>');
  assert.deepEqual(years(), ['2025', '2026', '2027'], 'CONTROL: January 2027 can come first');
  /** The month given is before min, so its year goes from the front of the list at the first choice. */
  await fresh('<vera-calendar month-menus month="2025-03" min="2026-06-01" max="2028-12-31"></vera-calendar>');
  assert.deepEqual([years(), shownIn('year')], [['2025', '2026', '2027', '2028'], '2025']);
  await choose('year', '2026');
  assert.deepEqual([years(), $('[data-vera-part="heading"]').textContent, shownIn('month'), shownIn('year')], [['2026', '2027', '2028'], 'June 2026', 'June', '2026']);
});

test('a reset and a restore give up a range that waits for its other end, though the value stays (CONTROL: with neither the second press makes it)', async () => {
  for (const [value, call] of [
    ['', (el) => el.formResetCallback()],
    [' value="2026-12-02/2026-12-03"', (el) => el.formResetCallback()],
    [' value="2026-12-02/2026-12-03"', (el) => el.formStateRestoreCallback('2026-12-02/2026-12-03', 'restore')],
  ]) {
    const el = await fresh(`<vera-calendar month="2026-12" selection="range"${value}></vera-calendar>`);
    const before = el.value;
    click(cell('2026-12-10'));
    assert.deepEqual(ranged(), ['10 preview start end'], 'CONTROL: it waits');
    call(el);
    flush();
    assert.equal($$('[data-range~="preview"]').length, 0, `given up${value}`);
    click(cell('2026-12-20'));
    assert.deepEqual([el.value, told()], [before, '20'], 'and the next press is a first one');
  }
  const el = await fresh('<vera-calendar month="2026-12" selection="range"></vera-calendar>');
  click(cell('2026-12-10'));
  click(cell('2026-12-20'));
  assert.equal(el.value, '2026-12-10/2026-12-20', 'CONTROL');
});

/** A calendar whose form writes are kept, since jsdom has no form values: each call's arguments. */
const written = async (attributes) => {
  document.body.innerHTML = '';
  await settle();
  const el = document.createElement('vera-calendar');
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  const calls = [];
  el._$calendarForm$ = { setFormValue: (...args) => calls.push(args) };
  document.body.append(el);
  await settle();
  return { el, calls };
};

test('an emptied calendar keeps an empty state, so a restore empties it again; one never touched keeps none', async () => {
  for (const [selection, value] of [[null, '2026-12-10'], ['range', '2026-12-10/2026-12-12'], ['multiple', '2026-12-10']]) {
    const attributes = selection === null ? { value } : { value, selection };
    const { el, calls } = await written(attributes);
    assert.deepEqual(calls.at(-1), [value], `CONTROL: ${selection} is written`);
    if (selection === 'multiple') click(cell('2026-12-10'));
    else el.value = null;
    await settle();
    assert.deepEqual(calls.at(-1), [null, ''], `${selection}`);
    const again = await written(attributes);
    again.el.formStateRestoreCallback('', 'restore');
    await settle();
    assert.deepEqual([told(), again.calls.at(-1)], ['', [null, '']], `${selection}: restored empty`);
  }
  for (const attributes of [{}, { value: '' }, { value: 'nonsense' }]) assert.deepEqual((await written(attributes)).calls, [[null]], JSON.stringify(attributes));
});

test('calendarday: each press on a day that can be chosen, after `change` where there is one, the chosen day again too', async () => {
  const el = await fresh('<vera-calendar value="2026-12-10" max="2026-12-20"></vera-calendar>');
  const log = [];
  for (const type of ['input', 'change', 'calendarday'])
    el.addEventListener(type, (event) => log.push(type === 'calendarday' ? [type, event.detail, el.value, event.bubbles] : type));
  click(cell('2026-12-11'));
  assert.deepEqual(log.splice(0), ['input', 'change', ['calendarday', { date: '2026-12-11', reason: 'pointer' }, '2026-12-11', true]]);
  click(cell('2026-12-11'));
  assert.deepEqual(log.splice(0), [['calendarday', { date: '2026-12-11', reason: 'pointer' }, '2026-12-11', true]], 'the chosen one again: no change');
  cell('2026-12-11').focus();
  press('Enter');
  assert.deepEqual(log.splice(0), [['calendarday', { date: '2026-12-11', reason: 'keyboard' }, '2026-12-11', true]]);
  press('ArrowRight');
  click(cell('2026-12-21'));
  click($('[data-vera-part="heading"]'));
  assert.deepEqual(log.splice(0), [], 'not a move, a refused day or a press beside the days');
  const refuse = (event) => event.preventDefault();
  el.addEventListener('beforecalendarselect', refuse);
  click(cell('2026-12-14'));
  assert.deepEqual([log.splice(0), el.value], [[], '2026-12-11'], 'not a prevented one');
  el.removeEventListener('beforecalendarselect', refuse);
  el.isDisabled = true;
  flush();
  click(cell('2026-12-14'));
  assert.deepEqual(log.splice(0), [], 'not one of a disabled calendar');
  el.isDisabled = false;
  flush();
  click($('[data-vera-part="previous"]'));
  assert.equal(el.month, '2026-11', 'CONTROL: the button turned the month');
  assert.deepEqual(log.splice(0), [], 'and is no day');
});

test('calendarday in a range is each of its two presses, and in several dates each one added or taken out', async () => {
  for (const [selection, pressed, expected] of [
    ['range', ['09', '07', '07', '07'], [['09', null], ['07', '2026-12-07/2026-12-09'], ['07', '2026-12-07/2026-12-09'], ['07', '2026-12-07/2026-12-07']]],
    ['multiple', ['09', '07', '09'], [['09', '2026-12-09'], ['07', '2026-12-07 2026-12-09'], ['09', '2026-12-07']]],
  ]) {
    const el = await fresh(`<vera-calendar selection="${selection}" month="2026-12"></vera-calendar>`);
    const log = [];
    el.addEventListener('calendarday', ({ detail }) => log.push([detail.date.slice(-2), el.value]));
    for (const day of pressed) click(cell(`2026-12-${day}`));
    assert.deepEqual(log, expected, selection);
  }
});

test('weekday-format="narrow" writes the narrow names of the language and follows a change; an unknown one is short, and development says so', async () => {
  const el = await fresh('<vera-calendar month="2026-12"></vera-calendar>');
  const names = () => $$('[data-vera-part="weekday"]').map((node) => node.textContent).join(' ');
  const engine = (weekday) => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat('en-US', { weekday, timeZone: 'UTC' }).format((3 + i) * 864e5)).join(' ');
  assert.notEqual(engine('short'), engine('narrow'), 'CONTROL');
  assert.equal(names(), engine('short'), 'CONTROL: short without it');
  for (const [format, drawn] of [['narrow', 'narrow'], ['short', 'short'], ['narrow', 'narrow'], ['tiny', 'short'], ['narrow', 'narrow'], [null, 'short']]) {
    if (format === null) el.removeAttribute('weekday-format');
    else el.setAttribute('weekday-format', format);
    await settle();
    assert.equal(names(), engine(drawn), String(format));
  }
  assert.equal(cell('2026-12-10').getAttribute('aria-label'), 'Thursday, December 10, 2026', 'a day says its whole name');
  for (const [format, drawn, said] of [['narrow', 'narrow', []], ['short', 'short', []], ['tiny', 'short', ['calendar-bad-weekday-format']]]) {
    await fresh(`<vera-calendar month="2026-12" weekday-format="${format}"></vera-calendar>`);
    assert.equal(names(), engine(drawn), `drawn with ${format}`);
    assert.deepEqual(codes(), isProduction ? [] : said, `drawn with ${format}`);
  }
});

/** In `en-US`, whose week begins on Sunday: February 2026 needs four rows, April five, May six. */
const rows = () => $$('table').map((table) => table.querySelectorAll('tbody tr').length);

test('weeks="fit" draws the rows a month needs, four to six, each of several months its own; without it, or with an unknown one, six', async () => {
  for (const [month, needed] of [['2026-02', 4], ['2026-04', 5], ['2026-05', 6]]) {
    const el = await fresh(`<vera-calendar month="${month}"></vera-calendar>`);
    assert.deepEqual(rows(), [6], `CONTROL: ${month}`);
    const shown = days().map((node) => node.getAttribute('data-date'));
    el.setAttribute('weeks', 'fit');
    await settle();
    assert.deepEqual(rows(), [needed], month);
    assert.deepEqual(days().map((node) => node.getAttribute('data-date')), shown, 'every day of the month is there');
    assert.equal($$('tr[aria-hidden="true"]').length, 0, 'and no empty row');
    el.removeAttribute('weeks');
    await settle();
    assert.deepEqual(rows(), [6], `${month}, taken away`);
  }
  await fresh('<vera-calendar month="2026-04" months="2" weeks="fit"></vera-calendar>');
  assert.deepEqual(rows(), [5, 6]);
  click($('[data-vera-part="next"]'));
  assert.deepEqual(rows(), [6, 5], 'May and June');
  await fresh('<vera-calendar month="2026-02" weeks="fit" week-numbers first-day="mon"></vera-calendar>');
  assert.deepEqual([rows(), $$('[data-vera-part="week"]').length], [[5], 5], 'from Monday the same month needs five');
  await fresh('<vera-calendar month="2026-02" weeks="4"></vera-calendar>');
  assert.deepEqual([rows(), codes()], [[6], isProduction ? [] : ['calendar-bad-weeks']]);
});

test('weeks="fit": focus in a row the next month does not have follows the date, by key and by a script; from outside the grid it is not taken', async () => {
  assert.equal(await from('2026-05-31', 'PageUp', {}, ' weeks="fit"'), '2026-04-30');
  assert.deepEqual(rows(), [5], 'CONTROL: the row it stood in is gone');
  assert.equal(await from('2026-05-31', 'PageDown', {}, ' weeks="fit"'), '2026-06-30');
  let el = await fresh('<vera-calendar value="2026-05-31" weeks="fit"></vera-calendar>');
  cell('2026-05-31').focus();
  el.value = '2026-02-10';
  await settle();
  assert.deepEqual([rows(), document.activeElement.getAttribute('data-date')], [[4], '2026-02-10'], 'a script turned the month');
  el = await fresh('<vera-calendar weeks="fit"></vera-calendar><button id="out">Out</button>');
  for (const outside of [$('#out'), document.body]) {
    el.value = '2026-05-31';
    await settle();
    cell('2026-05-31').focus();
    if (outside === document.body) document.activeElement.blur();
    else outside.focus();
    el.value = '2026-02-10';
    await settle();
    assert.equal(document.activeElement, outside, 'not taken');
  }
});

test('previousIcon and nextIcon stand in the two buttons, one month or two, and the buttons keep their names; null puts the characters back', async () => {
  const icon = (id) => {
    const holder = document.createElement('div');
    holder.innerHTML = `<svg id="${id}" viewBox="0 0 8 8"><title>Read twice</title><path d="M5 1 2 4l3 3"/></svg>`;
    return holder.firstElementChild;
  };
  const buttons = () => ['previous', 'next'].map((name) => $(`[data-vera-part="${name}"]`));
  for (const months of ['', ' months="2"', ' month-menus']) {
    const el = await fresh(`<vera-calendar month="2026-12"${months}></vera-calendar>`);
    assert.deepEqual(buttons().map((button) => button.innerHTML.replace(/<!--.*?-->/g, '')), ['‹', '›'], 'CONTROL: ours, with nothing around them');
    const [back, on] = [icon('back'), icon('on')];
    [el.previousIcon, el.nextIcon] = [back, on];
    await settle();
    for (const [button, given, name] of [[buttons()[0], back, 'Previous month'], [buttons()[1], on, 'Next month']]) {
      assert.equal(button.querySelector('svg'), given, months);
      assert.equal(button.textContent.trim(), 'Read twice', 'no character beside it');
      assert.equal(button.getAttribute('aria-label'), name);
      assert.equal(given.closest('[aria-hidden="true"]').getAttribute('data-vera-part'), 'icon', 'its own text is not read');
    }
    click(on);
    assert.equal(el.month, '2027-01', 'a press on the icon is one on the button');
    assert.equal(buttons()[1].querySelector('svg'), on, 'kept as the month turns');
    [el.previousIcon, el.nextIcon] = [null, undefined];
    await settle();
    assert.deepEqual(buttons().map((button) => button.textContent), ['‹', '›']);
  }
});
