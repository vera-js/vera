/**
 * **<vera-virtual-list> in the engines**: which rows are asked for, that real key presses that scroll over rows three times
 * their estimate move what is seen by the step alone, a kept row with focus, splices, `scrollToIndex`, the keyboard, axe, and the
 * two other shapes: across, both ways, and a grid with the page's gap.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/virtual-list/dist/development/vera-virtual-list.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

let holder;
let host;
let list;
let names;
let asked;
let heightOf;
const errors = [];
addEventListener('error', (event) => errors.push(event.message));
afterEach(() => {
  holder.remove();
  expect(errors.splice(0), `${ON}: nothing thrown, and no ResizeObserver loop`).to.deep.equal([]);
});
const frames = async (n = 2) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
};

/** A keyed render, as a framework's: a row that stays is the same element. */
const draw = ({ start, end, keep }) => {
  const want = Array.from({ length: end - start }, (_, i) => start + i);
  if (keep >= 0 && keep < start) want.unshift(keep);
  if (keep >= end) want.push(keep);
  const had = new Map([...list.children].map((row) => [row.dataset.name, row]));
  let at = list.firstElementChild;
  for (const index of want) {
    const name = names[index];
    let row = had.get(name);
    had.delete(name);
    if (row === undefined) {
      row = document.createElement('li');
      row.dataset.name = name;
      row.innerHTML = host.hasAttribute('data-plain') ? name : `<button type="button"${host.hasAttribute('data-off') ? ' disabled' : ''}>${name}</button>`;
      const axis = host.getAttribute('orientation') === 'horizontal' ? 'inline' : 'block';
      row.style.cssText = `${axis}-size:${heightOf(name)}px;box-sizing:border-box;border-${axis}-end:1px solid`;
    }
    row.setAttribute('data-index', String(index));
    while (at !== null && at !== row && !want.some((each) => names[each] === at.dataset.name)) at = at.nextElementSibling;
    if (row === at) at = at.nextElementSibling;
    else list.insertBefore(row, at);
  }
  for (const row of had.values()) row.remove();
};
const mount = async ({ count = 1000, more = '', height = () => 120, style = 'block-size:400px' } = {}) => {
  names = Array.from({ length: count }, (_, i) => `r${i}`);
  heightOf = height;
  asked = [];
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = `<vera-virtual-list count="${count}" estimate="40" aria-label="Rows" style="inline-size:300px;${style}" ${more}><ul></ul></vera-virtual-list>`;
  host = holder.firstElementChild;
  list = host.firstElementChild;
  host.addEventListener('virtualrange', ({ detail }) => {
    asked.push(detail);
    draw(detail);
  });
  await flush();
  await until(() => list.children.length > 0, `${ON}: the first rows`, 2000);
  await frames(3);
};
const row = (name) => list.querySelector(`:scope > [data-name="${name}"]`);
const topOf = (name) => row(name).getBoundingClientRect().top - host.getBoundingClientRect().top;
/** The row at the middle of the view. */
const middle = () => [...list.children].find((each) => !each.hasAttribute('data-vera-kept') && each.getBoundingClientRect().bottom > host.getBoundingClientRect().top + 200)?.dataset.name;
/** The view has rows from its one end to its other. */
const covered = () => {
  const box = host.getBoundingClientRect();
  const boxes = [...list.children].filter((each) => !each.hasAttribute('data-vera-kept')).map((each) => each.getBoundingClientRect());
  return boxes.length > 0 && boxes[0].top <= box.top + 1 && boxes[boxes.length - 1].bottom >= box.bottom - 1;
};

it('asks for the rows in view and a few more, and the bar is as long as all of them', async () => {
  await mount();
  expect(asked[0].start, ON).to.equal(0);
  expect(list.children.length < 30, `${ON}: ${list.children.length} rows`).to.equal(true);
  expect(covered(), `${ON}: the view is full`).to.equal(true);
  expect(host.scrollHeight >= 1000 * 40, ON).to.equal(true);
  const first = list.firstElementChild;
  expect([first.getAttribute('aria-posinset'), first.getAttribute('aria-setsize')], ON).to.deep.equal(['1', '1000']);
  host.scrollTop = host.scrollHeight;
  await until(() => row('r999') !== null && covered(), `${ON}: the last row`, 2000);
  await frames(30);
  expect(host.range.end, ON).to.equal(1000);
  expect(Math.abs(topOf('r999') + 120 - 400) <= 1.5, `${ON}: it stands at the end, ${topOf('r999')}`).to.equal(true);
});

