/**
 * **`<vera-scheduler>` in the three engines: what jsdom cannot answer.** The platform's own drag from one day to another and from a list outside, a press on a
 * link in a day of the month beside, seven columns of one width, a full day that scrolls and keeps its week's height, one tab stop by real Tab keys, the sheet
 * without the look, and axe-core with its control.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '@vera-components/scheduler';
import { until } from './until.js';
import { ON } from './engine.js';

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const event = (name) => `<li><a href="#${name}">${name}</a></li>`;
const day = (date, events) => `<li data-day="${date}"><h3>${date}</h3><ul>${events}</ul></li>`;
const DAYS = day('2026-12-03', event('a') + event('b')) + day('2026-12-08', event('c')) + day('2027-01-01', event('z'));

let holder;
let host;
let heard;
const mount = async (days = DAYS, own = 'movable selectable', width = '760px') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.style.cssText = `position:fixed;inset:0 auto auto 0;inline-size:${width};background:white;color:black;color-scheme:light`;
  holder.innerHTML = `<button id="before">Before</button><vera-scheduler date="2026-12-03" today="2026-12-03" first-day="sun" lang="en" ${own}><ol>${days}</ol></vera-scheduler><button id="after">After</button><span id="outside" draggable="true">Outside</span>`;
  host = holder.querySelector('vera-scheduler');
  heard = [];
  for (const type of ['schedulermove', 'schedulerdrop', 'schedulerrange', 'schedulerselect']) host.addEventListener(type, ({ detail }) => heard.push([type, detail.to?.day ?? detail.to ?? detail.start?.day, detail.reason ?? detail.data]));
  await frame();
};
afterEach(async () => {
  await sendMouse({ type: 'up' });
  holder.remove();
});
const item = (date) => host.querySelector(`li[data-day="${date}"]`);
const link = (name) => host.querySelector(`a[href="#${name}"]`);
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + Math.min(box.width / 2, 12)), Math.round(box.top + box.height / 2)];
};
const drag = async (from, to) => {
  const [x, y] = center(to);
  const [left, top] = center(from);
  await sendMouse({ type: 'move', position: [left, top] });
  await sendMouse({ type: 'down' });
  for (const part of [0.1, 0.3, 0.7, 1]) {
    await sendMouse({ type: 'move', position: [Math.round(left + (x - left) * part), Math.round(top + (y - top) * part)] });
    await frame();
  }
  /** A driven mouse's `dragover` comes with its next move in Chromium, and WebKit drops only after some at the place. */
  for (let i = 0; i < 8; i++) {
    await sendMouse({ type: 'move', position: [x + (i % 2) * 4, y] });
    await frame();
  }
};

