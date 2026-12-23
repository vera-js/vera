/**
 * **<vera-tree movable="between"> in real engines**: the platform's own drag into each part of a label, the depth picked at the end of a branch in both
 * directions, the line that shows the place and shifts nothing, Alt with an arrow by real keys while the browser stays on its page, and a press
 * on a pointer-only button in a label. The rows of `tests/tree-between.test.mjs` hold everything that needs no layout.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let holder;
let el;
let log;
afterEach(async () => {
  await sendMouse({ type: 'up' });
  holder.remove();
});
const item = (id, inner = '', attributes = '') => `<li id="${id}" ${attributes}><span>${id}</span>${inner}</li>`;
const START = 'a b[b1 b2] d[d1] e';
/** Labels 40 px high, so each part of one is whole pixels: 10, 20 and 10 on a branch, 20 and 20 on another item. */
const mount = async (attributes = 'movable="between"', dir = 'ltr') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.dir = dir;
  holder.innerHTML =
    `<vera-tree aria-label="Pages" ${attributes} style="display:block;inline-size:300px;font-size:16px;line-height:36px"><ul>` +
    `${item('a')}${item('b', `<ul>${item('b1')}${item('b2')}</ul>`)}${item('d', `<ul>${item('d1')}</ul>`, 'aria-expanded="false"')}${item('e')}</ul></vera-tree>`;
  el = holder.firstElementChild;
  log = [];
  el.addEventListener('treemove', ({ detail: { items, to, before, reason } }) => log.push(`${items.map(({ id }) => id).join('+')} ${to?.id ?? null} ${before?.id ?? null} ${reason}`));
  await until(() => byId('a').hasAttribute('aria-level') && Math.round(labelBox('a').height) === 40, `${ON}: the tree is served, with its look`, 2000);
};
const byId = (id) => holder.querySelector(`#${id}`);
const labelBox = (id) => byId(id).firstElementChild.getBoundingClientRect();
const shape = (list = el.firstElementChild) =>
  [...list.children].map((each) => each.id + (each.querySelector(':scope > ul') ? `[${shape(each.querySelector(':scope > ul'))}]` : '')).join(' ');
const marks = () => [...holder.querySelectorAll('[data-vera-drop]')].map((node) => `${node.id} "${node.getAttribute('data-vera-drop')}"`).join(', ');
/** `down` pixels into a label's height, `into` its inline start (less than 0: over the indent before it). */
const point = (id, down, into = 60) => {
  const box = labelBox(id);
  return [Math.round(holder.dir === 'rtl' ? box.right - into : box.left + into), Math.round(box.top + down)];
};
/** Holds what is dragged over a point. A driven mouse's `dragover` comes with its next move in Chromium, and WebKit drops only after some at the place. */
const hold = async ([x, y]) => {
  for (let i = 0; i < 8; i++) {
    await sendMouse({ type: 'move', position: [x + (i % 2) * 2, y] });
    await frame();
  }
};
/** Picks an item up and holds it over a point. */
const dragOver = async (id, [x, y]) => {
  const from = point(id, 20);
  await sendMouse({ type: 'move', position: from });
  await sendMouse({ type: 'down' });
  for (const part of [0.3, 0.7, 1]) {
    await sendMouse({ type: 'move', position: [Math.round(from[0] + (x - from[0]) * part), Math.round(from[1] + (y - from[1]) * part)] });
    await frame();
  }
  await hold([x, y]);
};
const dropped = async (id, where, mark, order, told) => {
  await dragOver(id, where);
  await until(() => marks() === mark, () => `${ON}: the mark ${mark}, and it is ${marks()}`, 2000);
  await sendMouse({ type: 'up' });
  await until(() => log.length === 1, `${ON}: ${mark}: it moved`, 2000);
  expect([shape(), log[0], marks()], `${ON}: ${mark}`).to.deep.equal([order, told, '']);
};