it('a page that adds rows as the end is reached is asked once for each time the user goes there', async () => {
  await mount({ count: 100 });
  let added = 0;
  host.addEventListener('virtualrange', ({ detail }) => {
    if (detail.end !== names.length || names.length >= 1000) return;
    added++;
    names.push(...Array.from({ length: 50 }, (_, i) => `r${names.length + i}`));
    host.setAttribute('count', String(names.length));
  });
  host.scrollTop = host.scrollHeight;
  await until(() => added > 0, `${ON}: CONTROL, the end was reached`, 2000);
  await frames(40);
  expect(added, `${ON}: ${names.length} rows`).to.equal(1);
  expect(row('r99') !== null && topOf('r99') > -120 && topOf('r99') < 400, `${ON}: the last row there was is in view`).to.equal(true);
});

/**
 * The key that scrolls a plain focused scroller of the list's size up by one step here, and that step: the PIN. Arrow
 * Up does on Chromium and Firefox; on macOS, Playwright's WebKit 27 scrolls no focused scroller by an arrow (a plain
 * one and the list alike, measured 2026-12-05), and PageUp does.
 */
const stepUp = async () => {
  const plain = document.body.appendChild(document.createElement('div'));
  plain.tabIndex = 0;
  plain.style.cssText = 'inline-size:300px;block-size:400px;overflow:auto';
  plain.innerHTML = '<div style="block-size:40000px"></div>';
  plain.scrollTop = 2000;
  plain.focus();
  let key = 'ArrowUp';
  await sendKeys({ press: key });
  await frames(12);
  if (plain.scrollTop === 2000) {
    key = 'PageUp';
    await sendKeys({ press: key });
    await frames(12);
  }
  const step = 2000 - plain.scrollTop;
  plain.remove();
  expect(step > 0, `${ON}: PIN: ${key} scrolls a plain focused scroller up`).to.equal(true);
  if (!navigator.platform.startsWith('Mac')) expect(key, `${ON}: PIN: off macOS, Arrow Up does`).to.equal('ArrowUp');
  return { key, step };
};
/** The row that spans the view's top edge: a page's step (about 360 px) leaves it inside the 400 px view on every engine. */
const atTopEdge = () => {
  const name = [...list.children].map((each) => each.dataset.name).find((each) => topOf(each) > -120 && topOf(each) <= 0);
  if (name === undefined) throw new Error(`${ON}: no row spans the view's top edge`);
  return name;
};

it("a step up by the key that scrolls a plain scroller (Arrow Up; PageUp on macOS WebKit) over rows three times their estimate moves what is seen by the step alone", async function () {
  this.timeout(20000);
  const { key, step } = await stepUp();
  await mount({ more: 'data-plain' });
  host.scrollTop = 20000;
  await until(covered, `${ON}: CONTROL, in the middle`, 2000);
  await frames(10);
  host.focus();
  const jumps = [];
  let moved = 0;
  for (let i = 0; i < 20; i++) {
    const name = key === 'ArrowUp' ? middle() : atTopEdge();
    const before = topOf(name);
    await sendKeys({ press: key });
    await frames(12);
    if (row(name) === null) {
      jumps.push(`${name} is gone`);
      continue;
    }
    const by = topOf(name) - before;
    moved += by;
    /** The step is the engine's own, as the plain scroller took it: what it may not be is the step and a row's difference, 80 px more; 40 is half of that. */
    if (by < -1 || by > step + 40) jumps.push(Math.round(by));
  }
  expect(moved > 400, `${ON}: CONTROL, the keys scroll it, ${moved}`).to.equal(true);
  expect(jumps, ON).to.deep.equal([]);
});

