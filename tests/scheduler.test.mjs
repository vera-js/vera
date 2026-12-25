/**
 * **`<vera-scheduler>` over the page's days**, through its built bundle in jsdom, both builds: the days it fills in and takes away, the month's one tab stop and
 * its keys, moves by the keys and by `moveTo`, what is asked and what is said, a page that renders anew, and what is given back. A real drag, a press and the
 * layout are tests/browser/scheduler.test.js's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const warned = [];
console.warn = (...args) => warned.push(String(args[0]));
console.error = (...args) => warned.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
/** jsdom has no `:dir()`. */
const { matches } = win.Element.prototype;
win.Element.prototype.matches = function (selector) {
  return selector === ':dir(rtl)' ? this.closest('[dir]')?.getAttribute('dir') === 'rtl' : matches.call(this, selector);
};

const { flush } = await load('core');
await load('vera-components/scheduler');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = async () => {
  flush();
  await wait(5);
  flush();
};
const event = (name, more = '') => `<li ${more}><a href="#${name}">${name}</a></li>`;
const day = (date, events = '', more = '') => `<li data-day="${date}" ${more}><h3>${date}</h3><ul>${events}</ul></li>`;
const THIRD = day('2026-12-03', event('a', 'data-start="09:00"') + event('b'));
const DAYS = THIRD + day('2026-12-08', event('c'));

let host;
let heard;
const mount = async (days, own = 'date="2026-12-03" today="2026-12-03" movable selectable', before = '') => {
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  heard = [];
  document.body.innerHTML = `<vera-scheduler ${own}>${before}<ol>${days}</ol></vera-scheduler><button id="out">Out</button>`;
  host = document.querySelector('vera-scheduler');
  for (const type of ['schedulermove', 'schedulerpick', 'schedulerresize', 'schedulerselect', 'schedulerrange', 'schedulerdrop']) host.addEventListener(type, ({ detail }) => heard.push([type, detail]));
  await settle();
};
const list = () => host.querySelector('ol');
const item = (date) => host.querySelector(`li[data-day="${date}"]`);
const link = (name) => host.querySelector(`a[href="#${name}"]`);
const shown = () => [...list().children].filter((each) => !each.hasAttribute('data-vera-out')).map((each) => each.dataset.day);
const press = (key, init = {}) => !document.activeElement.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
const stops = () => [...list().children].filter((each) => each.getAttribute('tabindex') === '0').map((each) => each.dataset.day);
const at = () => document.activeElement.dataset.day ?? document.activeElement.getAttribute('href') ?? document.activeElement.getAttribute('data-vera-part');
const ALL = 'date="2026-12-03" movable multiple selectable';
const click = (node, init = {}) => !node.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }));
const picked = () => [...host.querySelectorAll('li[data-vera-picked] > a')].map((each) => each.textContent);
const told = () => [...document.querySelectorAll('[data-vera-announce]')].map((each) => each.textContent).join('|');

test('a month is whole weeks, in order, with the page days where they were and ours between them', async () => {
  const before = (await mount(DAYS), [item('2026-12-03'), item('2026-12-08')]);
  const days = shown();
  assert.deepEqual([days.length, days[0], days.at(-1)], [35, '2026-11-29', '2027-01-02']);
  assert.deepEqual(days, [...days].sort());
  assert.equal(new Set(days).size, 35);
  assert.deepEqual([...list().children].filter((each) => !each.hasAttribute('data-vera-own')), before, 'two nodes, neither new');
  assert.equal(item('2026-12-04').querySelector('h3').textContent, 'Friday, December 4, 2026');
  assert.deepEqual(warned, []);
});

test('first-day, date and view are shown when they are written; a date in the same month leaves the days be', async () => {
  await mount(DAYS);
  const own = item('2026-12-04');
  host.date = '2026-12-20';
  await settle();
  assert.deepEqual([item('2026-12-04') === own, stops()], [true, ['2026-12-20']]);
  host.firstDay = 'mon';
  await settle();
  assert.equal(shown()[0], '2026-11-30');
  host.date = '2027-02-10';
  await settle();
  assert.deepEqual([shown()[0], shown().at(-1)], ['2027-02-01', '2027-02-28']);
  assert.ok(item('2026-12-03').hasAttribute('data-vera-out'), 'the page day stays in the list, out of sight');
  host.view = 'agenda';
  await settle();
  assert.deepEqual([host.dataset.veraView, host.querySelector('[data-vera-part="weekdays"]')], ['agenda', null]);
  assert.deepEqual(heard, [], 'a script write fires nothing');
});

test('the marks: today, a day of another month, the number, the name with what begins and what goes on', async () => {
  await mount(day('2026-11-28', event('early', 'data-end="2026-11-30"')) + day('2026-12-03', event('a', 'data-end="2026-12-05"') + event('b') + event('h', 'hidden data-end="2026-12-04"')) + day('2026-12-07', event('m', 'data-start="22:00" data-end="2026-12-08T00:00"')));
  assert.equal(item('2026-12-03').getAttribute('aria-current'), 'date');
  assert.deepEqual([item('2026-11-29').hasAttribute('data-vera-beside'), item('2026-12-03').hasAttribute('data-vera-beside')], [true, false]);
  assert.equal(item('2026-12-03').dataset.veraDate, '3');
  const name = (date) => item(date).getAttribute('aria-label');
  assert.equal(name('2026-12-03'), 'Thursday, December 3, 2026, 2 events', 'a hidden one is not counted');
  assert.equal(name('2026-12-05'), 'Saturday, December 5, 2026, 0 events, 1 continues', 'its last day is with it');
  assert.equal(name('2026-12-06'), 'Sunday, December 6, 2026, 0 events');
  assert.equal(name('2026-11-30'), 'Monday, November 30, 2026, 0 events, 1 continues', 'from before the range');
  assert.equal(name('2026-12-08'), 'Tuesday, December 8, 2026, 0 events', 'midnight is the day before');
});

test('one tab stop: every other day and every control of an event is out of the Tab order, also one that comes later', async () => {
  await mount(THIRD);
  assert.deepEqual(stops(), ['2026-12-03']);
  assert.deepEqual([link('a').getAttribute('tabindex'), link('b').getAttribute('tabindex')], ['-1', '-1']);
  item('2026-12-03').querySelector('ul').insertAdjacentHTML('beforeend', event('later'));
  await settle();
  assert.equal(link('later').getAttribute('tabindex'), '-1');
  assert.match(item('2026-12-03').getAttribute('aria-label'), /3 events$/);
});

test('the arrows, Home, End and Page Up and Down; past the end the next month, told once', async () => {
  await mount(DAYS, 'date="2026-12-03" first-day="mon" lang="en"', '<strong data-vera-part="heading"></strong>');
  item('2026-12-03').focus();
  const walked = [];
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End', 'PageDown']) walked.push(press(key) && at());
  assert.deepEqual(walked, ['2026-12-04', '2026-12-11', '2026-12-10', '2026-12-03', '2026-11-30', '2026-12-06', '2027-01-06']);
  assert.deepEqual(heard, [['schedulerrange', { date: '2027-01-06', from: '2026-12-28', to: '2027-01-31', reason: 'keyboard' }]]);
  assert.equal(host.querySelector('[data-vera-part="heading"]').textContent, 'January 2027');
  assert.equal(host.date, '2027-01-06');
  await settle();
  assert.equal(at(), '2027-01-06', 'the element own write of the date moves nothing');
});