describe('vera-scheduler', () => {
  it('a drag asks for the day under it and moves nothing; a closed day takes none (CONTROL: the other did)', async () => {
    await mount();
    await drag(link('a'), item('2026-12-16'));
    await until(() => item('2026-12-16').hasAttribute('data-vera-drop'), `${ON}: the day is marked`, 2000);
    await sendMouse({ type: 'up' });
    await until(() => heard.length > 0, `${ON}: asked`, 2000);
    expect(heard, ON).to.deep.equal([['schedulermove', '2026-12-16', 'pointer']]);
    expect([item('2026-12-03').contains(link('a')), host.querySelectorAll('[data-vera-drop],[draggable]').length], ON).to.deep.equal([true, 0]);
    host.unavailable = (date) => date === '2026-12-16';
    await frame();
    await drag(link('a'), item('2026-12-16'));
    expect(item('2026-12-16').hasAttribute('data-vera-drop'), ON).to.equal(false);
    await sendMouse({ type: 'up' });
    await frame();
    expect(heard.length, ON).to.equal(1);
  });

  it('a drag from outside is taken with takeDrag (CONTROL: without it nothing is marked)', async () => {
    await mount();
    const outside = holder.querySelector('#outside');
    const start = (drop) => {
      drop.dataTransfer.setData('text/plain', 'x');
      host.takeDrag(drop, 'mine');
    };
    outside.addEventListener('dragstart', (drop) => drop.dataTransfer.setData('text/plain', 'x'), { once: true });
    await drag(outside, item('2026-12-16'));
    expect(host.querySelector('[data-vera-drop]'), ON).to.equal(null);
    await sendMouse({ type: 'up' });
    await frame();
    outside.addEventListener('dragstart', start);
    await drag(outside, item('2026-12-16'));
    await until(() => item('2026-12-16').hasAttribute('data-vera-drop'), `${ON}: the day is marked`, 2000);
    await sendMouse({ type: 'up' });
    await until(() => heard.length > 0, `${ON}: dropped`, 2000);
    expect(heard, ON).to.deep.equal([['schedulerdrop', '2026-12-16', 'mine']]);
  });

  it('a press on a link in a day of the month beside is its click, and the month stays', async () => {
    await mount();
    let clicked = 0;
    link('z').addEventListener('click', (click) => (click.preventDefault(), clicked++));
    await sendMouse({ type: 'click', position: center(link('z')) });
    await frame();
    expect([clicked, host.date, heard], ON).to.deep.equal([1, '2026-12-03', []]);
  });

  it('a press on the empty part of a day chooses it', async () => {
    await mount();
    const box = item('2026-12-08').getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.bottom - 8)] });
    expect(heard, ON).to.deep.equal([['schedulerselect', '2026-12-08', 'pointer']]);
  });

  it('seven columns of one width under their names; a day with forty events is as high as its week, and scrolls', async () => {
    await mount(day('2026-12-03', Array.from({ length: 40 }, (_, i) => event(`e${i}`)).join('')));
    const boxes = [...host.querySelectorAll('ol > li')].map((each) => each.getBoundingClientRect());
    expect(new Set(boxes.map(({ left }) => Math.round(left))).size, ON).to.equal(7);
    expect(Math.max(...boxes.map(({ height }) => height)) - Math.min(...boxes.map(({ height }) => height)) < 1.5, ON).to.equal(true);
    expect(Math.max(...boxes.map(({ width }) => width)) - Math.min(...boxes.map(({ width }) => width)) < 1.5, ON).to.equal(true);
    const list = item('2026-12-03').querySelector('ul');
    expect(list.scrollHeight > list.clientHeight + 100, ON).to.equal(true);
    const names = [...host.querySelectorAll('[data-vera-part="weekdays"] > span')].map((each) => Math.round(each.getBoundingClientRect().left));
    expect(names.every((left, i) => Math.abs(left - boxes[i].left) < 4), `${ON} ${names}`).to.equal(true);
  });

  it('Tab stops once, also with a day that scrolls, and goes on after the calendar', async () => {
    await mount(day('2026-12-03', Array.from({ length: 40 }, (_, i) => event(`e${i}`)).join('')));
    holder.querySelector('#before').focus();
    /** Safari's Tab leaves links out, and buttons and days are none. */
    const seen = [];
    for (let i = 0; i < 2; i++) {
      await sendKeys({ press: 'Tab' });
      seen.push(document.activeElement.dataset.day ?? document.activeElement.id);
    }
    expect(seen, ON).to.deep.equal(['2026-12-03', 'after']);
  });

  it('an agenda shows the days of the page alone; without the look the month is still a grid of seven', async () => {
    await mount(DAYS, 'view="agenda"');
    const visible = () => [...host.querySelectorAll('ol > li')].filter((each) => each.getBoundingClientRect().height > 0).map((each) => each.dataset.day);
    expect(visible(), ON).to.deep.equal(['2026-12-03', '2026-12-08']);
    holder.remove();
    await mount(DAYS, 'data-vera-look="none"');
    expect(visible().length, ON).to.equal(35);
    expect(getComputedStyle(host.querySelector('ol')).gridTemplateColumns.split(' ').length, ON).to.equal(7);
  });

  it('axe finds nothing in a month and in an agenda (CONTROL: a link with no name is found)', async () => {
    for (const own of ['movable selectable', 'view="agenda"']) {
      await mount(DAYS, own);
      const found = async () => (await window.axe.run(host, { rules: { region: { enabled: false } } })).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 160)}`);
      expect(await found(), `${ON} ${own}`).to.deep.equal([]);
      link('a').textContent = '';
      expect((await found()).some((id) => id.startsWith('link-name')), ON).to.equal(true);
      holder.remove();
    }
  });
});