it('a row with focus stays when it is scrolled away, out of the flow, and comes back to its place', async () => {
  await mount();
  const button = row('r2').firstElementChild;
  button.focus();
  /** An engine may bring what got focus into view a frame later. */
  await frames(4);
  host.scrollTop = 9000;
  await frames(6);
  expect([host.range.keep, document.activeElement === button, covered()], `${ON}: kept, ${JSON.stringify(host.range)} at ${host.scrollTop}`).to.deep.equal([2, true, true]);
  expect(document.activeElement === button, `${ON}: it has focus still`).to.equal(true);
  expect(getComputedStyle(row('r2')).position, ON).to.equal('absolute');
  expect(topOf('r2') < -1000, `${ON}: at its own place, far above`).to.equal(true);
  host.scrollTop = 0;
  await until(() => host.range.keep === -1, `${ON}: back`, 2000);
  expect([document.activeElement === button, row('r2').hasAttribute('data-vera-kept'), getComputedStyle(row('r2')).position], ON).to.deep.equal([true, false, 'static']);
  host.scrollTop = 9000;
  await until(() => host.range.keep === 2, `${ON}: CONTROL, kept again`, 2000);
  button.blur();
  await until(() => row('r2') === null, `${ON}: let go without focus`, 2000);
});

it('rows that come above leave what is seen where it was, and at the very top they are shown', async () => {
  await mount({ height: () => 60 });
  host.scrollTop = 6000;
  await until(covered, `${ON}: CONTROL`, 2000);
  await frames(6);
  const name = middle();
  const before = topOf(name);
  names.unshift(...Array.from({ length: 50 }, (_, i) => `new${i}`));
  host.splice(0, 0, 50);
  expect(host.getAttribute('count'), ON).to.equal('1050');
  await frames(14);
  expect(Math.abs(topOf(name) - before) <= 1, `${ON}: ${before} then ${topOf(name)}`).to.equal(true);
  expect(row(name).dataset.index, ON).to.equal(String(names.indexOf(name)));
  names.splice(10, 5);
  host.splice(10, 5, 0);
  await frames(14);
  expect(Math.abs(topOf(name) - before) <= 1, `${ON}: after rows above went, ${topOf(name)}`).to.equal(true);
  host.scrollTop = 0;
  await until(() => row('new0') !== null && topOf('new0') > -1, `${ON}: at the top`, 2000);
  names.unshift('newest');
  host.splice(0, 0, 1);
  await until(() => row('newest') !== null && topOf('newest') > -1, `${ON}: the newest is seen`, 2000);
});

/** The seen row's top in each frame from a change on, the first as it is painted. */
const each = async (name, change, n = 12) => {
  const tops = [topOf(name)];
  change();
  for (let i = 0; i < n; i++) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    tops.push(row(name) === null ? 'gone' : Math.round(topOf(name) * 10) / 10);
  }
  return tops;
};

it('in no frame after a splice above is the seen row anywhere else, by a page that renders at once and by a keyed one that renders later', async () => {
  for (const later of [false, true]) {
    await mount({ height: () => 60 });
    host.scrollTop = 6000;
    await until(covered, `${ON}: CONTROL`, 2000);
    await frames(6);
    if (later) {
      host.addEventListener('virtualrange', (event) => {
        event.stopImmediatePropagation();
        queueMicrotask(() => draw(event.detail));
      }, { capture: true });
    }
    const name = middle();
    const tops = await each(name, () => {
      names.unshift(...Array.from({ length: 50 }, (_, i) => `new${i}`));
      host.splice(0, 0, 50);
    });
    expect(tops.filter((top) => top === 'gone' || Math.abs(top - tops[0]) > 1), `${ON}: later ${later}: ${tops}`).to.deep.equal([]);
    expect(row(name).dataset.index, `${ON}: CONTROL, it was numbered anew`).to.equal(String(names.indexOf(name)));
    holder.remove();
  }
});

it('a focused row out of view keeps focus when rows come above it, and the last row taken is told', async () => {
  await mount();
  const button = row('r2').firstElementChild;
  button.focus();
  /** An engine may bring what got focus into view a frame later. */
  await frames(4);
  host.scrollTop = 9000;
  await until(() => host.range.keep === 2, `${ON}: kept`, 2000);
  names.unshift(...Array.from({ length: 10 }, (_, i) => `new${i}`));
  host.splice(0, 0, 10);
  await frames(14);
  expect([host.range.keep, document.activeElement === button, row('r2').getAttribute('aria-posinset')], ON).to.deep.equal([12, true, '13']);
  names = [];
  host.splice(0, 1010, 0);
  await frames(3);
  expect([list.children.length, host.range.end], `${ON}: to nothing`).to.deep.equal([0, 0]);
});