test('a day of the month beside that is on show is walked to and turns nothing; past it the month turns', async () => {
  await mount(DAYS, 'date="2026-12-01" first-day="mon"');
  item('2026-12-01').focus();
  press('ArrowLeft');
  assert.deepEqual([at(), shown()[0], heard.length, host.date], ['2026-11-30', '2026-11-30', 0, '2026-12-01']);
  press('ArrowLeft');
  assert.deepEqual([at(), shown()[0], heard.length, host.date], ['2026-11-29', '2026-10-26', 1, '2026-11-29']);
});

test('the focus on a day of the month beside takes the tab stop and turns nothing: a press there would lose its click (CONTROL: an arrow turns it)', async () => {
  await mount(day('2026-12-03', event('a')) + day('2027-01-01', event('z')));
  link('z').focus();
  await settle();
  assert.deepEqual([shown()[0], host.date, stops(), heard.length, at()], ['2026-11-29', '2026-12-03', ['2027-01-01'], 0, '#z']);
  press('Escape');
  press('ArrowRight');
  press('ArrowRight');
  assert.deepEqual([at(), shown()[0], host.date], ['2027-01-03', '2026-12-27', '2027-01-03']);
});

test('a step within the month reads no day again: unavailable is not asked (CONTROL: a step into the next one asks)', async () => {
  await mount(DAYS);
  let asked = 0;
  host.unavailable = () => (asked++, false);
  await settle();
  item('2026-12-03').focus();
  asked = 0;
  for (let i = 0; i < 10; i++) press('ArrowRight');
  await settle();
  assert.deepEqual([at(), asked], ['2026-12-13', 0]);
  press('PageDown');
  await settle();
  assert.equal(asked, shown().length, 'each day once');
});

test('a page that writes the old date back in schedulerrange has the old month (CONTROL: without it the new one is on show)', async () => {
  for (const refuses of [false, true]) {
    await mount(DAYS);
    if (refuses) host.addEventListener('schedulerrange', () => (host.date = '2026-12-03'));
    item('2026-12-03').focus();
    press('PageDown');
    await settle();
    assert.deepEqual([host.date, shown()[0]], refuses ? ['2026-12-03', '2026-11-29'] : ['2027-01-03', '2026-12-27']);
  }
});

test('selectable written later puts the buttons in, and taken away takes them out', async () => {
  await mount(DAYS, 'date="2026-12-03"');
  const count = () => host.querySelectorAll('[data-vera-part="add"]').length;
  const counts = [count()];
  host.setAttribute('selectable', '');
  await settle();
  counts.push(count());
  host.removeAttribute('selectable');
  await settle();
  assert.deepEqual([...counts, count()], [0, 35, 0]);
});

test('an agenda: an event with the focus goes, and the focus is on the first of that day or of the next that has one, at the end on the last', async () => {
  await mount(DAYS, 'date="2026-12-03" view="agenda"');
  const seen = [];
  for (const name of ['b', 'c']) {
    link(name).focus();
    link(name).parentElement.remove();
    await settle();
    seen.push(at());
  }
  assert.deepEqual(seen, ['#a', '#a']);
  await mount(day('2026-12-03', event('a')) + day('2026-12-08', event('c')), 'date="2026-12-03" view="agenda"');
  link('a').focus();
  link('a').parentElement.remove();
  await settle();
  assert.equal(at(), '#c');
});

test('a hidden event and a disabled control take no focus, and the key is not spent on them', async () => {
  await mount(day('2026-12-03', event('h', 'hidden') + '<li><button disabled>no</button> <a href="#a">a</a></li>' + event('i', 'hidden') + event('b')));
  item('2026-12-03').focus();
  press('Enter');
  const first = at();
  press('ArrowDown');
  assert.deepEqual([first, at()], ['#a', '#b']);
});

test('right to left the arrows are turned (CONTROL: the row above)', async () => {
  await mount(DAYS, 'date="2026-12-03" dir="rtl"');
  item('2026-12-03').focus();
  press('ArrowLeft');
  assert.equal(at(), '2026-12-04');
});

test('Enter goes in, Up and Down between the events, Escape out; inside, the controls of that day are in the Tab order', async () => {
  await mount(DAYS);
  item('2026-12-03').focus();
  press('Enter');
  assert.deepEqual([at(), link('a').getAttribute('tabindex'), link('c').getAttribute('tabindex')], ['#a', null, '-1']);
  assert.equal(item('2026-12-03').querySelector('[data-vera-part="add"]').tabIndex, 0);
  press('ArrowDown');
  assert.equal(at(), '#b');
  press('ArrowDown');
  assert.equal(at(), '#b', 'the last one');
  assert.equal(press('Enter'), false, 'Enter on an event is the event own');
  press('Escape');
  assert.deepEqual([at(), link('a').getAttribute('tabindex')], ['2026-12-03', '-1']);
  press('Enter');
  item('2026-12-03').querySelector('[data-vera-part="add"]').focus();
  press('Escape');
  assert.equal(at(), '2026-12-03', 'out of the button too');
});

test('Enter on an empty day, its button and a press on the empty part choose; without selectable none does', async () => {
  const place = (date) => ({ day: date, time: null, lane: null });
  await mount(DAYS);
  item('2026-12-04').focus();
  press('Enter');
  const add = item('2026-12-05').querySelector('[data-vera-part="add"]');
  assert.equal(add.getAttribute('aria-label'), 'New event, Saturday, December 5, 2026');
  add.click();
  item('2026-12-03').querySelector('ul').dispatchEvent(new win.MouseEvent('click', { bubbles: true, detail: 1 }));
  link('a').addEventListener('click', (click) => click.preventDefault());
  link('a').click();
  assert.deepEqual(heard, ['2026-12-04', '2026-12-05', '2026-12-03'].map((date, i) => ['schedulerselect', { start: place(date), end: place(date), reason: i === 2 ? 'pointer' : 'keyboard' }]));
  await mount(DAYS, 'date="2026-12-03"');
  assert.equal(host.querySelector('[data-vera-part="add"]'), null);
  item('2026-12-04').focus();
  press('Enter');
  item('2026-12-04').dispatchEvent(new win.MouseEvent('click', { bubbles: true, detail: 1 }));
  assert.deepEqual(heard, []);
});

test('Ctrl+X, the arrows and Enter ask for a move and move nothing; the cut event says so in words', async () => {
  await mount(DAYS);
  const events = [link('a').parentElement];
  item('2026-12-03').focus();
  press('Enter');
  press('x', { ctrlKey: true });
  assert.deepEqual([at(), events[0].textContent], ['2026-12-03', 'ato move']);
  press('ArrowRight');
  press('Enter');
  assert.deepEqual(heard, [['schedulermove', { items: events, from: [{ day: '2026-12-03', time: '09:00', lane: null }], to: { day: '2026-12-04', time: null, lane: null }, reason: 'keyboard' }]]);
  assert.deepEqual([events[0].textContent, events[0].hasAttribute('data-vera-cut'), events[0].closest('[data-day]').dataset.day], ['a', false, '2026-12-03']);
  await wait(400);
  assert.match(told(), /1 moved to Friday, December 4, 2026/);
});

test('a cut event is carried past the end of the range, with the day it came from; moveTo and resizeTo know an event that is not on show', async () => {
  await mount(DAYS + day('2027-01-20', event('far', 'data-end="2027-01-21"')));
  item('2026-12-03').focus();
  press('Enter');
  press('x', { ctrlKey: true });
  press('PageDown');
  assert.equal(at(), '2027-01-03');
  heard.length = 0;
  press('Enter');
  assert.deepEqual(heard.map(([type, { from, to }]) => [type, from[0].day, to.day]), [['schedulermove', '2026-12-03', '2027-01-03']]);
  host.date = '2026-12-03';
  await settle();
  heard.length = 0;
  const far = link('far').parentElement;
  assert.deepEqual([host.moveTo([far], { day: '2026-12-10' }), host.resizeTo(far, { day: '2027-01-25' })], [true, true]);
  assert.deepEqual([heard[0][1].from[0].day, heard[1][1].was.day], ['2027-01-20', '2027-01-21']);
  for (const time of ['', '9:30', '24:00', '25:00']) assert.equal(host.moveTo([far], { day: '2026-12-10', time }), false, `a time that is none: ${time}`);
  assert.equal(host.resizeTo(link('a').parentElement, { day: '2026-12-03', time: '9:30' }), false);
  assert.equal(host.resizeTo(link('a').parentElement, { day: '2026-12-03', time: '24:00' }), true);
});

