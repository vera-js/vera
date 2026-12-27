/**
 * **<vera-calendar> in the three engines: what jsdom cannot answer.** The form, real focus across a month's change, the
 * look's sizes and states, server markup adopted, and axe-core over the rendered grid (its control: axe reports a grid
 * with its name taken away). No row reads an accessibility tree; `labeled.test.js` says why.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { flush, html, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { hydration } from '../../packages/renderer/dist/development/vera-renderer-hydration.js';
import '../../packages/components/calendar/dist/development/vera-calendar.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

wire([renderer, hydration]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

let fixture;
const settle = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const mount = async (markup) => {
  fixture = document.createElement('div');
  fixture.lang = 'en-US';
  fixture.innerHTML = markup;
  document.body.append(fixture);
  await settle();
  return fixture.querySelector('vera-calendar');
};
afterEach(() => fixture?.remove());
const $ = (selector) => fixture.querySelector(selector);
const cell = (date) => $(`td[data-date="${date}"]`);
const focused = () => document.activeElement?.getAttribute('data-date');
const press = async (key, more = {}) => {
  document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
  await settle();
};
const violations = async () => (await globalThis.axe.run(fixture, { resultTypes: ['violations'] })).violations.map((found) => found.id);

describe('vera-calendar', () => {
  it('submits its date, follows a reset and a disabled fieldset', async () => {
    const host = await mount('<form><fieldset><vera-calendar name="when" value="2026-12-02"></vera-calendar></fieldset></form>');
    const form = $('form');
    const sent = () => new FormData(form).get('when');
    expect(sent(), ON).to.equal('2026-12-02');
    cell('2026-12-09').click();
    await settle();
    expect(sent(), ON).to.equal('2026-12-09');
    host.value = 'nonsense';
    await settle();
    expect(sent(), `${ON}: no date, no entry`).to.equal(null);
    form.reset();
    await settle();
    expect(sent(), ON).to.equal('2026-12-02');
    $('fieldset').disabled = true;
    await settle();
    expect(sent(), ON).to.equal(null);
    expect(fixture.querySelectorAll('td[tabindex]').length, ON).to.equal(0);
    $('fieldset').disabled = false;
    await settle();
    expect(sent(), `${ON}: CONTROL`).to.equal('2026-12-02');
    expect(cell('2026-12-02').getAttribute('tabindex'), ON).to.equal('0');
  });

  it('a note is drawn under its number and moves no day', async () => {
    const host = await mount('<vera-calendar style="line-height:1.6" value="2026-12-10"></vera-calendar>');
    const boxes = () => [...fixture.querySelectorAll('td[data-date]')].map((node) => Object.values(node.getBoundingClientRect().toJSON()).map(Math.round).join());
    const drawn = (date) => getComputedStyle(cell(date), '::after').content;
    const before = boxes();
    expect(drawn('2026-12-03'), `${ON}: CONTROL`).to.equal('none');
    host.note = (date) => ({ '2026-12-03': { text: '••', label: '2 posts' }, '2026-12-04': { label: 'Payday' } })[date] ?? null;
    await until(() => cell('2026-12-03').hasAttribute('data-note'), `${ON}: the note is written`, 2000);
    expect(boxes(), ON).to.deep.equal(before);
    expect(drawn('2026-12-03'), ON).to.match(/••|attr\(data-note\)/);
    expect(drawn('2026-12-04'), `${ON}: no text, a dot`).to.equal('"•"');
    expect(drawn('2026-12-05'), ON).to.equal('none');
    expect(await violations(), ON).to.deep.equal([]);
    host.setAttribute('data-vera-look', 'none');
    await settle();
    expect(drawn('2026-12-03'), `${ON}: the look off, the text stays`).to.match(/••|attr\(data-note\)/);
    expect(getComputedStyle(cell('2026-12-03'), '::after').position, `${ON}: and nothing of the look`).to.equal('static');
    expect(drawn('2026-12-04'), `${ON}: the dot is the look's`).to.equal('none');
  });

  it('focus is kept when the month changes under it', async () => {
    const host = await mount('<vera-calendar value="2026-01-31"></vera-calendar>');
    cell('2026-01-31').focus();
    expect(focused(), `${ON}: CONTROL, a cell takes focus`).to.equal('2026-01-31');
    await press('ArrowLeft');
    expect(focused(), `${ON}: CONTROL, a move within the month`).to.equal('2026-01-30');
    await press('ArrowRight');
    expect(focused(), `${ON}: CONTROL, and back`).to.equal('2026-01-31');
    await press('PageDown');
    expect(focused(), ON).to.equal('2026-02-28');
    await press('ArrowDown');
    expect(focused(), ON).to.equal('2026-03-07');
    host.value = '2030-06-15';
    await settle();
    expect(focused(), `${ON}: a script's write`).to.equal('2030-06-15');
  });

  it('a month turned by its button leaves focus on the button, after a move that kept focus in the grid too', async () => {
    await mount('<vera-calendar value="2026-01-31"></vera-calendar>');
    cell('2026-01-31').focus();
    await press('PageDown');
    expect(focused(), `${ON}: CONTROL, focus went on with the day`).to.equal('2026-02-28');
    const next = $('[data-vera-part="next"]');
    next.focus();
    next.click();
    await settle();
    expect(document.activeElement === next, ON).to.equal(true);
    expect(cell('2026-03-28') !== null, `${ON}: CONTROL, the month was turned`).to.equal(true);
  });

  it('a script\'s write takes no focus from outside the grid', async () => {
    const host = await mount('<button>Elsewhere</button><vera-calendar value="2026-01-31"></vera-calendar>');
    $('button').focus();
    host.value = '2030-06-15';
    await settle();
    expect(document.activeElement === $('button'), ON).to.equal(true);
    expect(cell('2030-06-15').getAttribute('tabindex'), `${ON}: CONTROL, it was followed`).to.equal('0');
  });

  it('the arrows follow the engine\'s own writing direction', async () => {
    await mount('<div dir="rtl"><vera-calendar value="2026-12-16"></vera-calendar></div>');
    cell('2026-12-16').focus();
    const left = (date) => cell(date).getBoundingClientRect().left;
    expect(left('2026-12-17') < left('2026-12-16'), `${ON}: CONTROL, the next day is on the left`).to.equal(true);
    await press('ArrowLeft');
    expect(focused(), ON).to.equal('2026-12-17');
  });

  it('every target is 24px or more, and the height is the same in every month', async () => {
    const host = await mount('<div style="font-size:8px"><vera-calendar month="2026-02"></vera-calendar></div>');
    const targets = [...fixture.querySelectorAll('td[data-date], button')];
    expect(targets.length, `${ON}: CONTROL`).to.equal(30);
    for (const target of targets) {
      const box = target.getBoundingClientRect();
      expect(Math.min(box.width, box.height) >= 23.99, `${ON}: ${target.textContent} ${box.width}x${box.height}`).to.equal(true);
    }
    const before = host.getBoundingClientRect().height;
    host.month = '2026-08';
    await settle();
    expect(fixture.querySelectorAll('td[data-date]').length, `${ON}: CONTROL, the month changed`).to.equal(31);
    expect(Math.abs(host.getBoundingClientRect().height - before) < 0.5, ON).to.equal(true);
  });

  it('weeks="fit": as high as its rows, and focus in a row that goes follows the date (CONTROL: six rows without it)', async () => {
    const host = await mount('<vera-calendar value="2026-05-31"></vera-calendar>');
    const high = () => host.getBoundingClientRect().height;
    const six = high();
    host.setAttribute('weeks', 'fit');
    await settle();
    expect(Math.abs(high() - six) < 0.5, `${ON}: CONTROL, May 2026 needs six`).to.equal(true);
    const row = cell('2026-05-31').parentElement;
    cell('2026-05-31').focus();
    await press('PageUp');
    expect(focused(), ON).to.equal('2026-04-30');
    expect(row.isConnected, `${ON}: CONTROL, the row it stood in is gone`).to.equal(false);
    expect(high() < six - 20, `${ON}: ${high()} is lower than ${six}`).to.equal(true);
    await press('PageDown');
    await press('PageDown');
    expect(focused(), `${ON}: and on, past a month with the row`).to.equal('2026-06-30');
    host.value = '2026-08-31';
    await settle();
    expect(focused(), `${ON}: CONTROL, in the sixth row again`).to.equal('2026-08-31');
    expect(cell('2026-08-31').parentElement.sectionRowIndex, `${ON}: CONTROL`).to.equal(5);
    host.value = '2026-02-10';
    await settle();
    expect(focused(), `${ON}: a script's write`).to.equal('2026-02-10');
  });

  it('weeks="fit" with two months side by side: a month of five rows keeps the row height of the one of six', async () => {
    await mount('<div style="inline-size:1200px"><vera-calendar month="2026-04" months="2" weeks="fit"></vera-calendar></div>');
    const [april, may] = ['2026-04-15', '2026-05-13'].map((date) => cell(date).getBoundingClientRect());
    expect(april.right <= may.left, `${ON}: CONTROL, side by side`).to.equal(true);
    expect([...fixture.querySelectorAll('table')].map((table) => table.querySelectorAll('tbody tr').length), `${ON}: CONTROL`).to.deep.equal([5, 6]);
    expect(Math.abs(april.height - may.height) < 0.5, `${ON}: ${april.height} and ${may.height}`).to.equal(true);
  });

  it('chosen, today and refused are told by more than color, and the look can be dropped', async () => {
    const host = await mount('<vera-calendar value="2026-12-16" today="2026-12-10" min="2026-12-05"></vera-calendar>');
    const style = (date) => getComputedStyle(cell(date));
    expect(style('2026-12-14').textDecorationLine, `${ON}: CONTROL`).to.equal('none');
    expect(style('2026-12-10').textDecorationLine, ON).to.equal('underline');
    expect(style('2026-12-04').textDecorationLine, ON).to.equal('line-through');
    expect(Number(style('2026-12-16').fontWeight), ON).to.equal(700);
    expect(style('2026-12-16').backgroundColor, ON).to.not.equal(style('2026-12-14').backgroundColor);
    host.setAttribute('data-vera-look', 'none');
    expect(style('2026-12-10').textDecorationLine, ON).to.equal('none');
  });

  it('several months: side by side or wrapped, the buttons on the names\' line, focus kept across them, axe finds nothing', async () => {
    const host = await mount('<vera-calendar aria-label="Trip" value="2026-12-31" months="2" week-numbers></vera-calendar>');
    const box = (node) => node.getBoundingClientRect();
    const [first, second] = [...host.querySelectorAll('table')];
    expect(Math.abs(box(first).top - box(second).top) < 1, `${ON}: side by side`).to.equal(true);
    const next = box($('[data-vera-part="next"]'));
    const name = box(second.caption);
    expect(next.top >= name.top - 1 && next.bottom <= name.bottom + 1, `${ON}: the button is on the name's line`).to.equal(true);
    expect(document.elementFromPoint((next.left + next.right) / 2, (next.top + next.bottom) / 2) === $('[data-vera-part="next"]'), `${ON}: and nothing lies over it`).to.equal(true);
    expect(await violations(), ON).to.deep.equal([]);
    cell('2026-12-31').focus();
    await press('ArrowRight');
    expect(focused(), ON).to.equal('2027-01-01');
    await press('PageDown');
    expect(focused(), ON).to.equal('2027-02-01');
    fixture.style.inlineSize = `${box(first).width + 10}px`;
    await settle();
    const [one, two] = [...host.querySelectorAll('table')];
    expect(box(two).top >= box(one).bottom, `${ON}: no room, so one under the other`).to.equal(true);
  });

  it('month and year menus: 24px or more, focus stays in them, one month shows no second title, axe finds nothing', async () => {
    const host = await mount('<form><vera-calendar aria-label="Birthday" month="1990-06" min="1926-01-01" max="2026-12-31" month-menus></vera-calendar></form>');
    const menu = $('[data-vera-part="month-menu"]');
    for (const select of host.querySelectorAll('select')) expect(select.getBoundingClientRect().height, `${ON}: ${select.dataset.veraPart}`).to.be.at.least(24);
    expect(getComputedStyle($('caption')).display, ON).to.equal('none');
    expect($('[data-vera-part="heading"]').getBoundingClientRect().width <= 1, `${ON}: the title is for the ear`).to.equal(true);
    expect(await violations(), ON).to.deep.equal([]);
    menu.focus();
    menu.value = [...menu.options].at(-1).value;
    menu.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(document.activeElement === menu, `${ON}: focus stays`).to.equal(true);
    expect($('[data-vera-part="heading"]').textContent, ON).to.equal('December 1990');
    $('form').reset();
    await settle();
    expect(menu.selectedOptions[0].textContent, `${ON}: a reset leaves them on the month shown`).to.equal('December');
  });

  it('server markup is adopted: the same nodes, nothing said, and the reader\'s today added after', async () => {
    const now = new Date();
    const pad = (number) => String(number).padStart(2, '0');
    const month = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const today = `${month}-${pad(now.getDate())}`;
    /** What a server sends: a client's own render, with the mark a server never writes taken out. */
    await mount(`<vera-calendar month="${month}"></vera-calendar>`);
    expect(cell(today).getAttribute('aria-current'), `${ON}: CONTROL, a client marks today`).to.equal('date');
    cell(today).removeAttribute('aria-current');
    const served = $('vera-calendar').innerHTML.replace(/<!--.*?-->/g, '');
    fixture.remove();
    const said = [];
    const { warn, error } = console;
    console.warn = console.error = (...args) => said.push(args.map(String).join(' '));
    try {
      fixture = document.createElement('div');
      fixture.lang = 'en-US';
      fixture.innerHTML = `<vera-calendar month="${month}">${served}</vera-calendar>`;
      const table = $('table');
      const day = cell(today);
      document.body.append(fixture);
      flush();
      await settle();
      expect($('table') === table, `${ON}: the table kept`).to.equal(true);
      expect(cell(today) === day, `${ON}: the day kept`).to.equal(true);
      expect(day.getAttribute('aria-current'), ON).to.equal('date');
    } finally {
      Object.assign(console, { warn, error });
    }
    expect(said, ON).to.deep.equal([]);
  });

  it('a live heading, the one label on the host, and axe finds nothing (CONTROL: it reports a button with no name)', async () => {
    const host = await mount('<vera-calendar aria-label="Departure" value="2026-12-16" min="2026-12-05"></vera-calendar>');
    expect(host.getAttribute('role'), ON).to.equal('group');
    expect($('table').getAttribute('aria-label'), ON).to.equal($('[data-vera-part="heading"]').textContent);
    expect(await violations(), ON).to.deep.equal([]);
    const next = $('[data-vera-part="next"]');
    next.removeAttribute('aria-label');
    next.textContent = '';
    expect(await violations(), `${ON}: CONTROL`).to.include('button-name');
  });
});

