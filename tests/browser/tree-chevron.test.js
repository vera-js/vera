/**
 * **A branch opened by a pointer on its chevron**, in a tree whose labels do something else with a press: one that selects, and a branch that is a
 * link. Real presses, both directions.
 */
import { expect } from '@esm-bundle/chai';
import { sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

let holder;
afterEach(() => holder.remove());
const mount = async (attributes = '', dir = 'ltr') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.dir = dir;
  holder.innerHTML = `<vera-tree aria-label="Files" ${attributes} style="display:block;inline-size:300px"><ul><li id="b" aria-expanded="false"><span>branch</span><ul><li><span>in it</span></li></ul></li><li id="k" aria-expanded="false"><a href="#followed">link</a><ul><li><span>in it</span></li></ul></li><li id="leaf"><span>leaf</span></li></ul></vera-tree>`;
  await until(() => holder.querySelector('#b').hasAttribute('aria-level'), `${ON}: the tree is served`, 2000);
};
const item = (id) => holder.querySelector(`#${id}`);
const state = (id) => [item(id).getAttribute('aria-expanded'), item(id).getAttribute('aria-selected')];
/** `into` the label from its start, in pixels: 12 is on the chevron (6 of padding and half of its 1em), 60 on the text or past it. */
const press = async (id, into) => {
  const box = item(id).firstElementChild.getBoundingClientRect();
  const x = holder.dir === 'rtl' ? box.right - into : box.left + into;
  await sendMouse({ type: 'click', position: [Math.round(x), Math.round(box.top + box.height / 2)] });
};

for (const dir of ['ltr', 'rtl'])
  it(`${dir}: in a selecting tree the chevron toggles and chooses nothing, the label chooses and does not toggle (CONTROL), and a leaf's place for it chooses`, async () => {
    await mount('selection="multiple"', dir);
    await press('b', 12);
    await until(() => state('b')[0] === 'true', `${ON}: opened`, 2000);
    expect(state('b'), ON).to.deep.equal(['true', 'false']);
    await press('b', 12);
    await until(() => state('b')[0] === 'false', `${ON}: closed`, 2000);
    await press('b', 60);
    await until(() => state('b')[1] === 'true', `${ON}: chosen`, 2000);
    expect(state('b'), `${ON}: CONTROL`).to.deep.equal(['false', 'true']);
    await press('leaf', 12);
    await until(() => state('leaf')[1] === 'true', `${ON}: the leaf`, 2000);
  });

it('a closed branch\'s chevron points along the line: turned over right to left, and not left to right (CONTROL)', async () => {
  const turn = () => getComputedStyle(item('b').firstElementChild, '::before').rotate;
  await mount('', 'rtl');
  expect(turn(), ON).to.equal('180deg');
  holder.remove();
  await mount();
  expect(turn(), `${ON}: CONTROL`).to.equal('none');
});

it('a branch with nothing in it draws no chevron, and a press in its place chooses; with an item in it both are there (CONTROL)', async () => {
  await mount('selection="multiple"');
  const group = document.createElement('ul');
  item('leaf').append(group);
  await until(() => group.getAttribute('role') === 'group', `${ON}: the empty branch is served`, 2000);
  const chevron = () => getComputedStyle(item('leaf').firstElementChild, '::before').clipPath !== 'none';
  expect(chevron(), ON).to.equal(false);
  await press('leaf', 12);
  await until(() => state('leaf')[1] === 'true', `${ON}: chosen`, 2000);
  expect(state('leaf')[0], ON).to.equal(null);
  group.innerHTML = '<li id="first"><span>first</span></li>';
  await until(() => state('leaf')[0] === 'true', `${ON}: CONTROL, a branch, and open`, 2000);
  expect([chevron(), item('first').getBoundingClientRect().height > 0], `${ON}: CONTROL, and the item is seen`).to.deep.equal([true, true]);
  await press('leaf', 12);
  await until(() => state('leaf')[0] === 'false', `${ON}: CONTROL, closed by its chevron`, 2000);
});

it('a branch that is a link opens by its chevron and is not followed; its text is followed and opens nothing (CONTROL)', async () => {
  await mount();
  const hash = location.hash;
  await press('k', 12);
  await until(() => state('k')[0] === 'true', `${ON}: opened`, 2000);
  expect(location.hash, ON).to.equal(hash);
  await press('k', 30);
  await until(() => location.hash === '#followed', `${ON}: CONTROL, followed`, 2000);
  expect(state('k')[0], ON).to.equal('true');
  history.replaceState(null, '', location.pathname + location.search + hash);
});

it('with no look there is no chevron, and a press at the label\'s start chooses', async () => {
  await mount('selection="single" data-vera-look="none"');
  await press('b', 4);
  await until(() => state('b')[1] === 'true', `${ON}: chosen`, 2000);
  expect(state('b')[0], ON).to.equal('false');
});

it('right to left, a label with nothing drawn in it is chosen by a press and does not toggle; with its text back the chevron toggles (CONTROL)', async () => {
  await mount('selection="single"', 'rtl');
  const text = item('b').firstElementChild;
  text.innerHTML = '<i style="display:none">branch</i>';
  text.style.minBlockSize = '20px';
  await press('b', 12);
  await until(() => state('b')[1] === 'true', `${ON}: chosen`, 2000);
  expect(state('b')[0], ON).to.equal('false');
  text.textContent = 'branch';
  await press('b', 12);
  await until(() => state('b')[0] === 'true', `${ON}: CONTROL, opened`, 2000);
});

it('a click a script made, with no place, chooses as a press on the label does (CONTROL: one placed on the chevron toggles)', async () => {
  await mount('selection="single"');
  holder.style.marginInlineStart = '50px';
  const label = item('b').firstElementChild;
  const { left, top } = label.getBoundingClientRect();
  expect(left, `${ON}: CONTROL, 0 is outside`).to.be.above(0);
  label.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  expect(state('b'), ON).to.deep.equal(['false', 'true']);
  label.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: left + 12, clientY: top + 5 }));
  expect(state('b')[0], `${ON}: CONTROL`).to.equal('true');
});