test('a cut event that goes by moveTo is moved and not given up, though the page renders it anew', async () => {
  await mount(DAYS);
  item('2026-12-03').focus();
  press('Enter');
  press('x', { ctrlKey: true });
  const was = link('a').parentElement;
  host.addEventListener('schedulermove', () => {
    was.remove();
    item('2026-12-08').querySelector('ul').insertAdjacentHTML('beforeend', event('a2'));
  });
  assert.equal(host.moveTo([was], { day: '2026-12-08' }), true);
  await settle();
  await wait(400);
  assert.match(told(), /1 moved to/);
  assert.doesNotMatch(told(), /Not moved/);
});

test('the page takes the cut event away as the month turns: that is said, and Enter is no longer a move; a second list of a day holds no events', async () => {
  await mount(DAYS);
  item('2026-12-03').insertAdjacentHTML('beforeend', '<ul><li><a href="#tag">tag</a></li></ul>');
  assert.equal(host.moveTo([link('tag').parentElement], { day: '2026-12-10' }), false);
  item('2026-12-03').focus();
  press('Enter');
  press('x', { ctrlKey: true });
  press('PageDown');
  item('2026-12-03').remove();
  await settle();
  await wait(400);
  assert.match(told(), /Not moved/);
  heard.length = 0;
  press('Enter');
  assert.deepEqual(heard.map(([type]) => type), ['schedulerselect']);
});

test('a start that is no time is said also where there is no end, and 24:00 where a day begins; an unknown view once', { skip: isProduction }, async () => {
  const times = () => warned.filter((line) => line.includes('scheduler-bad-time')).length;
  await mount(day('2026-12-03', event('a', 'data-start="9:00"')), 'date="2026-12-03"');
  assert.equal(times(), 1);
  await mount(DAYS, 'date="2026-12-03" from="24:00" to="24:00"');
  assert.equal(times(), 1);
  host.view = 'year';
  await settle();
  item('2026-12-03').querySelector('ul').insertAdjacentHTML('beforeend', event('d'));
  await settle();
  assert.equal(warned.filter((line) => line.includes('scheduler-no-view')).length, 1);
});

test('a range by Shift begins anew after a press on a part of an event from before the range', async () => {
  await mount(day('2026-11-20', event('early', 'data-end="2026-12-02"')) + DAYS, ALL);
  click(host.querySelector('[data-vera-own="later"]'), { ctrlKey: true });
  assert.deepEqual(picked(), []);
  click(link('b'), { shiftKey: true });
  assert.deepEqual(picked(), ['b']);
});

test('a view that nobody gave is the agenda, also by its mark, and is warned about once the page had its time to give it', async () => {
  await mount(DAYS, 'date="2026-12-03" view="three"');
  assert.equal(host.dataset.veraView, 'agenda');
  await mount('', 'date="2026-12-03"');
  document.body.innerHTML = `<vera-scheduler date="2026-12-03" view="week"><ol>${DAYS}</ol></vera-scheduler>`;
  host = document.querySelector('vera-scheduler');
  warned.length = 0;
  flush();
  host.views = { week: (await load('vera-components/scheduler/week')).week };
  await settle();
  assert.deepEqual([host.dataset.veraView, warned], ['week', []]);
});

test('the part an event ends in is marked, and no other; its name is its own with our words in the middle', async () => {
  await mount(day('2026-12-03', event('long', 'data-end="2026-12-08"') + event('past', 'data-end="2027-03-01"')));
  const ends = () => [...host.querySelectorAll('[data-vera-ends]')].map((each) => [each.closest('[data-day]').dataset.day, each.textContent]);
  assert.deepEqual(ends(), [['2026-12-06', 'long']]);
  item('2026-12-03').focus();
  press('Enter');
  press('x', { ctrlKey: true });
  link('long').firstChild.data = 'Press news to move';
  link('long').parentElement.append(' not to move');
  link('long').parentElement.dataset.end = '2026-12-09';
  await settle();
  assert.deepEqual(ends(), [['2026-12-06', 'Press news to move not to move']], 'the page has our words in its own, and letters of every kind');
});

test('our own days are named anew in another language', async () => {
  await mount(DAYS, 'date="2026-12-03" lang="en"');
  const name = () => item('2026-12-04').querySelector('h3').textContent;
  const was = name();
  host.setAttribute('lang', 'de');
  host.view = 'agenda';
  await settle();
  assert.deepEqual([was, name()], ['Friday, December 4, 2026', 'Freitag, 4. Dezember 2026']);
});

test('put down where it is, it stays marked and that is said; Escape gives it up', async () => {
  await mount(DAYS);
  item('2026-12-03').focus();
  press('Enter');
  press('x', { ctrlKey: true });
  press('v', { ctrlKey: true });
  assert.deepEqual([heard.length, host.querySelectorAll('[data-vera-cut]').length], [0, 1]);
  press('Escape');
  assert.equal(host.querySelectorAll('[data-vera-cut], [data-vera-part="cut"]').length, 0);
  await wait(400);
  assert.match(told(), /Not moved/);
});

test('picked by a press: Ctrl one, Shift a range over days in the order of the list, a plain press and a press on nothing let go (CONTROL: without multiple the press is the link own)', async () => {
  await mount(DAYS, 'date="2026-12-03" movable selectable');
  assert.deepEqual([click(link('a'), { ctrlKey: true }), picked()], [false, []]);
  await mount(DAYS, ALL);
  assert.deepEqual([click(link('b'), { ctrlKey: true }), picked()], [true, ['b']]);
  assert.deepEqual([click(link('c'), { shiftKey: true }), picked()], [true, ['b', 'c']]);
  assert.deepEqual([click(link('a'), { shiftKey: true }), picked()], [true, ['a', 'b']]);
  assert.deepEqual([click(link('a'), { metaKey: true }), picked()], [true, ['b']]);
  click(item('2026-12-05'));
  assert.deepEqual([picked(), heard.at(-1)[1].items.length, heard.some(([type]) => type === 'schedulerselect')], [[], 0, false]);
  click(item('2026-12-05'));
  assert.equal(heard.at(-1)[0], 'schedulerselect', 'CONTROL: the next one is a choice');
  click(link('a'), { ctrlKey: true });
  assert.deepEqual([click(link('b')), picked()], [false, []]);
  assert.equal(host.querySelector('[data-vera-part="picked"]'), null);
});

test('picked by keys: Space on a link, Shift and Down, Ctrl+A, Escape; Ctrl+X takes them all, the held one first', async () => {
  await mount(DAYS, ALL);
  item('2026-12-03').focus();
  press('Enter');
  press(' ');
  assert.deepEqual(picked(), ['a']);
  press('ArrowDown', { shiftKey: true });
  assert.deepEqual([picked(), at()], [['a', 'b'], '#b']);
  press('a', { ctrlKey: true });
  assert.deepEqual([picked(), heard.map(([type, { items }]) => [type, items.length])], [['a', 'b', 'c'], [['schedulerpick', 1], ['schedulerpick', 2], ['schedulerpick', 3]]]);
  await wait(400);
  assert.match(told(), /3 picked/);
  press('x', { ctrlKey: true });
  press('ArrowRight');
  press('Enter');
  assert.deepEqual(heard.at(-1)[1].items.map((each) => each.querySelector('a').textContent), ['b', 'a', 'c']);
  assert.deepEqual(heard.at(-1)[1].from.map((each) => each.day), ['2026-12-03', '2026-12-03', '2026-12-08']);
  link('b').focus();
  press('Escape');
  assert.deepEqual([picked(), at()], [[], '#b'], 'the first Escape lets go, and the focus stays');
  press('Escape');
  assert.equal(at(), '2026-12-03');
});