it('calendar: what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
  for (const [markup, selector] of [
    ['<vera-calendar value="2026-12-02"></vera-calendar>', 'vera-calendar'],
  ]) {
    const box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = markup;
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    const node = box.querySelector(selector);
    expect(getComputedStyle(node).display, `${ON}: CONTROL, ${selector}`).to.not.equal('none');
    node.hidden = true;
    expect(getComputedStyle(node).display, `${ON}: ${selector}`).to.equal('none');
    box.remove();
  }
});

it('calendar: a name given as a property is sent, changed and taken off (CONTROL: the attribute)', async () => {
  const form = document.body.appendChild(document.createElement('form'));
  try {
    const sent = () => JSON.stringify([...new FormData(form)]);
    const entry = (name) => JSON.stringify(name === null ? [] : [[name, '2026-12-02']]);
    form.innerHTML = '<vera-calendar name="attribute" value="2026-12-02"></vera-calendar>';
    expect(sent(), `${ON}: CONTROL`).to.equal(entry('attribute'));
    const host = document.createElement('vera-calendar');
    host.name = 'when';
    host.value = '2026-12-02';
    form.replaceChildren(host);
    expect(sent(), `${ON}: as it connects`).to.equal(entry('when'));
    for (const none of [null, undefined]) {
      host.name = 'until';
      await until(() => sent() === entry('until'), () => `the new name: ${sent()}`, 4000);
      host.name = none;
      await until(() => sent() === entry(null), () => `no entry at ${none}: ${sent()}`, 4000);
    }
  } finally {
    form.remove();
  }
});