it('a row above that turns out 200 px higher in the turn a focused row becomes kept: what is seen moves by the step alone', async () => {
  await mount();
  row('r2').firstElementChild.focus();
  host.scrollTop = 300;
  await frames(6);
  expect(host.range.keep, `${ON}: CONTROL, not yet kept`).to.equal(-1);
  const moves = [];
  for (let i = 0; i < 20 && host.range.keep === -1; i++) {
    const seen = middle();
    const before = topOf(seen);
    /** With rows of 120 px and two kept behind a scroll, the third one leaves at 600. */
    const turn = host.scrollTop + 40 >= 600;
    if (turn) row('r3').style.blockSize = '320px';
    host.scrollTop += 40;
    await frames(4);
    moves.push([turn, host.range.keep, Math.round(before - topOf(seen))]);
  }
  expect(moves.at(-1).slice(0, 2), `${ON}: CONTROL, it was kept in the turn the row grew`).to.deep.equal([true, 2]);
  expect(moves.filter(([, , moved]) => Math.abs(moved - 40) > 1), `${ON}: ${JSON.stringify(moves)}`).to.deep.equal([]);
});

it('a page that renders in a frame of its own: the seen row is back in its place after it, and no size was taken under a wrong number', async () => {
  await mount({ height: (name) => (name.startsWith('new') ? 200 : 60) });
  host.scrollTop = 6000;
  await until(covered, `${ON}: CONTROL`, 2000);
  await frames(6);
  host.addEventListener('virtualrange', (event) => {
    event.stopImmediatePropagation();
    requestAnimationFrame(() => setTimeout(() => draw(event.detail), 0));
  }, { capture: true });
  const name = middle();
  const before = topOf(name);
  const first = list.firstElementChild.dataset.name;
  const top = () => parseFloat(list.style.getPropertyValue('--_vera-virtual-before'));
  const was = top();
  names.unshift(...Array.from({ length: 50 }, (_, i) => `new${i}`));
  host.splice(0, 0, 50);
  await frames(30);
  expect(Math.abs(topOf(name) - before) <= 1, `${ON}: ${before} then ${topOf(name)}`).to.equal(true);
  /** 50 rows nobody has seen are 40 px each, and the others are what they were. */
  if (list.firstElementChild.dataset.name === first) expect(Math.abs(top() - was - 2000) <= 1, `${ON}: ${was} then ${top()}`).to.equal(true);
  else expect(Math.abs(top() - was - 2000) <= 400, `${ON}: some rows more or fewer, ${was} then ${top()}`).to.equal(true);
});

it('a page that renders before it calls splice has its numbers taken as they are', async () => {
  await mount({ count: 8, height: () => 50 });
  names.unshift('new0');
  draw({ start: 0, end: 9, keep: -1 });
  host.splice(0, 0, 1);
  expect([...list.children].map((each_) => each_.getAttribute('aria-posinset')).join(), ON).to.equal('1,2,3,4,5,6,7,8,9');
});

it('a keyed page that renders later and only renumbers its rows is heard', async () => {
  await mount({ count: 5, height: () => 50 });
  const rowsNow = [...list.children];
  /** A page that renders in its own time: not in the event. */
  host.addEventListener('virtualrange', (event) => event.stopImmediatePropagation(), { capture: true });
  host.splice(0, 1, 0);
  await frames(1);
  rowsNow[0].remove();
  rowsNow.slice(1).forEach((each_, i) => each_.setAttribute('data-index', String(i)));
  await frames(3);
  expect([...list.children].map((each_) => each_.getAttribute('aria-posinset')), ON).to.deep.equal(['1', '2', '3', '4']);
  list.children[0].setAttribute('data-index', '1');
  list.children[1].setAttribute('data-index', '0');
  await frames(3);
  expect([...list.children].slice(0, 2).map((each_) => each_.getAttribute('aria-posinset')), `${ON}: by the attribute alone`).to.deep.equal(['2', '1']);
});

