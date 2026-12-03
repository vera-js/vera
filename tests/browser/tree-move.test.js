/**
 * **<vera-tree>'s `movable` in real engines**: the platform's own drag, from a label that is text and from one that is a link, moves an item into a branch, with
 * nothing left marked; a press alone moves nothing and still selects; and the keys never touch the clipboard.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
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
afterEach(async () => {
  await sendMouse({ type: 'up' });
  holder.remove();
});
const mount = async (attributes = 'movable') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = `<vera-tree aria-label="Files" ${attributes} style="display:block;inline-size:300px"><ul><li id="src"><span>src</span><ul><li id="index"><span>index.ts</span></li></ul></li><li id="readme"><span>README.md</span></li><li id="site"><a href="#site">site</a></li></ul></vera-tree>`;
  el = holder.firstElementChild;
  await frame();
};
const center = (id) => {
  const box = holder.querySelector(`#${id} > :is(span,a)`).getBoundingClientRect();
  return [Math.round(box.left + 40), Math.round(box.top + box.height / 2)];
};
const inside = (id) => holder.querySelector(`#src > ul > #${id}`) !== null;
const drag = async (from, to) => {
  await sendMouse({ type: 'move', position: center(from) });
  await sendMouse({ type: 'down' });
  const [x, y] = center(to);
  const [, start] = center(from);
  for (const part of [0.3, 0.7, 1]) {
    await sendMouse({ type: 'move', position: [x + Math.round(3 * part), Math.round(start + (y - start) * part)] });
    await frame();
  }
  /** A driven mouse's `dragover` comes with its next move in Chromium, and WebKit drops only after some at the place. */
  for (let i = 0; i < 8; i++) {
    await sendMouse({ type: 'move', position: [x + (i % 2) * 4, y] });
    await frame();
  }
};

it('a drag moves an item into the branch under it, from text and from a link, and says so once', async () => {
  await mount();
  const heard = [];
  el.addEventListener('treemove', ({ detail }) => heard.push(`${detail.items[0].id} ${detail.reason}`));
  for (const id of ['readme', 'site']) {
    await drag(id, 'src');
    await until(() => holder.querySelector('#src').hasAttribute('data-vera-drop'), `${ON}: ${id}: the branch is marked`, 2000);
    await sendMouse({ type: 'up' });
    await until(() => inside(id), `${ON}: ${id} is in`, 2000);
    await frame();
    expect(holder.querySelectorAll('[data-vera-drop],[draggable]').length, `${ON}: ${id}: nothing is left`).to.equal(0);
  }
  expect(heard, ON).to.deep.equal(['readme pointer', 'site pointer']);
});

it('without movable the same drag moves nothing, and with it a press alone still selects', async () => {
  await mount('');
  await drag('readme', 'src');
  await sendMouse({ type: 'up' });
  await frame();
  expect(inside('readme'), ON).to.equal(false);
  holder.remove();
  await mount('movable selection="single"');
  await sendMouse({ type: 'click', position: center('readme') });
  expect(holder.querySelector('#readme').getAttribute('aria-selected'), ON).to.equal('true');
  expect(holder.querySelectorAll('[draggable]').length, ON).to.equal(0);
});

it('Ctrl+X and Ctrl+V move by real keys, with no cut or paste event for the page', async () => {
  await mount();
  let events = 0;
  const count = () => events++;
  for (const type of ['cut', 'paste']) document.addEventListener(type, count);
  holder.querySelector('#readme').focus();
  const mod = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
  await sendKeys({ press: `${mod}+x` });
  expect(holder.querySelector('#readme').hasAttribute('data-vera-cut'), ON).to.equal(true);
  await sendKeys({ press: 'ArrowUp' });
  await sendKeys({ press: `${mod}+v` });
  for (const type of ['cut', 'paste']) document.removeEventListener(type, count);
  expect([inside('readme'), document.activeElement.id, events], ON).to.deep.equal([true, 'readme', 0]);
});

it('a drag across the rename field selects its text and moves nothing, also after a press on the label that ended outside the tree', async () => {
  await mount('movable renamable');
  await sendMouse({ type: 'move', position: center('readme') });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [600, 300] });
  await sendMouse({ type: 'up' });
  await frame();
  el.rename(holder.querySelector('#readme'));
  const input = holder.querySelector('#readme input');
  input.setSelectionRange(0, 0);
  const box = input.getBoundingClientRect();
  const y = Math.round(box.top + box.height / 2);
  let drags = 0;
  el.addEventListener('dragstart', () => drags++);
  await sendMouse({ type: 'move', position: [Math.round(box.left + 6), y] });
  await sendMouse({ type: 'down' });
  for (const x of [20, 40, 60]) await sendMouse({ type: 'move', position: [Math.round(box.left + x), y] });
  await sendMouse({ type: 'up' });
  expect([drags, input.selectionEnd > input.selectionStart, inside('readme')], ON).to.deep.equal([0, true, false]);
});
