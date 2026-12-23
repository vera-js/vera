/**
 * **<vera-tree selection="checkbox"> in real engines**: the drawn box, its three states, where a real press on it goes and where one beside it
 * does, in both directions, real keys, forced colors, and the look off. What each press changes is `tests/tree-checkbox.test.mjs`.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree';
import { until } from './until.js';
import { ENGINE, ON } from './engine.js';

wire([renderer, styles]);

let holder;
afterEach(() => holder.remove());
const mount = async (attributes = 'selection="checkbox"', dir = 'ltr') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.dir = dir;
  holder.innerHTML = `<vera-tree aria-label="Files" ${attributes} style="display:block;inline-size:300px;font-size:16px"><ul>
    <li id="b" aria-expanded="false"><span>branch</span><ul><li id="b1"><span>one</span></li><li id="b2"><span>two</span></li></ul></li>
    <li id="k" aria-expanded="false"><a href="#followed">link</a><ul><li id="k1"><span>in it</span></li></ul></li>
    <li id="leaf"><a href="#leaf-followed">leaf</a></li>
    <li id="off" aria-disabled="true"><span>off</span></li></ul></vera-tree>`;
  await until(() => holder.querySelector('#b').hasAttribute('aria-level'), `${ON}: the tree is served`, 2000);
};
const item = (id) => holder.querySelector(`#${id}`);
const checked = (id) => item(id).getAttribute('aria-checked');
const box = (id) => getComputedStyle(item(id).firstElementChild, '::after');
/** `into` the label from its start, in pixels at 16px text: 12 is on the chevron (6 of padding, 16 of chevron), 34 on the box (after a gap of 4), 55 on the text. */
const press = async (id, into) => {
  const { left, right, top, height } = item(id).firstElementChild.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(holder.dir === 'rtl' ? right - into : left + into), Math.round(top + height / 2)] });
};
const CHEVRON = 12;
const BOX = 34;
const TEXT = 55;

for (const dir of ['ltr', 'rtl'])
  it(`${dir}: the chevron opens and checks nothing, the box and the text check and open nothing`, async () => {
    await mount(undefined, dir);
    await press('b', CHEVRON);
    await until(() => item('b').getAttribute('aria-expanded') === 'true', `${ON}: opened`, 2000);
    expect(checked('b'), ON).to.equal('false');
    await press('b', BOX);
    await until(() => checked('b') === 'true', `${ON}: checked by the box`, 2000);
    await press('b', TEXT);
    await until(() => checked('b') === 'false', `${ON}: unchecked by the text`, 2000);
    expect(item('b').getAttribute('aria-expanded'), ON).to.equal('true');
  });

it('a link: its box checks and is not followed, its text is followed and checks nothing, for a branch and a leaf', async () => {
  await mount();
  const hash = location.hash;
  await press('k', BOX);
  await until(() => checked('k') === 'true', `${ON}: the branch's box`, 2000);
  await press('leaf', BOX);
  await until(() => checked('leaf') === 'true', `${ON}: the leaf's box`, 2000);
  expect(location.hash, ON).to.equal(hash);
  await press('leaf', TEXT);
  await until(() => location.hash === '#leaf-followed', `${ON}: followed`, 2000);
  expect(checked('leaf'), ON).to.equal('true');
  history.replaceState(null, '', location.pathname + location.search + hash);
});

it('real keys: Space checks, the arrows move alone, Shift+Space checks the range', async () => {
  await mount();
  item('b').focus();
  await sendKeys({ press: 'Space' });
  await until(() => checked('b') === 'true', `${ON}: Space`, 2000);
  await sendKeys({ press: 'ArrowDown' });
  await sendKeys({ press: 'ArrowDown' });
  expect([document.activeElement.id, checked('k'), checked('leaf')], ON).to.deep.equal(['leaf', 'false', 'false']);
  await sendKeys({ down: 'Shift' });
  await sendKeys({ press: 'Space' });
  await sendKeys({ up: 'Shift' });
  await until(() => checked('leaf') === 'true', `${ON}: Shift+Space`, 2000);
  expect(checked('k'), `${ON}: between them`).to.equal('true');
});

it('the box is drawn between the chevron and the text, differently in each state, with no character and no node (CONTROL: none without checkboxes)', async () => {
  await mount();
  item('b1').setAttribute('aria-checked', 'true');
  item('k').setAttribute('aria-checked', 'true');
  await until(() => checked('b') === 'mixed' && checked('k1') === 'true', `${ON}: the three states`, 2000);
  expect(box('b').content, ON).to.equal('""');
  expect([box('b').width, box('b').height], `${ON}: its size`).to.deep.equal(['16px', '16px']);
  expect([getComputedStyle(item('b').firstElementChild, '::before').order, box('b').order], `${ON}: after the chevron, before the text`).to.deep.equal(['-2', '-1']);
  const [mixed, all, none] = ['b', 'k', 'leaf'].map((id) => box(id).backgroundImage);
  expect(none, ON).to.equal('none');
  expect([mixed.split('linear-gradient').length - 1, all.split('linear-gradient').length - 1], `${ON}: a dash, and the two strokes of a check`).to.deep.equal([1, 2]);
  expect(box('k').backgroundColor, `${ON}: filled`).to.not.equal(box('leaf').backgroundColor);
  expect([box('off').opacity, box('leaf').opacity], `${ON}: a disabled one is faint`).to.deep.equal(['0.5', '1']);
  expect(item('b').children.length, ON).to.equal(2);
  holder.remove();
  await mount('selection="multiple"');
  item('leaf').setAttribute('aria-checked', 'true');
  expect(box('leaf').content, `${ON}: CONTROL`).to.not.equal('""');
});

it('with the look off nothing is drawn, a press on the label checks, and Space checks a link', async () => {
  await mount('selection="checkbox" data-vera-look="none"');
  expect(box('b').content, ON).to.not.equal('""');
  await press('b', 4);
  await until(() => checked('b') === 'true', `${ON}: the press`, 2000);
  item('leaf').focus();
  await sendKeys({ press: 'Space' });
  await until(() => checked('leaf') === 'true', `${ON}: Space`, 2000);
});

it('in forced colors the box keeps its check, in the system\'s colors', async function () {
  /** Playwright's WebKit has no forced colors. */
  if (ENGINE?.name === 'WebKit') this.skip();
  await mount();
  item('leaf').setAttribute('aria-checked', 'true');
  await emulateMedia({ forcedColors: 'active' });
  try {
    expect(matchMedia('(forced-colors: active)').matches, `CONTROL on ${ON}`).to.equal(true);
    expect(box('leaf').forcedColorAdjust, ON).to.equal('none');
    expect(box('leaf').backgroundImage, ON).to.contain('linear-gradient');
    expect(box('leaf').boxShadow, `${ON}: an edge`).to.not.equal('none');
  } finally {
    await emulateMedia({ forcedColors: 'none' });
  }
});

it('a rename keeps the text where it was (CONTROL: the label starts there)', async () => {
  await mount();
  const range = document.createRange();
  range.selectNodeContents(item('b').firstElementChild);
  const { left } = range.getBoundingClientRect();
  expect(left, `${ON}: CONTROL, after the chevron and the box`).to.be.above(item('b').getBoundingClientRect().left + 40);
  expect(holder.querySelector('vera-tree').rename(item('b')), ON).to.equal(true);
  const input = item('b').querySelector('input');
  const style = getComputedStyle(input);
  const text = input.getBoundingClientRect().left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
  expect(Math.abs(text - left), `${ON}: ${text} against ${left}`).to.be.below(1.5);
});