it('a standing row that changes its height as the page renders, inside the callback too, is no loop for the window', async () => {
  await mount();
  host.addEventListener('virtualrange', () => {
    for (const each_ of [...list.children].slice(0, 3)) each_.style.blockSize = `${parseFloat(each_.style.blockSize) + 10}px`;
  });
  for (let i = 0; i < 12; i++) {
    list.children[2].style.blockSize = `${200 + i * 60}px`;
    if (i % 3 === 0) host.scrollTop += 300;
    await frames(2);
  }
  expect(covered(), `${ON}: CONTROL, it goes on`).to.equal(true);
});

it('scrollToIndex brings a row to the start, the center and the end, over rows nobody has measured', async () => {
  await mount({ height: (name) => 30 + (Number(name.slice(1)) % 7) * 20 });
  for (const [block, want] of [['start', () => 0], ['center', (h) => (400 - h) / 2], ['end', (h) => 400 - h]]) {
    host.scrollToIndex(500, { block });
    await until(() => row('r500') !== null && Math.abs(topOf('r500') - want(row('r500').offsetHeight)) <= 1.5, `${ON}: ${block}`, 3000);
    host.scrollToIndex(0);
    await until(() => host.scrollTop === 0 && row('r0') !== null, `${ON}: back`, 2000);
  }
  host.scrollToIndex(999);
  await until(() => row('r999') !== null && Math.abs(topOf('r999') + row('r999').offsetHeight - 400) <= 1.5, `${ON}: the last stands at the end`, 3000);
});

for (const dir of ['ltr', 'rtl'])
  it(`across, ${dir}: the rows in view are asked for, the bar is as long as all of them, and the last one stands at the far edge`, async () => {
    await mount({ more: `orientation="horizontal" dir="${dir}"`, style: 'block-size:100px' });
    const box = () => host.getBoundingClientRect();
    /** From the near edge, as the reader goes. */
    const startOf = (name) => (dir === 'rtl' ? box().right - row(name).getBoundingClientRect().right : row(name).getBoundingClientRect().left - box().left);
    expect(asked[0].start, ON).to.equal(0);
    expect(list.children.length < 30, `${ON}: ${list.children.length} rows`).to.equal(true);
    expect(startOf('r0'), 'the first at the near edge').to.be.closeTo(0, 1);
    expect(host.scrollWidth >= 1000 * 40, ON).to.equal(true);
    expect(host.scrollHeight, 'nothing down').to.equal(host.clientHeight);
    host.scrollToIndex(500, { block: 'center' });
    await until(() => row('r500') !== null && Math.abs(startOf('r500') - 90) <= 1.5, `${ON}: the middle row at the center`, 3000);
    host.scrollToIndex(999);
    await until(() => row('r999') !== null && Math.abs(startOf('r999') + 120 - 300) <= 1.5, `${ON}: the last stands at the far edge`, 3000);
    expect(host.range.end).to.equal(1000);
  });

it('a grid: lines of four, asked for by whole lines, the page\'s gap counted, and the last line at the end', async () => {
  await mount({ more: 'columns="4"' });
  list.style.gap = '10px';
  await frames(3);
  const box = () => host.getBoundingClientRect();
  expect([asked[0].start, asked.at(-1).end % 4], ON).to.deep.equal([0, 0]);
  const tops = ['r0', 'r1', 'r2', 'r3'].map((name) => row(name).getBoundingClientRect().top);
  expect(new Set(tops).size, 'one line').to.equal(1);
  expect(row('r4').getBoundingClientRect().top - tops[0], 'the next line, its gap counted').to.be.closeTo(130, 1);
  expect(row('r1').getBoundingClientRect().width, 'a share of the width each').to.be.closeTo((300 - 30) / 4, 1);
  expect([row('r5').getAttribute('aria-posinset'), row('r5').getAttribute('aria-setsize')]).to.deep.equal(['6', '1000']);
  host.scrollToIndex(999, { block: 'end' });
  await until(() => row('r999') !== null && Math.abs(row('r999').getBoundingClientRect().bottom - box().bottom) <= 1.5, `${ON}: the last line at the end`, 3000);
  expect(host.range.end).to.equal(1000);
});