test('picked events next to each other say where they stand, a hidden one passed over, and again when the list changes', async () => {
  await mount(day('2026-12-03', ['a', 'b', 'c', 'd'].map((name) => event(name)).join('')) + day('2026-12-04', event('e')), ALL);
  const own = (name) => link(name).parentElement;
  const said = () => ['a', 'b', 'c', 'd', 'e'].filter((name) => host.contains(link(name))).map((name) => own(name).getAttribute('data-vera-picked'));
  host.pick([own('a'), own('b'), own('c'), own('e')]);
  assert.deepEqual(said(), ['start', 'middle', 'end', null, 'start end']);
  host.pick([own('a'), own('c'), own('e')]);
  assert.deepEqual(said(), ['start end', null, 'start end', null, 'start end']);
  own('b').hidden = true;
  await settle();
  assert.deepEqual(said(), ['start', null, 'end', null, 'start end'], 'a hidden one between them');
  own('b').hidden = false;
  await settle();
  assert.deepEqual(said(), ['start end', null, 'start end', null, 'start end']);
  own('b').remove();
  await settle();
  assert.deepEqual([own('a'), own('c')].map((item) => item.getAttribute('data-vera-picked')), ['start', 'end'], 'one gone from between');
  own('a').insertAdjacentHTML('afterend', event('new'));
  await settle();
  assert.deepEqual(['a', 'new', 'c'].map((name) => own(name).getAttribute('data-vera-picked')), ['start end', null, 'start end'], 'one put in between');
  host.pick([]);
  assert.equal(host.querySelector('[data-vera-picked]'), null);
});

test('month-only: the month has its own days, the first under its weekday, and an event of the month before reaches in', async () => {
  await mount(day('2026-11-30', event('over', 'data-end="2026-12-08"')) + day('2026-12-31', event('last')), 'date="2026-12-03" today="2026-12-03" first-day="mon" month-only');
  const shown = () => [...list().children].filter((each) => !each.hidden && !each.hasAttribute('data-vera-out')).map((each) => each.dataset.day);
  const column = () => item(shown()[0]).style.gridColumnStart;
  assert.deepEqual([shown().length, shown()[0], shown().at(-1), column()], [31, '2026-12-01', '2026-12-31', '2'], 'December 2026 begins on a Tuesday');
  assert.equal(host.querySelector('[data-vera-part="weekdays"]').firstElementChild.textContent, 'Mon');
  assert.equal(host.querySelector('[data-vera-beside]'), null);
  /** From Tuesday to Sunday, and the two days of the next week. */
  const later = [...host.querySelectorAll('[data-vera-own="later"]')].map((box) => [box.closest('[data-day]').dataset.day, box.style.getPropertyValue('--_vera-scheduler-span')]);
  assert.deepEqual(later, [['2026-12-01', '6'], ['2026-12-07', '2']]);
  item('2026-12-02').focus();
  press('Home');
  assert.deepEqual([at(), heard.length], ['2026-12-01', 0], 'Home stays in the month');
  press('ArrowLeft');
  await settle();
  assert.deepEqual([at(), shown()[0], shown().at(-1), column()], ['2026-11-30', '2026-11-01', '2026-11-30', '7'], 'past its end is the month before');
  assert.equal(item('2026-11-01').style.gridColumnStart, '7');
  host.removeAttribute('month-only');
  await settle();
  assert.deepEqual([shown().length, shown()[0], host.querySelectorAll('[style*="grid-column-start"]').length], [42, '2026-10-26', 0], 'CONTROL: whole weeks, and nothing of ours left');
});

test('picked by the page: pick() tells nobody; one that goes, is hidden or is not on show is let go, and that is told once', async () => {
  await mount(day('2026-12-03', event('long', 'data-end="2026-12-08"') + event('b')) + day('2026-12-08', event('c')) + day('2027-01-20', event('far')), ALL);
  const items = ['long', 'b', 'c', 'far'].map((name) => link(name).parentElement);
  host.pick(items);
  assert.deepEqual([picked(), heard, host.querySelectorAll('[data-vera-own="later"][data-vera-picked]').length], [['long', 'b', 'c'], [], 1]);
  items[1].hidden = true;
  items[2].remove();
  await settle();
  assert.deepEqual([picked(), heard.map(([type, { reason, items: now }]) => [type, reason, now.length])], [['long'], [['schedulerpick', 'script', 1]]]);
  assert.equal(host.querySelector('[data-vera-own="later"]').textContent, 'long', 'our words are not in the name');
  host.date = '2027-01-20';
  await settle();
  assert.deepEqual([picked(), heard.length], [[], 2]);
  host.pick([items[3]]);
  assert.deepEqual(picked(), ['far']);
  host.removeAttribute('multiple');
  await settle();
  assert.deepEqual(picked(), [], 'multiple taken off lets go');
  host.pick([items[3]]);
  assert.deepEqual(picked(), []);
});

test('what the page renders as it hears of a picked one that went is seen (CONTROL: the day was ours)', async () => {
  await mount(DAYS, ALL);
  host.pick([link('c').parentElement]);
  assert.equal(item('2026-12-10').hasAttribute('data-vera-own'), true);
  host.addEventListener('schedulerpick', () => list().insertAdjacentHTML('beforeend', day('2026-12-10', event('new'))), { once: true });
  link('c').parentElement.remove();
  await settle();
  await settle();
  assert.deepEqual([list().querySelectorAll('[data-day="2026-12-10"]').length, link('new').getAttribute('tabindex')], [1, '-1']);
});

test('longer and shorter by keys: days in a month, half hours in a week, never before the start; canceled or closed says nothing (CONTROL: without resizable the key is the page own)', async () => {
  const ends = () => heard.filter(([type]) => type === 'schedulerresize').map(([, { was, end }]) => [`${was.day} ${was.time}`, `${end.day} ${end.time}`]);
  await mount(DAYS);
  link('b').focus();
  assert.equal(press('ArrowDown', { altKey: true }), false);
  await mount(day('2026-12-03', event('b') + event('two', 'data-end="2026-12-04"') + event('noon', 'data-start="12:00" data-end="13:00"') + event('late', 'data-start="23:00" data-end="23:30"') + event('open', 'data-start="08:00"')), 'date="2026-12-03" resizable lang="en"');
  link('b').focus();
  assert.deepEqual([press('ArrowUp', { altKey: true }), ends()], [true, []], 'one day is the least');
  press('ArrowDown', { altKey: true });
  link('two').focus();
  press('ArrowUp', { altKey: true });
  assert.deepEqual(ends(), [['2026-12-03 null', '2026-12-04 null'], ['2026-12-04 null', '2026-12-03 null']]);
  await wait(400);
  assert.match(told(), /Ends Thursday, December 3, 2026/);
  const { week } = await load('vera-components/scheduler/week');
  /** jsdom has no layout, and no scroll of it. */
  win.Element.prototype.scrollIntoView ??= () => undefined;
  host.views = { week };
  host.view = 'week';
  await settle();
  heard.length = 0;
  for (const [name, key] of [['noon', 'ArrowDown'], ['noon', 'ArrowUp'], ['late', 'ArrowDown'], ['late', 'ArrowUp'], ['open', 'ArrowUp'], ['open', 'ArrowDown']]) {
    link(name).focus();
    press(key, { altKey: true });
  }
  assert.deepEqual(ends(), [
    ['2026-12-03 13:00', '2026-12-03 13:30'],
    ['2026-12-03 13:00', '2026-12-03 12:30'],
    ['2026-12-03 23:30', '2026-12-03 24:00'],
    ['2026-12-03 08:30', '2026-12-03 09:00'],
  ]);
  heard.length = 0;
  host.unavailable = (date) => date === '2026-12-05';
  await settle();
  link('two').focus();
  press('ArrowDown', { altKey: true });
  assert.deepEqual(ends(), []);
  const to = (name, end) => host.resizeTo(link(name).parentElement, end);
  const stranger = document.createElement('li');
  assert.equal(host.resizeTo(stranger, { day: '2026-12-09' }), false, 'an item of no calendar');
  heard.length = 0;
  link('late').parentElement.dataset.end = '2026-12-04T00:00';
  await settle();
  link('late').focus();
  press('ArrowUp', { altKey: true });
  assert.deepEqual(ends(), [['2026-12-03 24:00', '2026-12-03 23:30']], 'midnight is the end of the day before');
  assert.deepEqual([to('two', { day: '2026-12-05' }), to('two', { day: '2026-12-02' }), to('two', { day: '2026-12-04' }), to('noon', { day: '2026-12-03' }), to('noon', { day: '2026-12-03', time: '11:00' }), to('noon', { day: '2026-12-04', time: '02:00' })], [false, false, false, false, false, true]);
});