/** An icon with its mark on the left: where the mark is painted says whether the icon is turned. */
const icon = () => {
  const holder = document.createElement('div');
  holder.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor"><rect width="3" height="12"/></svg>';
  return holder.firstElementChild;
};
it("a page's icon is turned right to left, and a rule of the page's undoes it (CONTROL: left to right it is as drawn)", async () => {
  for (const [dir, rule, expected] of [['ltr', '', 'left'], ['rtl', '', 'right'], ['rtl', 'vera-calendar [data-vera-part="icon"] { scale: none }', 'left']]) {
    const host = await mount(`<style>${rule}</style><div dir="${dir}"><vera-calendar month="2026-12"></vera-calendar></div>`);
    for (const [name, part] of [['previousIcon', 'previous'], ['nextIcon', 'next']]) {
      const svg = icon();
      host[name] = svg;
      await until(() => svg.isConnected, 'the icon is drawn', 3000);
      const [whole, mark, button] = [svg, svg.querySelector('rect'), $(`[data-vera-part="${part}"]`)].map((node) => node.getBoundingClientRect());
      expect(whole.width, `${ON}: CONTROL, it has a size`).to.equal(12);
      expect(mark.left + mark.width / 2 < whole.left + whole.width / 2 ? 'left' : 'right', `${ON}, ${dir}, ${part}, ${rule}`).to.equal(expected);
      expect(Math.abs(whole.left + whole.width / 2 - button.left - button.width / 2) <= 1, `${ON}: in the middle of its button`).to.equal(true);
      expect(Math.abs(whole.top + whole.height / 2 - button.top - button.height / 2), `${ON}: and not over it, on the line of the letters`).to.be.at.most(0.5);
    }
    fixture.remove();
  }
});