it("a page's reset of a list's padding does not take the spacers, across and in a grid (CONTROL: a rule of the same reset does)", async () => {
  const reset = document.head.appendChild(document.createElement('style'));
  reset.textContent = 'ul{padding:0}';
  try {
    await mount({ more: 'orientation="horizontal"', style: 'block-size:100px' });
    expect(host.scrollWidth >= 1000 * 40, `${ON}: across, the bar is as long as all of them`).to.equal(true);
    expect(getComputedStyle(list).paddingInlineEnd, 'across, the spacer after').to.not.equal('0px');
    holder.remove();
    await mount({ more: 'columns="4"' });
    expect(host.scrollHeight >= 250 * 40, `${ON}: a grid, the bar is as long as all of them`).to.equal(true);
    const probe = document.body.appendChild(document.createElement('ul'));
    probe.style.cssText = '';
    expect(getComputedStyle(probe).paddingInlineStart, 'CONTROL: the reset takes a plain list').to.equal('0px');
    probe.remove();
  } finally {
    reset.remove();
  }
});

it('plain rows: the element takes the keyboard, and its keys scroll it', async () => {
  await mount({ more: 'data-plain' });
  expect([host.getAttribute('tabindex'), host.getAttribute('role')], ON).to.deep.equal(['0', 'group']);
  host.focus();
  await sendKeys({ press: 'End' });
  await until(() => row('r999') !== null, `${ON}: End`, 4000);
  await frames(20);
  expect(Math.abs(topOf('r999') + 120 - 400) <= 1.5, `${ON}: it stands at the end, ${topOf('r999')}`).to.equal(true);
  holder.remove();
  await mount();
  expect([host.hasAttribute('tabindex'), host.hasAttribute('role')], `${ON}: CONTROL, rows with a button`).to.deep.equal([false, false]);
});

it('rows whose only controls are disabled: the element takes the keyboard, since Tab stops on none of them', async () => {
  await mount({ more: 'data-off' });
  expect(list.querySelector('button').matches(':disabled'), `${ON}: CONTROL, the rows hold disabled buttons`).to.equal(true);
  expect(host.getAttribute('tabindex'), ON).to.equal('0');
});

it('End in a field of a row, and in a scroller of a row, is theirs (CONTROL: on a button the list takes it)', async () => {
  await mount();
  const pressed = (node) => {
    const event = new KeyboardEvent('keydown', { key: 'End', bubbles: true, composed: true, cancelable: true });
    node.dispatchEvent(event);
    return event.defaultPrevented;
  };
  row('r1').innerHTML = '<input><div style="block-size:40px;overflow:auto"><button type="button">b</button><div style="block-size:200px"></div></div>';
  expect([pressed(row('r1').querySelector('input')), pressed(row('r1').querySelector('button')), pressed(row('r2').firstElementChild)], ON).to.deep.equal([false, false, true]);
});

it('a short list under a limit is whole, and a list shown later is asked for then', async () => {
  await mount({ count: 3, style: 'max-block-size:400px', height: () => 50 });
  expect([list.children.length, host.offsetHeight], ON).to.deep.equal([3, 150]);
  holder.remove();
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = '<div hidden><vera-virtual-list count="500" style="block-size:200px"><ul></ul></vera-virtual-list></div>';
  host = holder.querySelector('vera-virtual-list');
  list = host.firstElementChild;
  names = Array.from({ length: 500 }, (_, i) => `r${i}`);
  asked = [];
  host.addEventListener('virtualrange', ({ detail }) => {
    asked.push(detail);
    draw(detail);
  });
  await flush();
  await frames(4);
  expect(asked.length, `${ON}: hidden`).to.equal(0);
  holder.firstElementChild.hidden = false;
  await until(() => asked.length > 0 && covered(), `${ON}: shown`, 2000);
});

it('inside a transform, rows measure the same', async () => {
  await mount({ height: () => 50 });
  const sizes = () => parseFloat(list.style.getPropertyValue('--_vera-virtual-after'));
  const plain = sizes();
  holder.remove();
  await mount({ height: () => 50, style: 'block-size:400px;transform:scale(0.5)' });
  await frames(4);
  expect(Math.abs(sizes() - plain) < 1, `${ON}: ${sizes()} for ${plain}`).to.equal(true);
});