test('without movable the keys are the page own', async () => {
  await mount(DAYS, 'date="2026-12-03"');
  link('a').focus();
  assert.deepEqual([press('x', { ctrlKey: true }), host.querySelector('[data-vera-cut]')], [false, null]);
});

test('moveTo answers whether it went: canceled, closed, the same day and an event of another calendar do not (CONTROL: another day does)', async () => {
  await mount(DAYS);
  const move = (date, node = link('a').parentElement, more = {}) => host.moveTo([node], { day: date, ...more });
  assert.deepEqual([move('2026-12-09'), move('2026-12-03'), move('2026-12-03', undefined, { time: '10:00' }), move('2026-12-03', undefined, { time: '09:00' }), move('soon'), move('2026-12-09', item('2026-12-08'))], [true, false, true, false, false, false]);
  host.unavailable = (date) => date === '2026-12-09';
  await settle();
  assert.equal(item('2026-12-09').hasAttribute('data-vera-unavailable'), true);
  assert.equal(move('2026-12-09'), false);
  host.addEventListener('schedulermove', (each) => each.preventDefault());
  assert.equal(move('2026-12-10'), false);
  assert.deepEqual(heard.map(([, { to, reason }]) => [to.day, to.time, reason]), [['2026-12-09', null, 'script'], ['2026-12-03', '10:00', 'script'], ['2026-12-10', null, 'script']]);
});

test('a page that renders the day anew: ours goes, the focus is on the page day (CONTROL: elsewhere it stays there)', async () => {
  await mount(DAYS);
  item('2026-12-04').focus();
  item('2026-12-08').insertAdjacentHTML('beforebegin', day('2026-12-04', event('new')));
  await settle();
  assert.deepEqual([list().querySelectorAll('[data-day="2026-12-04"]').length, item('2026-12-04').hasAttribute('data-vera-own'), at()], [1, false, '2026-12-04']);
  assert.equal(link('new').getAttribute('tabindex'), '-1');
  document.querySelector('#out').focus();
  item('2026-12-04').remove();
  await settle();
  assert.deepEqual([item('2026-12-04').hasAttribute('data-vera-own'), document.activeElement.id], [true, 'out']);
});

test('the page text alone costs nothing: no day is read again (CONTROL: an event that comes is)', async () => {
  await mount(DAYS);
  let read = 0;
  const { querySelectorAll } = win.HTMLLIElement.prototype;
  win.HTMLLIElement.prototype.querySelectorAll = function (...args) {
    read++;
    return querySelectorAll.apply(this, args);
  };
  try {
    link('a').firstChild.data = 'typed';
    link('b').textContent = 'typed too';
    await settle();
    assert.equal(read, 0);
    item('2026-12-03').querySelector(':scope > ul').insertAdjacentHTML('beforeend', event('d'));
    read = 0;
    await settle();
    assert.ok(read > 0);
  } finally {
    delete win.HTMLLIElement.prototype.querySelectorAll;
  }
});

test('a view of the page: its range, its refresh and its release; a frame holds the days in order and the earlier ones that reach in', async () => {
  await mount(day('2026-12-01', event('in', 'data-end="2026-12-03"') + event('not')) + DAYS);
  const log = [];
  const three = {
    range: (from) => [from, from + 2],
    step: (from, by) => from + by * 3,
    label: () => 'Three',
    serve: ({ days, before, range, rules }) => {
      log.push(['serve', days.map((each) => each.day), before.map((each) => each.day), range[1] - range[0], rules.hours]);
      return { placeAt: () => null, rectOf: () => null, next: () => null, refresh: (each, earlier) => log.push(['refresh', each.length, earlier.length]), release: () => log.push(['release']) };
    },
  };
  host.views = { three };
  host.view = 'three';
  await settle();
  assert.deepEqual(log, [['serve', ['2026-12-03', '2026-12-04', '2026-12-05'], ['2026-12-01'], 2, ['08:00', '18:00']]]);
  assert.equal(link('a').getAttribute('tabindex'), null, 'not single: the Tab order is the page own');
  assert.deepEqual([item('2026-12-03').getAttribute('tabindex'), item('2026-12-03').getAttribute('aria-label')], [null, null]);
  item('2026-12-03').querySelector('ul').insertAdjacentHTML('beforeend', event('d'));
  await settle();
  assert.deepEqual(log.at(-1), ['refresh', 3, 1]);
  item('2026-12-01').querySelector('li').dataset.end = '2026-12-02';
  await settle();
  assert.deepEqual(log.at(-1), ['refresh', 3, 0], 'it reaches in no more');
  host.remove();
  await settle();
  assert.deepEqual(log.at(-1), ['release']);
});

test('a row a view puts between two days stays there when an event is added, and no day is moved around it', async () => {
  await mount(day('2026-11-02', event('a')), 'date="2026-10-30" today="2026-10-30"');
  const over = {
    range: () => [Date.UTC(2026, 9, 30) / 864e5, Date.UTC(2026, 10, 2) / 864e5],
    step: (from, by) => from + by * 4,
    serve: ({ days }) => {
      const row = document.createElement('li');
      row.setAttribute('data-vera-own', 'month');
      row.textContent = 'November';
      days.find((each) => each.day === '2026-11-01').item.before(row);
      return { placeAt: () => null, rectOf: () => null, next: () => null, refresh: () => {}, release: () => row.remove() };
    },
  };
  host.views = { over };
  host.view = 'over';
  await settle();
  const order = () => [...list().children].filter((each) => !each.hidden && !each.hasAttribute('data-vera-out')).map((each) => each.dataset.day ?? each.textContent);
  const RIGHT = ['2026-10-30', '2026-10-31', 'November', '2026-11-01', '2026-11-02'];
  assert.deepEqual(order(), RIGHT, 'CONTROL: as the view put it');
  const moves = [];
  const watch = new win.MutationObserver((records) => moves.push(...records.filter(({ target }) => target === list())));
  watch.observe(list(), { childList: true });
  item('2026-11-02').querySelector('ul').insertAdjacentHTML('beforeend', event('b'));
  await settle();
  assert.deepEqual([order(), moves.length], [RIGHT, 0]);
  /** The page writes a day where ours was: only that one goes in and out. */
  item('2026-11-01').insertAdjacentHTML('afterend', day('2026-11-01', event('c')));
  await settle();
  assert.deepEqual(order(), RIGHT);
  watch.disconnect();
  /** The day before the row is the page's and then ours again: a new day is a new serving, and the view puts its row anew. */
  item('2026-10-30').insertAdjacentHTML('afterend', day('2026-10-31', event('d')));
  await settle();
  assert.deepEqual(order(), RIGHT);
  item('2026-10-31').remove();
  await settle();
  assert.equal(item('2026-10-31').getAttribute('data-vera-own'), '', 'CONTROL: ours again');
  assert.deepEqual(order(), RIGHT);
});