it("a page's icon of a drawing and a word has them side by side, on one line (CONTROL: in a grid they stack)", async () => {
  const host = await mount('<vera-calendar month="2026-12"></vera-calendar>');
  const svg = icon();
  const word = document.createElement('b');
  word.textContent = 'x';
  host.previousIcon = html`${svg}${word}`;
  await until(() => svg.isConnected && word.isConnected, 'the icon is drawn', 3000);
  const stacked = () => word.getBoundingClientRect().left < svg.getBoundingClientRect().right;
  expect(stacked(), ON).to.equal(false);
  expect(word.getBoundingClientRect().bottom >= svg.getBoundingClientRect().bottom, `${ON}: the drawing stands on the word's line`).to.equal(true);
  $('[data-vera-part="icon"]').style.display = 'inline-grid';
  expect(stacked(), `${ON}: CONTROL`).to.equal(true);
});

it("a page's icon in currentColor has the color of a button's text in forced colors", async () => {
  const host = await mount('<vera-calendar month="2026-12" style="color:rgb(200, 0, 0)"></vera-calendar>');
  const svg = icon();
  host.previousIcon = svg;
  await until(() => svg.isConnected, 'the icon is drawn', 3000);
  const painted = () => getComputedStyle(svg.querySelector('rect')).fill;
  expect(painted(), `${ON}: CONTROL, the page's color`).to.equal('rgb(200, 0, 0)');
  await emulateMedia({ forcedColors: 'active' });
  try {
    const emulated = matchMedia('(forced-colors: active)').matches;
    /** Firefox and WebKit may emulate none, and then there is nothing to read; Chromium does, or this row reads nothing anywhere. */
    if (ENGINE.name === 'Chromium') expect(emulated, `${ON}: CONTROL`).to.equal(true);
    /** WebKit says yes to the query and forces no color: it does not know `forced-color-adjust` either. */
    if (!emulated || !CSS.supports('forced-color-adjust', 'none')) return;
    const probe = fixture.appendChild(document.createElement('i'));
    probe.style.cssText = 'forced-color-adjust:none;color:ButtonText';
    expect(painted(), ON).to.equal(getComputedStyle(probe).color);
  } finally {
    await emulateMedia({ forcedColors: 'none' });
  }
});
