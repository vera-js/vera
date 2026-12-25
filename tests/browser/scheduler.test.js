/**
 * **`<vera-scheduler>` in the three engines: what jsdom cannot answer.** The platform's own drag from one day to another and from a list outside, a press on a
 * link in a day of the month beside, seven columns of one width, a full day that scrolls and keeps its week's height, one tab stop by real Tab keys, the sheet
 * without the look, and axe-core with its control.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '@vera-components/scheduler';
import { day as oneDay, week } from '@vera-components/scheduler/week';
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
  holder.innerHTML = `<span id="outside" draggable="true">Outside</span><button id="before">Before</button><vera-scheduler date="2026-12-03" today="2026-12-03" first-day="sun" lang="en" ${own}><ol>${days}</ol></vera-scheduler><button id="after">After</button>`;
  host = holder.querySelector('vera-scheduler');
  heard = [];
  for (const type of ['schedulermove', 'schedulerpick', 'schedulerdrop', 'schedulerrange', 'schedulerselect']) host.addEventListener(type, ({ detail }) => heard.push([type, detail.to?.day ?? detail.to ?? detail.start?.day, detail.reason ?? detail.data]));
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

  it('an event that is no link is dragged twice in a row (WebKit says the press after a drag as a pointermove)', async () => {
    await mount(day('2026-12-03', '<li><b id="plain">Plain</b></li>') + day('2026-12-08', event('c')));
    for (const [count, to] of [[1, '2026-12-16'], [2, '2026-12-17']]) {
      await drag(host.querySelector('#plain'), item(to));
      await sendMouse({ type: 'up' });
      await until(() => heard.length === count, `${ON}: drag ${count} asked, ${JSON.stringify(heard)}`, 2000);
    }
    expect(heard, ON).to.deep.equal([['schedulermove', '2026-12-16', 'pointer'], ['schedulermove', '2026-12-17', 'pointer']]);
    expect(host.querySelectorAll('[draggable]').length, ON).to.equal(0);
  });

  it('right after a drag, a pull at an end edge does not move the event (CONTROL: a pull at its middle does)', async () => {
    await mount(day('2026-12-03', '<li><b id="plain">Plain</b></li>'), 'movable resizable');
    const plain = host.querySelector('#plain');
    const again = async () => {
      heard.length = 0;
      await drag(plain, item('2026-12-16'));
      await sendMouse({ type: 'up' });
      await until(() => heard.length === 1, `${ON}: CONTROL, a drag before it, ${JSON.stringify(heard)}`, 2000);
    };
    await again();
    const { right, top, height } = plain.closest('li').getBoundingClientRect();
    await drag({ getBoundingClientRect: () => ({ left: right - 3, top, width: 0, height }) }, item('2026-12-17'));
    expect(host.querySelectorAll('[draggable]').length, ON).to.equal(0);
    await sendMouse({ type: 'up' });
    await frame();
    expect(heard, `${ON}: it is not moved`).to.deep.equal([['schedulermove', '2026-12-16', 'pointer']]);
    await again();
    await drag(plain, item('2026-12-17'));
    await sendMouse({ type: 'up' });
    await until(() => heard.length === 2, `${ON}: CONTROL, by its middle`, 2000);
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

  /** The engines' own touches cannot be driven here, so these are events with their fields: a real finger was read on a phone. */
  const finger = (type, node, [x, y]) => {
    const said = new Event(type, { bubbles: true, cancelable: true, composed: true });
    const touch = { clientX: x, clientY: y };
    Object.assign(said, { touches: type === 'touchend' ? [] : [touch], changedTouches: [touch] });
    node.dispatchEvent(said);
    return said.defaultPrevented;
  };
  it('a finger that holds an event takes it to the day under it, and one from a list outside does (CONTROL: one that moves first takes none)', async () => {
    await mount();
    const outside = holder.querySelector('#outside');
    outside.addEventListener('touchstart', (start) => host.takeDrag(start, 'mine'));
    const lifted = () => holder.querySelectorAll('[data-vera-lifted]').length;
    const a = link('a');
    const [x, y] = center(a);
    finger('touchstart', a, [x, y]);
    finger('touchmove', a, [x, y + 12]);
    const other = link('c');
    /** Its own clock is the control's: what was given up is not lifted by the time another is. */
    finger('touchcancel', a, [x, y]);
    finger('touchstart', other, center(other));
    await until(() => lifted() > 0, `${ON}: CONTROL, one is lifted`, 2000);
    expect([a, other].map((node) => node.closest('li').hasAttribute('data-vera-lifted')), ON).to.deep.equal([false, true]);
    finger('touchcancel', other, center(other));
    for (const [node, day] of [[a, '2026-12-16'], [outside, '2026-12-17']]) {
      finger('touchstart', node, center(node));
      await until(() => lifted() === 1, `${ON}: lifted, for ${day}`, 2000);
      expect(finger('touchmove', node, center(item(day))), `${ON}: the page does not scroll`).to.equal(true);
      expect([...host.querySelectorAll('[data-vera-drop]')].map((each) => each.dataset.day), ON).to.deep.equal([day]);
      expect(finger('touchend', node, center(item(day))), `${ON}: its click is none`).to.equal(true);
    }
    expect(heard, ON).to.deep.equal([['schedulermove', '2026-12-16', 'pointer'], ['schedulerdrop', '2026-12-17', 'mine']]);
    expect(holder.querySelectorAll('[data-vera-lifted],[data-vera-drop]').length, ON).to.equal(0);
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

  it('buttons of the page straight in a month are as wide as in an agenda (CONTROL: the list is as wide as the calendar)', async () => {
    await mount();
    host.insertAdjacentHTML('afterbegin', '<button data-vera-part="previous">Earlier</button><button data-vera-part="next">Later</button><a href="#today" data-vera-part="today">Today</a><button>Print</button>');
    await frame();
    const widths = () => [...host.querySelectorAll(':scope > :is(button, a)')].map((node) => Math.round(node.getBoundingClientRect().width));
    const month = widths();
    expect(host.querySelector('ol').getBoundingClientRect().width, `${ON}: the list`).to.be.above(700);
    host.setAttribute('view', 'agenda');
    await until(() => getComputedStyle(host).display === 'block', `${ON}: the agenda`, 2000);
    expect(month.length, ON).to.equal(4);
    expect(month, ON).to.deep.equal(widths());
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

  it('a bar over three days is in one line, over days that scroll, and a press on its third day is its own; a drop there is on that day', async () => {
    const many = Array.from({ length: 20 }, (_, i) => event(`e${i}`)).join('');
    await mount(day('2026-12-01', '<li data-end="2026-12-03"><a href="#bar">bar</a></li>' + many) + day('2026-12-02', many.replaceAll('#e', '#f')));
    const bar = link('bar').parentElement.getBoundingClientRect();
    const third = item('2026-12-03').getBoundingClientRect();
    expect([Math.abs(bar.left - item('2026-12-01').getBoundingClientRect().left) < 2.5, Math.abs(bar.right - third.right) < 2.5], ON).to.deep.equal([true, true]);
    const list = item('2026-12-02').querySelector('ul');
    expect(list.getBoundingClientRect().top >= bar.bottom - 1, ON).to.equal(true);
    list.scrollTop = 60;
    const point = [Math.round(third.left + 20), Math.round(bar.top + bar.height / 2)];
    expect(document.elementFromPoint(...point).closest('li').contains(link('bar')), ON).to.equal(true);
    await drag(link('e1'), { getBoundingClientRect: () => ({ left: point[0] - 5, top: point[1] - 5, width: 10, height: 10 }) });
    await until(() => item('2026-12-03').hasAttribute('data-vera-drop'), `${ON}: the third day is marked`, 2000);
    await sendMouse({ type: 'up' });
  });

  it('under three bars an event of the day is still there to press', async () => {
    const bars = ['x', 'y', 'z1'].map((name) => `<li data-end="2026-12-05"><a href="#${name}">${name}</a></li>`).join('');
    await mount(day('2026-12-03', bars + event('single')));
    const { left, top, height, width } = link('single').parentElement.getBoundingClientRect();
    expect(item('2026-12-03').querySelector('ul').clientHeight >= 24, ON).to.equal(true);
    expect(document.elementFromPoint(left + Math.min(8, width / 2), top + height / 2).closest('li') === link('single').parentElement, ON).to.equal(true);
  });

  const timed = (name, start, end) => `<li data-start="${start}" data-end="${end}"><a href="#${name}">${name}</a></li>`;
  const hours = async (days, own = 'movable selectable') => {
    await mount(days, own);
    host.views = { week, oneDay };
    host.view = 'week';
    await frame();
  };

  it('a week with hours: two at one time share the width, an event is as high as it is long, and whole days stay on top', async () => {
    await hours(day('2026-12-03', timed('a', '09:00', '10:00') + timed('b', '09:30', '11:30') + event('whole')));
    const box = (name) => link(name).parentElement.getBoundingClientRect();
    expect([Math.round(box('b').height / box('a').height), Math.abs(box('a').right - box('b').left) < 1.5, Math.abs(box('a').width - box('b').width) < 1.5], ON).to.deep.equal([2, true, true]);
    const list = host.querySelector('ol');
    expect(list.scrollTop > 100, `${ON}: it opens at eight`).to.equal(true);
    const top = box('whole').top;
    list.scrollTop += 200;
    await frame();
    expect(Math.abs(box('whole').top - top) < 1, ON).to.equal(true);
    host.view = 'month';
    await frame();
    expect([host.querySelector('[data-vera-own="hours"], [data-vera-timed]'), link('a').parentElement.getAttribute('style'), list.getAttribute('style')], ON).to.deep.equal([null, null, null]);
  });

  it('a press and a drag give a time, with its box under the pointer (CONTROL: the strip gives none)', async () => {
    await hours(day('2026-12-03', timed('a', '09:00', '10:00')));
    const list = host.querySelector('ol');
    const ten = () => list.querySelector('[data-vera-own="hours"]').children[11].getBoundingClientRect();
    const { left, width } = item('2026-12-04').getBoundingClientRect();
    const picked = [];
    host.addEventListener('schedulerselect', ({ detail }) => picked.push([detail.start.day, detail.start.time]));
    await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(ten().top + ten().height * 0.75)] });
    await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(list.getBoundingClientRect().top + 8)] });
    expect(picked, ON).to.deep.equal([['2026-12-04', '10:30'], ['2026-12-04', null]]);
    let to;
    host.addEventListener('schedulermove', ({ detail }) => (to = detail.to));
    const target = { getBoundingClientRect: () => ({ left: left + 20, top: ten().top, width: 10, height: 10 }) };
    await drag(link('a'), target);
    await until(() => host.querySelector('[data-vera-part="place"]') !== null, `${ON}: the place`, 2000);
    expect(Math.abs(host.querySelector('[data-vera-part="place"]').getBoundingClientRect().top - ten().top) < 1.5, ON).to.equal(true);
    await sendMouse({ type: 'up' });
    await until(() => to !== undefined, `${ON}: asked`, 2000);
    expect(to, ON).to.deep.equal({ day: '2026-12-04', time: '10:00', lane: null });
  });

  it('an event taken by its middle is put where its start goes', async () => {
    await hours(day('2026-12-03', timed('a', '09:00', '11:00')));
    const noon = host.querySelector('[data-vera-own="hours"]').children[13].getBoundingClientRect();
    const { left } = item('2026-12-04').getBoundingClientRect();
    let to;
    host.addEventListener('schedulermove', ({ detail }) => (to = detail.to));
    await drag(link('a').parentElement, { getBoundingClientRect: () => ({ left: left + 20, top: noon.top, width: 10, height: 12 }) });
    await until(() => host.querySelector('[data-vera-part="place"]') !== null, `${ON}: the place`, 2000);
    await sendMouse({ type: 'up' });
    await until(() => to !== undefined, `${ON}: asked`, 2000);
    expect(to, ON).to.deep.equal({ day: '2026-12-04', time: '11:00', lane: null });
  });

  it('a long event taken by its lower end while its start would be out of sight is put by its start all the same', async () => {
    await hours(day('2026-12-03', timed('a', '09:00', '17:00')));
    const list = host.querySelector('ol');
    const cell = (hour) => list.querySelector('[data-vera-own="hours"]').children[hour + 1].getBoundingClientRect();
    list.scrollTop += cell(14).top - list.querySelector('[data-vera-own="hours"]').firstElementChild.getBoundingClientRect().bottom;
    let to;
    host.addEventListener('schedulermove', ({ detail }) => (to = detail.to));
    const { left } = item('2026-12-04').getBoundingClientRect();
    const at = (x, top) => ({ getBoundingClientRect: () => ({ left: x, top, width: 10, height: 10 }) });
    await drag(at(item('2026-12-03').getBoundingClientRect().left + 20, cell(16).top), at(left + 20, cell(17).top));
    await until(() => host.querySelector('[data-vera-part="place"]') !== null, `${ON}: the place`, 2000);
    await sendMouse({ type: 'up' });
    await until(() => to !== undefined, `${ON}: asked`, 2000);
    expect(to, ON).to.deep.equal({ day: '2026-12-04', time: '10:00', lane: null });
  });

  it('a button in an event longer than what is shown comes clear of the strip', async () => {
    await hours(day('2026-12-03', '<li><button id="whole">whole</button></li><li data-start="04:00" data-end="23:00"><button id="timed">timed</button></li>'));
    const list = host.querySelector('ol');
    const at = holder.querySelector('#timed');
    const strip = () => list.querySelector('[data-vera-own="hours"]').firstElementChild.getBoundingClientRect().bottom;
    holder.querySelector('#whole').focus();
    list.scrollTop += at.getBoundingClientRect().top - strip() + 100;
    expect(at.getBoundingClientRect().top < strip() - 50 && at.parentElement.getBoundingClientRect().bottom > list.getBoundingClientRect().bottom, `${ON}: CONTROL`).to.equal(true);
    await sendKeys({ press: 'Tab' });
    await frame();
    expect(at.getBoundingClientRect().top >= strip() - 1, ON).to.equal(true);
  });

  it('a box from the empty part of a day picks what it lies over and is no choice of a day; Escape gives it up (CONTROL: a press is a choice)', async () => {
    await mount(DAYS, 'movable multiple selectable');
    const picked = () => [...host.querySelectorAll('li[data-vera-picked] > a')].map((each) => each.textContent);
    const from = item('2026-12-02').getBoundingClientRect();
    const to = item('2026-12-08').getBoundingClientRect();
    const start = [Math.round(from.left + from.width / 2), Math.round(from.bottom - 6)];
    const end = [Math.round(to.right - 6), Math.round(to.bottom - 6)];
    const draw = async () => {
      await sendMouse({ type: 'move', position: start });
      await sendMouse({ type: 'down' });
      await sendMouse({ type: 'move', position: [start[0] - 10, start[1] + 10] });
      await sendMouse({ type: 'move', position: end });
      await frame();
    };
    await draw();
    expect([host.querySelector('[data-vera-part="box"]') !== null, picked(), getSelection().isCollapsed], ON).to.deep.equal([true, ['c'], true]);
    await sendKeys({ press: 'Escape' });
    await sendMouse({ type: 'up' });
    await frame();
    expect([picked(), heard, host.querySelector('[data-vera-part="box"]')], ON).to.deep.equal([[], [], null]);
    await draw();
    link('c').parentElement.replaceWith(link('c').parentElement.cloneNode(true));
    await frame();
    await sendMouse({ type: 'move', position: [end[0] - 2, end[1]] });
    expect([host.querySelector('[data-vera-part="box"]'), heard], `${ON}: rendered anew under the box`).to.deep.equal([null, []]);
    await sendMouse({ type: 'up' });
    for (const each of host.querySelectorAll('[data-vera-picked]')) each.removeAttribute('data-vera-picked');
    for (const each of host.querySelectorAll('[data-vera-part="picked"]')) each.remove();
    await draw();
    await sendMouse({ type: 'up' });
    await frame();
    expect(heard.map(([type]) => type), ON).to.deep.equal(['schedulerpick']);
    await sendMouse({ type: 'click', position: start });
    await frame();
    expect([picked(), heard.map(([type]) => type)], `${ON}: lets go`).to.deep.equal([[], ['schedulerpick', 'schedulerpick']]);
    await sendMouse({ type: 'click', position: start });
    await frame();
    expect(heard.at(-1)[0], ON).to.equal('schedulerselect');
  });

  it('a drag of a picked event takes them all, the held one first', async () => {
    await mount(DAYS, 'movable multiple selectable');
    host.pick(['a', 'b', 'c'].map((name) => link(name).parentElement));
    let items;
    host.addEventListener('schedulermove', ({ detail }) => (items = detail.items.map((each) => each.querySelector('a').textContent)));
    await drag(link('b'), item('2026-12-16'));
    await sendMouse({ type: 'up' });
    await until(() => items !== undefined, `${ON}: asked`, 2000);
    expect(items, ON).to.deep.equal(['b', 'a', 'c']);
  });

  it('an end edge dragged: to a time in the week, to a day in the month, and it is no move and no press (CONTROL: the middle of the event is a move); Escape gives it up', async () => {
    const ends = [];
    const resize = async ([x, y], to, up = true) => {
      await sendMouse({ type: 'move', position: [x, y] });
      await sendMouse({ type: 'down' });
      await sendMouse({ type: 'move', position: [x + 2, y + 2] });
      await sendMouse({ type: 'move', position: to });
      await frame();
      if (up) await sendMouse({ type: 'up' });
      await frame();
    };
    const note = () => {
      ends.length = 0;
      host.addEventListener('schedulerresize', ({ detail: { was, end, reason } }) => ends.push([`${was.day} ${was.time}`, `${end.day} ${end.time}`, reason]));
      host.addEventListener('click', () => ends.push('click'));
    };
    await hours(day('2026-12-03', timed('a', '09:00', '10:00')), 'movable resizable selectable');
    note();
    const cell = (hour) => host.querySelector('[data-vera-own="hours"]').children[hour + 1].getBoundingClientRect();
    const box = link('a').parentElement.getBoundingClientRect();
    const x = Math.round(box.left + box.width / 2);
    await resize([x, Math.round(box.bottom - 3)], [x, Math.round(cell(11).top + 5)], false);
    const spot = host.querySelector('[data-vera-part="place"]').getBoundingClientRect();
    expect([Math.abs(spot.top - box.top) < 2, Math.abs(spot.bottom - (cell(11).top + cell(11).height / 2)) < 2], `${ON}: drawn`).to.deep.equal([true, true]);
    await sendMouse({ type: 'up' });
    await frame();
    expect([ends, heard], ON).to.deep.equal([[['2026-12-03 10:00', '2026-12-03 11:30', 'pointer']], []]);
    await resize([x, Math.round(box.bottom - 3)], [x, Math.round(cell(11).top + 5)], false);
    await sendKeys({ press: 'Escape' });
    await sendMouse({ type: 'up' });
    await frame();
    expect([ends.length, host.querySelector('[data-vera-part="place"]')], `${ON}: given up`).to.deep.equal([1, null]);
    holder.remove();

    await mount(DAYS, 'movable resizable');
    note();
    const whole = link('a').parentElement.getBoundingClientRect();
    const to = item('2026-12-05').getBoundingClientRect();
    await resize([Math.round(whole.right - 3), Math.round(whole.top + whole.height / 2)], [Math.round(to.left + 20), Math.round(to.bottom - 10)]);
    expect([ends, heard, host.querySelectorAll('[data-vera-drop]').length], `${ON}: a day`).to.deep.equal([[['2026-12-03 null', '2026-12-05 null', 'pointer']], [], 0]);
    await sendMouse({ type: 'click', position: [Math.round(whole.right - 3), Math.round(whole.top + whole.height / 2)] });
    await frame();
    expect([ends.splice(1), location.hash], `${ON}: a press there is one on the event, once`).to.deep.equal([['click'], '#a']);
    history.replaceState(null, '', location.pathname + location.search);
    host.view = 'agenda';
    await frame();
    const row = link('a').parentElement.getBoundingClientRect();
    await resize([Math.round(row.right - 3), Math.round(row.top + row.height / 2)], [Math.round(row.right - 3), Math.round(row.bottom + 40)]);
    expect(ends.length, `${ON}: an agenda has no edge`).to.equal(1);
    host.view = 'month';
    await frame();
    await drag(link('a'), item('2026-12-16'));
    await sendMouse({ type: 'up' });
    await until(() => heard.length > 0, `${ON}: moved`, 2000);
    expect([heard[0][0], ends.length], ON).to.deep.equal(['schedulermove', 1]);
  });

  it('the list scrolls while an event is dragged near its lower edge', async () => {
    await hours(day('2026-12-03', timed('a', '09:00', '10:00')));
    const list = host.querySelector('ol');
    const was = list.scrollTop;
    const { left, bottom } = item('2026-12-04').getBoundingClientRect();
    await drag(link('a'), { getBoundingClientRect: () => ({ left: left + 20, top: Math.min(bottom, list.getBoundingClientRect().bottom) - 12, width: 10, height: 10 }) });
    await until(() => list.scrollTop > was + 20, `${ON}: it scrolls`, 2000);
    await sendMouse({ type: 'up' });
  });

  it('the list scrolls while an end is held near its lower edge, and stops when it is let go', async () => {
    await hours(day('2026-12-03', timed('a', '09:00', '10:00')), 'resizable');
    const list = host.querySelector('ol');
    /** As a page's reset has it on everything. */
    list.style.scrollBehavior = 'smooth';
    const box = link('a').parentElement.getBoundingClientRect();
    const x = Math.round(box.left + box.width / 2);
    const was = list.scrollTop;
    await sendMouse({ type: 'move', position: [x, Math.round(box.bottom - 3)] });
    await sendMouse({ type: 'down' });
    await sendMouse({ type: 'move', position: [x, Math.round(list.getBoundingClientRect().bottom - 6)] });
    await until(() => list.scrollTop > was + 20, `${ON}: it scrolls`, 2000);
    await sendMouse({ type: 'up' });
    await frame();
    const then = list.scrollTop;
    /** A step is a frame: six would have moved it. */
    for (let i = 0; i < 6; i++) await frame();
    expect(list.scrollTop, ON).to.equal(then);
  });

  it('the first event in an empty day leaves the hours where the user scrolled them (CONTROL: another view and back opens at eight)', async () => {
    await hours(day('2026-12-03', timed('a', '09:00', '10:00')));
    const list = host.querySelector('ol');
    const opened = list.scrollTop;
    list.scrollTop = opened + 250;
    const was = list.scrollTop;
    expect(was > opened + 100, ON).to.equal(true);
    item('2026-12-03').insertAdjacentHTML('afterend', day('2026-12-04', timed('b', '16:00', '17:00')));
    await frame();
    expect(list.scrollTop, ON).to.equal(was);
    host.view = 'month';
    await frame();
    host.view = 'week';
    await frame();
    expect(list.scrollTop, ON).to.equal(opened);
  });

  it('narrow and scrolled sideways, a point over the names of the hours is no place, and each day has its button in its head', async () => {
    await mount(day('2026-12-03', timed('a', '09:00', '10:00')), 'movable selectable', '320px');
    host.views = { week };
    host.view = 'week';
    await frame();
    const list = host.querySelector('ol');
    list.scrollLeft = 200;
    const names = list.querySelector('[data-vera-own="hours"]').getBoundingClientRect();
    expect([...host.querySelectorAll('li[data-day]')].some((each) => each.getBoundingClientRect().left < names.left && each.getBoundingClientRect().right > names.left), `${ON}: CONTROL: a day is under them`).to.equal(true);
    await sendMouse({ type: 'click', position: [Math.round(names.left + 10), Math.round(list.getBoundingClientRect().bottom - 60)] });
    expect(heard, ON).to.deep.equal([]);
    const box = (node) => node.getBoundingClientRect();
    list.scrollTop += 300;
    const head = item('2026-12-03').querySelector('h3');
    expect(Math.abs(box(head).top - list.getBoundingClientRect().top) < 2.5, `${ON}: the head stays`).to.equal(true);
    const add = item('2026-12-03').querySelector('[data-vera-part="add"]');
    expect([box(add).top >= box(head).top - 1, box(add).bottom <= box(head).bottom + 1], ON).to.deep.equal([true, true]);
  });

  it('an event that takes the focus by a key comes clear of the strip (CONTROL: it was behind it); a press moves nothing', async () => {
    /** Buttons: Safari's Tab leaves links out. */
    await hours(day('2026-12-03', '<li><button id="whole">whole</button></li><li data-start="09:00" data-end="10:00"><button id="timed">timed</button></li>'));
    const list = host.querySelector('ol');
    const at = holder.querySelector('#timed');
    const strip = () => list.querySelector('[data-vera-own="hours"]').firstElementChild.getBoundingClientRect().bottom;
    const top = () => at.parentElement.getBoundingClientRect().top;
    list.scrollTop += top() - strip() + 10;
    expect(top() < strip() - 5, ON).to.equal(true);
    const was = list.scrollTop;
    const box = at.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(box.left + 8), Math.round(strip() + 4)] });
    expect(list.scrollTop, `${ON}: a press`).to.equal(was);
    holder.querySelector('#whole').focus();
    list.scrollTop = was;
    await sendKeys({ press: 'Tab' });
    expect(document.activeElement === at, ON).to.equal(true);
    await frame();
    expect(top() >= strip() - 1, `${ON}: ${top()} ${strip()}`).to.equal(true);
  });

  it('axe finds nothing in a month and in an agenda (CONTROL: a link with no name is found)', async () => {
    for (const own of ['movable selectable', 'view="agenda"', 'view="week"']) {
      await mount(DAYS, own);
      host.views = { week };
      await frame();
      const found = async () => (await window.axe.run(host, { rules: { region: { enabled: false } } })).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 160)}`);
      expect(await found(), `${ON} ${own}`).to.deep.equal([]);
      link('a').textContent = '';
      expect((await found()).some((id) => id.startsWith('link-name')), ON).to.equal(true);
      holder.remove();
    }
  });
});