for (const [name, id, over, down, mark, order, told] of [
  ['the top half of an item', 'e', 'b2', 10, 'b2 "before"', 'a b[b1 e b2] d[d1]', 'e b b2 pointer'],
  ['the bottom half of an item', 'e', 'b1', 30, 'b1 "after"', 'a b[b1 e b2] d[d1]', 'e b b2 pointer'],
  ['the top quarter of a branch', 'e', 'b', 5, 'b "before"', 'a e b[b1 b2] d[d1]', 'e null b pointer'],
  ['the middle of a branch', 'e', 'b', 20, 'b ""', 'a b[b1 b2 e] d[d1]', 'e b null pointer'],
  ['the bottom quarter of an open branch', 'e', 'b', 35, 'b1 "before"', 'a b[e b1 b2] d[d1]', 'e b b1 pointer'],
  ['the bottom quarter of a closed branch', 'a', 'd', 35, 'd "after"', 'b[b1 b2] d[d1] a e', 'a null e pointer'],
])
  it(`a drag to ${name}`, async () => {
    await mount();
    expect(shape(), `${ON}: CONTROL`).to.equal(START);
    await dropped(id, point(over, down), mark, order, told);
    expect(document.activeElement.id, ON).to.equal(id);
  });

for (const dir of ['ltr', 'rtl'])
  /** A row for each drag: with both in one row WebKit 27 on Windows marked nothing at the second, four runs of four. Not a double click: its `detail` is 1 there. */
  for (const [words, into, ...rest] of [
    ["from its last label's start on is after that item", 8, 'b2 "after"', 'b[b1 b2 a] d[d1] e', 'a b null pointer'],
    ['over the indent before its last label is after the branch', -10, 'b "after"', 'b[b1 b2] a d[d1] e', 'a null d pointer'],
  ])
    it(`${dir}: at the end of a branch, ${words}`, async () => {
      await mount('movable="between"', dir);
      await dropped('a', point('b2', 32, into), ...rest);
    });

it('a drag to where the item is already has no mark and moves nothing; the same drag a row further does (CONTROL)', async () => {
  await mount();
  await dragOver('b1', point('b2', 10));
  expect(marks(), ON).to.equal('');
  await hold(point('b2', 30));
  await until(() => marks() === 'b2 "after"', () => `${ON}: CONTROL, marked, and it is ${marks()}`, 2000);
  await hold(point('b2', 10));
  await until(() => marks() === '', () => `${ON}: unmarked, and it is ${marks()}`, 2000);
  await sendMouse({ type: 'up' });
  await frame();
  expect([shape(), log], ON).to.deep.equal([START, []]);
});

for (const dir of ['ltr', 'rtl'])
  it(`${dir}: the line is as wide as the item, from its indent on, in the focus color, over a chosen label, and shifts nothing; also in forced colors`, async () => {
    await mount('movable="between" selection="multiple"', dir);
    el.style.setProperty('--vera-focus', 'rgb(1, 2, 3)');
    byId('b2').setAttribute('aria-selected', 'true');
    const boxes = () => [...holder.querySelectorAll('ul, li, span')].map((node) => Object.values(node.getBoundingClientRect().toJSON()).join(' '));
    const before = boxes();
    const drawn = (id, pseudo) => {
      const { borderTopWidth, borderTopStyle, borderTopColor, width, height, pointerEvents, position } = getComputedStyle(byId(id), pseudo);
      return { borderTopWidth, borderTopStyle, borderTopColor, wide: Math.round(parseFloat(width)) === Math.round(byId(id).getBoundingClientRect().width), height, pointerEvents, position };
    };
    const line = { borderTopWidth: '2px', borderTopStyle: 'solid', borderTopColor: 'rgb(1, 2, 3)', wide: true, height: '0px', pointerEvents: 'none', position: 'relative' };
    for (const [id, side, pseudo] of [['b2', 'before', '::before'], ['b2', 'after', '::after'], ['b', 'after', '::after'], ['d', 'before', '::before']]) {
      expect(getComputedStyle(byId(id), pseudo).borderTopWidth, `${ON}: CONTROL, ${id} has no line`).to.equal('0px');
      byId(id).setAttribute('data-vera-drop', side);
      expect(drawn(id, pseudo), `${ON}: ${side} ${id}`).to.deep.equal(line);
      expect(boxes(), `${ON}: ${side} ${id} shifts nothing`).to.deep.equal(before);
      expect([getComputedStyle(byId(id)).position, getComputedStyle(byId(id).firstElementChild).outlineStyle], `${ON}: the item itself is as it was`).to.deep.equal(['static', 'none']);
      byId(id).removeAttribute('data-vera-drop');
    }
    /** It starts where the item's label does: at the item's own indent. */
    const edge = dir === 'rtl' ? 'right' : 'left';
    for (const id of ['b', 'b2']) expect(byId(id).getBoundingClientRect()[edge], `${ON}: ${id}`).to.equal(labelBox(id)[edge]);
    byId('b').setAttribute('data-vera-drop', '');
    expect([getComputedStyle(byId('b').firstElementChild).outlineStyle, getComputedStyle(byId('b'), '::before').borderTopWidth], `${ON}: CONTROL, into it`).to.deep.equal(['solid', '0px']);
    await emulateMedia({ forcedColors: 'active' });
    try {
      byId('b').setAttribute('data-vera-drop', 'after');
      const { borderTopWidth, borderTopStyle } = getComputedStyle(byId('b'), '::after');
      expect([borderTopWidth, borderTopStyle], ON).to.deep.equal(['2px', 'solid']);
    } finally {
      await emulateMedia({ forcedColors: 'none' });
    }
  });