it('development says once, a second after it connects, what keeps it from working, and nothing where all is well', async function () {
  /** Five lists, a second each. */
  this.timeout(20000);
  const { warn } = console;
  const warned = [];
  console.warn = (...args) => warned.push(args.join(' '));
  /**
   * The codes of one list, by its own markup; with `fills` the page renders the rows it asks for. A second one with no list at all connects
   * after it, so once that one is warned about, the first has had its time.
   */
  const codes = async (count, style, inner, fills) => {
    warned.length = 0;
    names = Array.from({ length: count }, (_, i) => `r${i}`);
    heightOf = () => 40;
    holder?.remove();
    holder = document.body.appendChild(document.createElement('div'));
    holder.innerHTML = `<vera-virtual-list count="${count}" estimate="40" aria-label="Rows" style="inline-size:300px;${style}">${inner}</vera-virtual-list><vera-virtual-list count="1" aria-label="Last"></vera-virtual-list>`;
    host = holder.firstElementChild;
    list = host.querySelector('ul');
    if (fills) host.addEventListener('virtualrange', ({ detail }) => draw(detail));
    const found = () => warned.map((text) => text.match(/virtual-list-[a-z-]+/)?.[0] ?? text);
    const sentinel = inner === '<div></div>' ? 2 : 1;
    await until(() => found().filter((code) => code === 'virtual-list-no-list').length === sentinel, `${ON}: the last one's warning`, 5000);
    return found().slice(0, -1);
  };
  try {
    expect(await codes(1000, 'block-size:400px', '<ul></ul>', true), `${ON}: CONTROL, all is well`).to.deep.equal([]);
    expect(await codes(1000, 'block-size:400px', '<div></div>', false), ON).to.deep.equal(['virtual-list-no-list']);
    expect(await codes(1000, 'block-size:400px', '<ul></ul>', false), ON).to.deep.equal(['virtual-list-no-rows']);
    expect(await codes(450_000, 'block-size:400px', '<ul></ul>', true), `${ON}: 18,000,000 px`).to.deep.equal(['virtual-list-too-high']);
    expect(await codes(300, '', '<ul></ul>', true), `${ON}: no limit to its height`).to.deep.equal(['virtual-list-no-height']);
  } finally {
    console.warn = warn;
  }
});

it('a scroll inside the same rows writes no spacer again (CONTROL: a scroll to other rows writes them)', async () => {
  await mount();
  const written = [];
  const watch = new MutationObserver((records) => written.push(...records));
  watch.observe(list, { attributes: true, attributeFilter: ['style'] });
  for (let i = 0; i < 3; i++) {
    host.scrollTop += 1;
    await frames();
  }
  const near = written.length;
  host.scrollTop = 20000;
  await frames(3);
  watch.disconnect();
  expect(written.length > near, `${ON}: CONTROL`).to.equal(true);
  expect(near, `${ON}: three scrolls of a pixel`).to.equal(0);
});

it('taken out of the page it gives back what it wrote', async () => {
  await mount();
  expect(list.getAttribute('role'), `${ON}: the mark WebKit needs`).to.equal('list');
  host.remove();
  await frames();
  expect([list.hasAttribute('role'), list.hasAttribute('style'), list.hasAttribute('data-vera-virtual-rows'), list.firstElementChild.hasAttribute('aria-setsize')], ON).to.deep.equal([false, false, false, false]);
  holder.append(host);
  await until(() => list.firstElementChild.hasAttribute('aria-setsize'), `${ON}: served again`, 2000);
});

it('axe finds nothing (CONTROL: a button with no name is found)', async () => {
  if (window.axe === undefined)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('../../node_modules/axe-core/axe.min.js', import.meta.url).href;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  const broken = async () => (await window.axe.run(holder, { resultTypes: ['violations'] })).violations.map((each) => each.id);
  await mount();
  expect(await broken(), `${ON}: rows with buttons`).to.deep.equal([]);
  row('r0').firstElementChild.textContent = '';
  expect(await broken(), `${ON}: CONTROL`).to.deep.equal(['button-name']);
  holder.remove();
  await mount({ more: 'data-plain' });
  expect(await broken(), `${ON}: plain rows`).to.deep.equal([]);
});