test('a working week of the page own, with hours: a cut event is led by its next, day by day where it answers none, and put with its time', async () => {
  const clock = (time, by) => {
    const minutes = Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + by;
    return minutes < 480 || minutes > 1050 ? null : `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  };
  const week = {
    range: (from) => [from - ((from + 3) % 7), from - ((from + 3) % 7) + 4],
    step: (from, by) => from + by * 7,
    serve: () => ({
      placeAt: () => ({ day: '2026-12-04', time: '11:30', lane: null }),
      rectOf: ({ time }) => (time === null ? null : { left: 10, top: Number(time.slice(0, 2)), width: 50, height: 20 }),
      next: (place, key) => {
        if (key !== 'ArrowUp' && key !== 'ArrowDown') return null;
        const time = clock(place.time, key === 'ArrowUp' ? -30 : 30);
        return time === null ? place : { ...place, time };
      },
      refresh: () => undefined,
      release: () => undefined,
    }),
  };
  await mount(DAYS);
  host.views = { week };
  host.view = 'week';
  await settle();
  assert.deepEqual(shown(), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
  link('a').focus();
  assert.equal(press('ArrowDown'), false, 'CONTROL: with nothing cut the arrows are the page own');
  press('x', { ctrlKey: true });
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowUp']) assert.equal(press(key), true, key);
  assert.equal(host.querySelector('[data-vera-part="place"]').style.width, '50px');
  await wait(400);
  assert.match(told(), /Friday, December 4, 2026, 09:30/);
  press('Enter');
  assert.deepEqual(heard.map(([type, { to, from }]) => [type, to, from[0].time]), [['schedulermove', { day: '2026-12-04', time: '09:30', lane: null }, '09:00']]);
  assert.deepEqual([host.querySelector('[data-vera-part="place"]'), host.querySelector('[data-vera-cut]')], [null, null]);
  item('2026-12-04').dispatchEvent(new win.MouseEvent('click', { bubbles: true, detail: 1 }));
  assert.equal(heard.at(-1)[1].start.time, '11:30', 'a press chooses a time');
});

test('an event over days in the month: the page node over its week, one box of ours in each later week, and a line for each; a press on ours is the event', async () => {
  const left = (name) => link(name).parentElement.style;
  await mount(day('2026-11-28', event('early', 'data-end="2026-11-30"')) + day('2026-12-03', event('a', 'data-end="2026-12-15"') + event('b')) + day('2026-12-04', event('c', 'data-end="2026-12-05"')) + day('2026-12-06', event('one', 'data-end="2026-12-06"')));
  assert.deepEqual([left('a').getPropertyValue('--_vera-scheduler-span'), left('a').getPropertyValue('--_vera-scheduler-line'), left('c').getPropertyValue('--_vera-scheduler-line')], ['3', '0', '1']);
  assert.deepEqual([link('b'), link('one')].map((each) => each.parentElement.hasAttribute('data-vera-bar')), [false, false], 'one day is no bar');
  const boxes = () => [...host.querySelectorAll('[data-vera-own="later"]')].map((each) => [each.closest('[data-day]').dataset.day, each.textContent, each.style.getPropertyValue('--_vera-scheduler-span'), each.getAttribute('aria-hidden')]);
  assert.deepEqual(boxes().sort(), [['2026-11-29', 'early', '2', 'true'], ['2026-12-06', 'a', '7', 'true'], ['2026-12-13', 'a', '3', 'true']]);
  assert.deepEqual(['2026-12-04', '2026-12-06', '2026-12-02'].map((date) => item(date).style.getPropertyValue('--_vera-scheduler-bars')), ['2', '1', '']);
  assert.equal(item('2026-12-06').getAttribute('aria-label'), 'Sunday, December 6, 2026, 1 event, 1 continues', 'ours is not counted');
  let pressed = 0;
  link('a').addEventListener('click', (click) => (click.preventDefault(), pressed++));
  host.querySelector('[data-day="2026-12-06"] [data-vera-own="later"]').click();
  assert.deepEqual([pressed, heard], [1, []]);
  link('a').firstChild.data = 'renamed';
  await settle();
  assert.equal(boxes().filter(([, name]) => name === 'renamed').length, 2);
  link('a').parentElement.dataset.end = '2026-12-04';
  await settle();
  assert.deepEqual([boxes().length, left('a').getPropertyValue('--_vera-scheduler-span')], [1, '2']);
  link('a').parentElement.removeAttribute('data-end');
  host.view = 'agenda';
  await settle();
  assert.deepEqual([host.querySelector('[data-vera-own="later"], [data-vera-bar]'), link('a').parentElement.getAttribute('style'), item('2026-12-04').getAttribute('style')], [null, null, null]);
});

test('a day with no list has one of ours until the page writes its own, and it goes with the element; a cut event has its own name in its boxes', async () => {
  await mount(day('2026-12-03', event('a', 'data-end="2026-12-07"')) + '<li data-day="2026-12-06"><h3>6</h3></li>');
  const ours = () => item('2026-12-06').querySelector('[data-vera-own="list"]');
  assert.equal(ours().querySelector('[data-vera-own="later"]').textContent, 'a');
  item('2026-12-03').focus();
  press('Enter');
  press('x', { ctrlKey: true });
  await settle();
  assert.equal(ours().querySelector('[data-vera-own="later"]').textContent, 'a');
  item('2026-12-06').insertAdjacentHTML('beforeend', '<ul><li>new</li></ul>');
  await settle();
  assert.deepEqual([ours(), item('2026-12-06').querySelectorAll('ul').length, item('2026-12-06').querySelector('[data-vera-own="later"]').textContent], [null, 1, 'a']);
  item('2026-12-06').querySelector('ul').remove();
  await settle();
  assert.notEqual(ours(), null);
  const node = host;
  node.remove();
  await settle();
  assert.equal(node.querySelector('[data-vera-own]'), null);
});

test('the week: a night event goes on in the next day until its end, whole days are stretched, and lines are shared by what overlaps', async () => {
  const { week } = await load('vera-components/scheduler/week');
  await mount(day('2026-12-01', event('trip', 'data-end="2026-12-03"')) + day('2026-12-02', event('x')) + day('2026-12-03', event('night', 'data-start="22:00" data-end="2026-12-04T06:30"')), 'date="2026-12-03" first-day="mon"');
  host.views = { week };
  host.view = 'week';
  await settle();
  const value = (node, name) => node.style.getPropertyValue(name);
  const night = link('night').parentElement;
  const [later] = host.querySelectorAll('[data-vera-own="later"]');
  assert.deepEqual([value(night, '--_vera-scheduler-from'), value(night, '--_vera-scheduler-for'), value(later, '--_vera-scheduler-from'), value(later, '--_vera-scheduler-for'), later.closest('[data-day]').dataset.day], ['22', '2', '0', '6.5', '2026-12-04']);
  assert.deepEqual([host.querySelectorAll('[data-vera-own="later"]').length, value(link('trip').parentElement, '--_vera-scheduler-span'), value(link('trip').parentElement, '--_vera-scheduler-line'), value(link('x').parentElement, '--_vera-scheduler-line'), value(list(), '--_vera-scheduler-lines')], [1, '3', '0', '1', '2']);
});

test('the page buttons step and go to today, and the heading follows', async () => {
  const parts = ['previous', 'next', 'today'].map((name) => `<button type="button" data-vera-part="${name}">${name}</button>`).join('') + '<b data-vera-part="heading"></b>';
  await mount(DAYS, 'date="2026-12-31" today="2026-12-03"', parts);
  const click = (name) => {
    host.querySelector(`button[data-vera-part="${name}"]`).click();
    return [host.date, host.querySelector('b').textContent];
  };
  assert.deepEqual([click('next'), click('next'), click('previous'), click('today')], [['2027-01-31', 'January 2027'], ['2027-02-28', 'February 2027'], ['2027-01-28', 'January 2027'], ['2026-12-03', 'December 2026']]);
  assert.deepEqual(heard.map(([, { reason }]) => reason), ['pointer', 'pointer', 'pointer', 'pointer']);
});

test('taken out, the page has its markup back, an author own tabindex and name too; put in again it is served again', async () => {
  const days = day('2026-12-03', '<li><a href="#a" tabindex="0">a</a></li>', 'aria-label="Mine"');
  await mount(days);
  assert.deepEqual([link('a').getAttribute('tabindex'), item('2026-12-03').getAttribute('aria-label')], ['-1', 'Mine']);
  const node = host;
  node.remove();
  await settle();
  assert.equal(node.querySelector('ol').outerHTML, `<ol>${days}</ol>`.replace(/ >/g, '>'));
  document.body.append(node);
  await settle();
  assert.equal(shown().length, 35);
});

test('a list that comes after the element is served as one drawn with it: in the same task, some tasks later, and in place of another', async () => {
  const own = 'date="2026-12-03" today="2026-12-03" movable selectable';
  await mount(DAYS, own);
  const whole = host.outerHTML;
  const empty = async () => {
    document.body.innerHTML = '';
    await settle();
    warned.length = 0;
    document.body.innerHTML = `<vera-scheduler ${own}></vera-scheduler>`;
    host = document.querySelector('vera-scheduler');
    flush();
  };
  await empty();
  assert.equal(host.children.length, 0, 'CONTROL: connected with no list');
  host.innerHTML = `<ol>${DAYS}</ol>`;
  await settle();
  assert.equal(host.outerHTML, whole, 'in the same task');
  assert.deepEqual(warned, []);

  await empty();
  await wait(20);
  assert.equal(host.children.length, 0);
  host.innerHTML = `<ol>${DAYS}</ol>`;
  await settle();
  assert.equal(host.outerHTML, whole, 'some tasks later');
  assert.deepEqual([host.moveTo([link('a').parentElement], { day: '2026-12-10' }), stops()], [true, ['2026-12-03']], 'and it works');

  const old = list();
  host.date = '2026-12-08';
  await settle();
  const next = document.createElement('ol');
  next.innerHTML = day('2026-12-15', event('z'));
  old.replaceWith(next);
  await settle();
  assert.deepEqual([shown().length, stops()], [35, ['2026-12-08']], 'the new one, on the day the old one was on');
  assert.equal(old.outerHTML, `<ol>${DAYS}</ol>`.replace(/ >/g, '>'), 'the old one is as the page wrote it');
  assert.equal(host.moveTo([old.querySelector('li li')], { day: '2026-12-10' }), false, "an event of the old one is nobody's");
  next.remove();
  await settle();
  assert.equal(host.hasAttribute('data-vera-view'), false, 'with no list there is no view');
});

test('development says what is wrong with the markup, once each; a good one says nothing (the rows above)', { skip: isProduction }, async () => {
  await mount(day('2026-12-08', event('x', 'data-start="10:00" data-end="09:00"')) + day('2026-12-03') + day('2026-12-03') + day('2026-02-30'), 'date="soon" first-day="monday" from="9" view="year"');
  const codes = ['scheduler-bad-date', 'scheduler-bad-day', 'scheduler-bad-end', 'scheduler-bad-first-day', 'scheduler-bad-time', 'scheduler-day-twice', 'scheduler-no-view', 'scheduler-order'];
  assert.deepEqual(codes.filter((code) => warned.filter((line) => line.includes(code)).length !== 1), [], warned.join('\n'));
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  document.body.innerHTML = '<vera-scheduler></vera-scheduler>';
  await settle();
  assert.deepEqual(warned.map((line) => line.includes('scheduler-no-list')), [true], 'none at all: said once');
});

test('a press WebKit says as a pointermove, after a drag, makes the event draggable too; a plain move does not, and a tap leaves nothing', async () => {
  await mount(DAYS);
  const marked = () => host.querySelectorAll('[draggable]').length;
  const fire = (type, button = 0) => link('a').dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, button }));
  fire('pointermove', -1);
  assert.equal(marked(), 0);
  fire('pointermove');
  assert.equal(marked(), 1);
  fire('pointermove', -1);
  assert.equal(marked(), 1, 'the moves after it leave it so');
  fire('pointerup');
  assert.equal(marked(), 0);
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup']) fire(type);
  assert.equal(marked(), 0, "a finger's tap, in its order");
});

/** A finger, as an engine says it: jsdom has no touches of its own, and no layout, so a day is where `under` says. */
let under = null;
const finger = (type, node, x = 0, y = 0, count = 1) => {
  const event = new win.Event(type, { bubbles: true, cancelable: true, composed: true });
  const touch = { clientX: x, clientY: y };
  Object.assign(event, { touches: type === 'touchend' ? [] : Array(count).fill(touch), changedTouches: [touch] });
  node.dispatchEvent(event);
  return event.defaultPrevented;
};
const byFinger = async (work) => {
  const { getBoundingClientRect } = win.Element.prototype;
  win.Element.prototype.getBoundingClientRect = function () {
    const size = this.hasAttribute('data-day') && this !== under ? 0 : 700;
    return { left: 0, top: 0, right: size, bottom: size, width: size, height: size, x: 0, y: 0 };
  };
  try {
    await work();
  } finally {
    under = null;
    win.Element.prototype.getBoundingClientRect = getBoundingClientRect;
  }
};
const lifted = () => [...document.querySelectorAll('[data-vera-lifted]')].map((each) => each.textContent);
const own = (type, node) => !node.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true }));
const HELD = 430;

test('a finger that holds an event 400 ms lifts it, and where it lets go is asked for; one that moves first scrolls', async () =>
  byFinger(async () => {
    await mount(DAYS);
    const a = link('a');
    finger('touchstart', a, 100, 100);
    assert.equal(finger('touchmove', a, 100, 111), false, 'the page scrolls');
    await wait(HELD);
    assert.deepEqual(lifted(), [], 'and it is not lifted later');
    assert.equal(finger('touchend', a, 100, 200), false, 'nor is its release ours');
    finger('touchstart', a, 100, 100);
    assert.equal(finger('touchmove', a, 100, 108), false);
    assert.deepEqual(lifted(), [], 'not before its time');
    await wait(HELD);
    assert.deepEqual(lifted(), ['a'], 'a finger is never quite still');
    assert.deepEqual([own('contextmenu', a), own('dragstart', a), own('selectstart', a)], [true, true, true], "the browser's own are stopped");
    under = item('2026-12-16');
    assert.equal(finger('touchmove', a, 100, 105), true, 'the page does not scroll');
    assert.equal(host.querySelector('[data-vera-drop]'), null, 'it was not moved yet');
    finger('touchmove', a, 300, 300);
    assert.equal(item('2026-12-16').hasAttribute('data-vera-drop'), true);
    assert.equal(finger('touchend', a, 300, 300), true, 'its click is none');
    assert.deepEqual(heard.map(([type, { to, reason, items }]) => [type, to.day, reason, items.length]), [['schedulermove', '2026-12-16', 'pointer', 1]]);
    assert.equal(document.querySelectorAll('[data-vera-lifted],[data-vera-drop],[draggable]').length, 0);
    assert.deepEqual([own('contextmenu', a), own('selectstart', a)], [false, false], 'nothing is stopped after it');
  }));

test("held and let go without a move, the page's own menu is asked for and nothing is pressed or moved", async () =>
  byFinger(async () => {
    await mount(DAYS);
    const menus = [];
    host.addEventListener('contextmenu', (event) => menus.push([event.target.textContent, event.clientX]));
    finger('touchstart', link('a'), 100, 100);
    await wait(HELD);
    own('contextmenu', link('a'));
    assert.deepEqual(menus, [], 'held back while it may still be moved');
    assert.equal(finger('touchend', link('a'), 103, 100), true);
    assert.deepEqual(menus, [['a', 100]]);
    assert.deepEqual([heard, lifted()], [[], []]);
    finger('touchstart', link('a'), 100, 100);
    own('contextmenu', link('a'));
    await wait(HELD);
    assert.deepEqual([menus.length, lifted()], [2, []], "a menu that comes earlier is the page's, and nothing is lifted under it");
  }));

test('a held finger at the foot of the screen scrolls what is around the list, the nearest that has room; a dialog holds the page still, and a mouse leaves it to the engine', async () =>
  byFinger(async () => {
    await mount(DAYS);
    const box = document.createElement('div');
    box.style.overflowY = 'auto';
    host.replaceWith(box);
    box.append(host);
    await settle();
    /** jsdom scrolls nothing: each node goes as far as its room. */
    const room = new Map([[list(), 0], [box, 40], [document.documentElement, 1000]]);
    const { scrollTo } = win.Element.prototype;
    const tops = Object.getOwnPropertyDescriptor(win.Element.prototype, 'scrollTop');
    const at = new Map();
    Object.defineProperty(win.Element.prototype, 'scrollTop', { configurable: true, get() { return at.get(this) ?? 0; }, set() {} });
    win.Element.prototype.scrollTo = function ({ top }) {
      at.set(this, Math.max(0, Math.min(room.get(this) ?? 0, top)));
    };
    const gone = () => [...room.keys()].map((node) => at.get(node) ?? 0);
    const foot = win.innerHeight - 1;
    const hold = async (y) => {
      at.clear();
      finger('touchstart', link('a'), 100, 100);
      await wait(HELD);
      finger('touchmove', link('a'), 100, 300);
      finger('touchmove', link('a'), 100, y);
      await wait(300);
      const now = gone();
      finger('touchcancel', link('a'), 100, y);
      return now;
    };
    try {
      const [inList, inBox, page] = await hold(foot);
      assert.deepEqual([inList, inBox, page > 0], [0, 40, true], 'the box around it first, then the page');
      const then = gone();
      await wait(60);
      assert.deepEqual(gone(), then, 'let go, it stops');
      assert.deepEqual(await hold(400), [0, 0, 0], 'CONTROL: not from the middle');
      box.style.position = 'fixed';
      assert.deepEqual(await hold(foot), [0, 40, 0], 'what is fixed is not carried by the page');
      box.style.position = '';
      at.clear();
      room.set(list(), 30);
      own('pointerdown', link('a'));
      own('dragstart', link('a'));
      link('a').dispatchEvent(new win.MouseEvent('dragover', { bubbles: true, cancelable: true, clientX: 100, clientY: foot }));
      await wait(300);
      assert.deepEqual(gone(), [30, 0, 0], "a mouse's drag scrolls the list alone");
      own('dragend', link('a'));
    } finally {
      Object.defineProperty(win.Element.prototype, 'scrollTop', tops);
      if (scrollTo === undefined) delete win.Element.prototype.scrollTo;
      else win.Element.prototype.scrollTo = scrollTo;
    }
  }));

test('a second finger and a touch taken away give it up; a field, an own draggable and a list without movable are left alone', async () =>
  byFinger(async () => {
    await mount(DAYS);
    under = item('2026-12-16');
    for (const [type, count] of [['touchstart', 2], ['touchcancel', 1]]) {
      finger('touchstart', link('a'), 100, 100);
      await wait(HELD);
      finger('touchmove', link('a'), 300, 300);
      assert.deepEqual(lifted(), ['a'], `CONTROL before ${type}`);
      finger(type, link('a'), 300, 300, count);
      assert.equal(document.querySelectorAll('[data-vera-lifted],[data-vera-drop]').length, 0, type);
      assert.equal(finger('touchend', link('a'), 300, 300), false, type);
    }
    assert.deepEqual(heard, []);
    const add = win.EventTarget.prototype.addEventListener;
    const waits = [];
    win.EventTarget.prototype.addEventListener = function (type, listener, init) {
      if (type === 'touchmove' && init?.passive === false && this.localName === 'ol') waits.push(this.parentElement.hasAttribute('movable'));
      return add.call(this, type, listener, init);
    };
    try {
      await mount(DAYS, 'date="2026-12-03"');
      const held = async (node) => {
        finger('touchstart', node, 100, 100);
        await wait(HELD);
        const now = lifted();
        finger('touchcancel', node);
        return now;
      };
      assert.deepEqual([await held(link('a')), waits], [[], []], 'no movable: no scroll waits for us');
      host.setAttribute('movable', '');
      await settle();
      assert.deepEqual([await held(link('a')), waits], [['a'], [true]], 'written later');
      link('b').closest('li').setAttribute('draggable', 'true');
      link('c').insertAdjacentHTML('afterend', '<input>');
      assert.deepEqual([await held(link('b')), await held(link('c').nextElementSibling), await held(link('c'))], [[], [], ['c']]);
    } finally {
      win.EventTarget.prototype.addEventListener = add;
    }
  }));

test('takeDrag takes a finger in the touchstart of a node outside; an event rendered anew while it is held is not asked for', async () =>
  byFinger(async () => {
    await mount(DAYS);
    const out = document.querySelector('#out');
    const taken = [];
    out.addEventListener('touchstart', (event) => taken.push(host.takeDrag(event, 'mine', (to) => to.day !== '2026-12-17')));
    finger('touchstart', out, 100, 100);
    assert.deepEqual([taken, lifted()], [[true], []]);
    await wait(HELD);
    assert.deepEqual(lifted(), ['Out']);
    under = item('2026-12-17');
    finger('touchmove', out, 300, 300);
    assert.equal(host.querySelector('[data-vera-drop]'), null, 'its may says no');
    under = item('2026-12-16');
    finger('touchmove', out, 340, 300);
    finger('touchend', out, 340, 300);
    assert.deepEqual([heard.map(([type, { data, to }]) => [type, data, to.day]), lifted()], [[['schedulerdrop', 'mine', '2026-12-16']], []]);
    finger('touchstart', out, 100, 100, 2);
    host.removeAttribute('movable');
    finger('touchstart', out, 100, 100);
    assert.deepEqual(taken, [true, false, false], 'two fingers, and without movable');
    host.setAttribute('movable', '');
    await settle();
    const old = link('a');
    finger('touchstart', old, 100, 100);
    await wait(HELD);
    old.closest('ul').innerHTML = event('a');
    await settle();
    finger('touchmove', old, 300, 300);
    finger('touchend', old, 300, 300);
    assert.deepEqual([heard.length, host.querySelectorAll('[data-vera-lifted],[data-vera-drop]').length], [1, 0]);
  }));