it('Alt with the arrows moves the focused item, the focus stays on it, and the browser goes neither back nor forward', async () => {
  await mount();
  const { href } = location;
  for (const n of [1, 2, 3]) history.pushState(n, '', `#entry-${n}`);
  const popped = [];
  const onPop = ({ state }) => popped.push(state);
  window.addEventListener('popstate', onPop);
  history.back();
  await until(() => popped.length === 1, `${ON}: CONTROL, an entry behind this one and one ahead`, 5000);
  const spent = [];
  const onKey = (event) => {
    if (event.key !== 'Alt') spent.push(event.defaultPrevented);
  };
  document.addEventListener('keydown', onKey);
  try {
    byId('d').focus();
    const seen = [];
    for (const way of ['Up', 'Down', 'Right', 'Left', 'Left', 'Down', 'Right']) {
      await sendKeys({ press: `Alt+Arrow${way}` });
      seen.push(`${shape()} | ${document.activeElement.id}`);
    }
    expect(seen, ON).to.deep.equal([
      'a d[d1] b[b1 b2] e | d',
      `${START} | d`,
      'a b[b1 b2 d[d1]] e | d',
      `${START} | d`,
      `${START} | d`,
      'a b[b1 b2] e d[d1] | d',
      'a b[b1 b2] e d[d1] | d',
    ]);
    expect(spent, ON).to.deep.equal(Array(7).fill(true));
    expect(location.hash, ON).to.equal('#entry-2');
    /** A navigation is told a while after its key: one asked for now is told after any the keys began. */
    history.back();
    await until(() => popped.length > 1, `${ON}: the navigation asked for last`, 5000);
    expect([popped, location.hash], ON).to.deep.equal([[2, 1], '#entry-1']);
  } finally {
    window.removeEventListener('popstate', onPop);
    document.removeEventListener('keydown', onKey);
    history.replaceState(null, '', href);
  }
});

it('a press on a pointer-only button in a label leaves the focus where it was, its click is heard, and it drags nothing; on the label the item takes the focus (CONTROL)', async () => {
  await mount('movable="between" selection="single"');
  byId('e').firstElementChild.insertAdjacentHTML('beforeend', '<button type="button" tabindex="-1" aria-hidden="true" style="inline-size:40px;block-size:24px">…</button>');
  const button = byId('e').querySelector('button');
  let clicks = 0;
  let drags = 0;
  button.addEventListener('click', () => clicks++);
  el.addEventListener('dragstart', () => drags++);
  const { left, top, width, height } = button.getBoundingClientRect();
  const center = [Math.round(left + width / 2), Math.round(top + height / 2)];
  byId('a').focus();
  await sendMouse({ type: 'click', position: center });
  await until(() => clicks === 1, `${ON}: the click is heard`, 2000);
  expect([document.activeElement.id, byId('e').getAttribute('aria-selected')], ON).to.deep.equal(['a', 'false']);
  await sendMouse({ type: 'move', position: center });
  await sendMouse({ type: 'down' });
  for (const y of [10, 40, 80]) {
    await sendMouse({ type: 'move', position: [center[0], center[1] - y] });
    await frame();
  }
  await sendMouse({ type: 'up' });
  await frame();
  expect([drags, shape(), document.activeElement.id], `${ON}: no drag`).to.deep.equal([0, START, 'a']);
  await sendMouse({ type: 'click', position: point('e', 20, 150) });
  await until(() => byId('e').getAttribute('aria-selected') === 'true', `${ON}: CONTROL, chosen`, 2000);
  expect(document.activeElement.id, `${ON}: CONTROL`).to.equal('e');
});
