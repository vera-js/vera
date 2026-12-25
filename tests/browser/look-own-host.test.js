/**
 * **`data-vera-look="none"` counts on a component's own host, and on a part, with what is inside it, where its README says so.** On something else around
 * it, a dialog with its look off, it takes nothing. One table over the components with a host of their own; the marked nodes with
 * none (badge, card, …) promise the opposite, and two of them are the last row.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '../../packages/components/card/dist/development/vera-card.js';
import '../../packages/components/command-palette/dist/development/vera-command-palette.js';
import '../../packages/components/date-picker/dist/development/vera-date-picker.js';
import '../../packages/components/file-input/dist/development/vera-file-input.js';
import '../../packages/components/input/dist/development/vera-input.js';
import '../../packages/components/kbd/dist/development/vera-kbd.js';
import '../../packages/components/notification-center/dist/development/vera-notification-center.js';
import '../../packages/components/otp-input/dist/development/vera-otp-input.js';
import '../../packages/components/stat/dist/development/vera-stat.js';
import '../../packages/components/tag-input/dist/development/vera-tag-input.js';
import '../../packages/components/time-picker/dist/development/vera-time-picker.js';
import { ON } from './engine.js';
import { until } from './until.js';

/** kbd draws its keys: without a renderer there is nothing to read. */
wire([renderer]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

let box;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

/** By tag: the markup inside its host, the node whose look is read, the part around that node that may carry the attribute for it (true: the node itself), and what brings it. */
const TABLE = [
  ['command-palette', '<dialog aria-label="C"><input type="search" aria-label="F"><ul><li><button type="button">New</button></li></ul></dialog>', '[data-vera-command-palette="option"]', 'ul', (host) => host.querySelector('dialog').showModal()],
  ['date-picker', '<label>D <input type="date"></label>', '[data-vera-date-picker-part="trigger"]', false],
  ['file-input', '<label>F <input type="file"></label>', 'input', false],
  ['input', '<input aria-label="N" type="search">', 'input', true],
  ['kbd', '', '[data-vera-part="key"]', '[data-vera-part="combo"]', undefined, 'keys="Mod+K"'],
  ['notification-center', '<button type="button" data-vera-part="read-all">All</button><ul role="list"><li data-unread>A</li></ul>', '[data-vera-notification-center="row"]', 'ul'],
  ['otp-input', '<input aria-label="C" autocomplete="one-time-code" maxlength="4">', 'input', true],
  ['tag-input', '<fieldset><legend>T</legend><ul data-vera-part="list"><li><input type="checkbox" name="t" value="a" checked aria-label="a"></li></ul><label>Add <input name="t"></label></fieldset>', '[data-vera-tag-input-part="tag"]', false],
  ['time-picker', '<label>T <input type="time"></label>', '[data-vera-time-picker-part="trigger"]', false],
];
const READ = ['display', 'paddingInlineStart', 'borderInlineStartWidth', 'borderBlockEndWidth', 'minBlockSize', 'backgroundColor', 'fontFamily'];
/** The placeholder's color too: the one thing of `vera-input`'s that read what is around it. */
const look = (node) => [...READ.map((name) => getComputedStyle(node)[name]), getComputedStyle(node, '::placeholder').color].join('|');
const OFF = 'data-vera-look="none"';

for (const [tag, inside, selector, onPart, open, given = ''] of TABLE)
  it(`${tag}: a box around it takes nothing from its look; its own attribute does${onPart ? ', and so does one on the part' : ''}`, async () => {
    const read = async (around, own) => {
      box.innerHTML = `<div ${around}><vera-${tag} ${given} ${own}>${inside}</vera-${tag}></div>`;
      const host = box.firstElementChild.firstElementChild;
      await frame();
      open?.(host);
      const node = await until(() => host.querySelector(selector), `${ON}: ${selector}`, 2000);
      await frame();
      return { node, now: look(node) };
    };
    const { node, now: plain } = await read('', '');
    for (const part of onPart ? [node, ...(onPart === true ? [] : [node.closest(onPart)])] : []) {
      part.setAttribute('data-vera-look', 'none');
      expect(look(node), `${ON}: off on ${part.localName}`).to.not.equal(plain);
      part.removeAttribute('data-vera-look');
      expect(look(node), `${ON}: CONTROL, on again`).to.equal(plain);
    }
    expect((await read(OFF, '')).now, `${ON}: off around it`).to.equal(plain);
    expect((await read('', OFF)).now, `${ON}: off on its own host`).to.not.equal(plain);
  });

it('a marked node with no host of its own, a card or a stat, has none under a box with its look off (CONTROL: outside it)', async () => {
  const markup = '<article data-vera-card><p>a</p></article><dl data-vera-stat><div><dt>N</dt><dd>1</dd></div></dl>';
  box.innerHTML = `<div>${markup}</div><div ${OFF}>${markup}</div>`;
  await frame();
  const [kept, dropped] = [...box.children].map((each) => [getComputedStyle(each.children[0]).borderTopWidth, getComputedStyle(each.querySelector('dd')).fontWeight]);
  expect(kept[0], `${ON}: CONTROL`).to.equal('1px');
  expect(dropped[0], `${ON}: the card`).to.equal('0px');
  expect(dropped[1], `${ON}: the stat`).to.not.equal(kept[1]);
});
