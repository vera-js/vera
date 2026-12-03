/**
 * **<vera-tree>'s `filter(text)` and `rename(item)` in real engines**: a filtered item is not painted and a real Tab and
 * the real arrows pass it over, focus is never on the body; a name typed with real keys is kept or put back, its Enter
 * submits no form, an invalid one blocks no form, a press elsewhere keeps it, and the field is drawn where the label was.
 * jsdom lays nothing out, moves focus by no real key and submits no form by a real Enter (`tests/tree-verbs.test.mjs` is
 * the net). IME composition is not driven here: no engine's runner types through one.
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
const FILES =
  '<ul>' +
  '<li id="src"><span>src</span><ul>' +
  '<li id="index"><a href="#index">index.ts</a></li>' +
  '<li id="components" aria-expanded="false"><span>components</span><ul><li id="tree"><span>Tree.ts</span></li></ul></li>' +
  '</ul></li>' +
  '<li id="readme"><span>README.md</span></li>' +
  '<li id="license"><span>LICENSE</span></li>' +
  '</ul>';

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const mount = async (attributes = 'aria-label="Files" renamable') => {
  const holder = document.createElement('div');
  holder.innerHTML = `<form><button type="button" class="before">before</button><vera-tree ${attributes}>${FILES}</vera-tree><button type="button" class="after">after</button><input name="other" value="1"><button class="send">send</button></form>`;
  document.body.append(holder);
  made.push(holder);
  holder.submits = 0;
  holder.firstChild.addEventListener('submit', (event) => {
    event.preventDefault();
    holder.submits++;
  });
  await frame();
  return holder.querySelector('vera-tree');
};
const focusedId = () => document.activeElement?.id || document.activeElement?.className || document.activeElement?.localName;
const painted = (el) => [...el.querySelectorAll('li')].filter((item) => item.checkVisibility()).map((item) => item.id);
const labelOf = (id) => document.querySelector(`#${id} > :is(span, a)`);
const center = (node) => {
  const rect = node.getBoundingClientRect();
  return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
};

it('an item the author hid is passed over by the arrows (CONTROL: shown again, the arrow reaches it)', async () => {
  const el = await mount();
  el.querySelector('#src').hidden = true;
  el.querySelector('#license').hidden = true;
  el.querySelector('#readme').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect(focusedId(), `${ON}: the only shown item keeps focus`).to.equal('readme');
  el.querySelector('#license').hidden = false;
  await sendKeys({ press: 'ArrowDown' });
  expect(focusedId(), `CONTROL on ${ON}`).to.equal('license');
});

it('filter paints the matches and their branches only, Tab and the arrows stay among them, and clearing it brings back what was painted', async () => {
  const el = await mount();
  const before = painted(el);
  expect(before, `CONTROL on ${ON}: before`).to.deep.equal(['src', 'index', 'components', 'readme', 'license']);
  expect(el.filter('tree')).to.equal(1);
  expect(painted(el), ON).to.deep.equal(['src', 'components', 'tree']);
  el.parentElement.querySelector('.before').focus();
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), `${ON}: Tab enters at a shown item`).to.equal('src');
  await sendKeys({ press: 'End' });
  expect(focusedId(), `${ON}: End is the last shown one`).to.equal('tree');
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), `${ON}: one tab stop`).to.equal('after');
  el.filter('');
  expect(painted(el), ON).to.deep.equal(before);
});

it('filter: focus on an item that is hidden is on a shown one after a paint, or on the tree with none, never on the body', async () => {
  const el = await mount();
  el.querySelector('#readme').focus();
  el.filter('license');
  await frame();
  expect(focusedId(), ON).to.equal('license');
  el.filter('nothing has this');
  await frame();
  expect(document.activeElement === el.querySelector('ul'), `${ON}: the tree itself (now ${focusedId()})`).to.equal(true);
  el.filter('readme');
  await frame();
  expect(focusedId(), ON).to.equal('readme');
});

it('rename: F2, type, Enter: the extension stays, the form is not submitted, and focus is on the item (CONTROL: Enter in the form\'s own input submits it)', async () => {
  const el = await mount();
  const holder = made.at(-1);
  el.querySelector('#readme').focus();
  await sendKeys({ press: 'F2' });
  expect(document.activeElement?.localName, `${ON}: the field has focus`).to.equal('input');
  await sendKeys({ type: 'NOTES' });
  await sendKeys({ press: 'Enter' });
  expect(labelOf('readme').textContent, ON).to.equal('NOTES.md');
  expect(focusedId(), ON).to.equal('readme');
  expect(holder.submits, `${ON}: no submit`).to.equal(0);
  holder.querySelector('[name=other]').focus();
  await sendKeys({ press: 'Enter' });
  expect(holder.submits, `CONTROL on ${ON}`).to.equal(1);
});

it('rename: the arrows and Space act in the field, not on the tree; Escape puts the name back', async () => {
  const el = await mount();
  el.querySelector('#readme').focus();
  await sendKeys({ press: 'F2' });
  const input = document.activeElement;
  await sendKeys({ press: 'ArrowRight' });
  expect(input.selectionStart, `${ON}: the caret moved to the selection's end`).to.equal(6);
  await sendKeys({ press: 'Space' });
  await sendKeys({ press: 'ArrowDown' });
  expect(input.value, `${ON}: the space is a character`).to.equal('README .md');
  expect(document.activeElement === input, `${ON}: still in the field`).to.equal(true);
  await sendKeys({ press: 'Escape' });
  expect(labelOf('readme').textContent, ON).to.equal('README.md');
  expect(labelOf('readme').checkVisibility(), `${ON}: the label is painted again`).to.equal(true);
  expect(focusedId(), ON).to.equal('readme');
});

it('rename: an invalid name stays on Enter, and blocks neither the form nor its data (CONTROL: the same message on an input of the form does)', async () => {
  const el = await mount();
  const form = made.at(-1).firstChild;
  el.querySelector('#readme').focus();
  await sendKeys({ press: 'F2' });
  const input = document.activeElement;
  input.select();
  await sendKeys({ type: 'LICENSE' });
  await sendKeys({ press: 'Enter' });
  expect(document.activeElement === input, `${ON}: it stays`).to.equal(true);
  expect(input.validity.customError, `${ON}: with a message`).to.equal(true);
  expect(form.checkValidity(), `${ON}: the form is valid`).to.equal(true);
  expect([...new FormData(form).keys()], ON).to.deep.equal(['other']);
  form.elements.other.setCustomValidity('no');
  expect(form.checkValidity(), `CONTROL on ${ON}`).to.equal(false);
});

it('rename: a press elsewhere keeps a valid name; a press in the field keeps the field', async () => {
  const el = await mount();
  el.querySelector('#readme').focus();
  await sendKeys({ press: 'F2' });
  const input = document.activeElement;
  await sendMouse({ type: 'click', position: center(input) });
  expect(document.activeElement === input, `${ON}: a press in the field`).to.equal(true);
  input.select();
  await sendKeys({ type: 'NOTES.md' });
  await sendMouse({ type: 'click', position: center(labelOf('license')) });
  await until(() => labelOf('readme').textContent === 'NOTES.md', `${ON}: the name was kept`, 2000);
  expect(focusedId(), `${ON}: focus is where the press was`).to.equal('license');
});

it('rename: an item the page moves closes its field and keeps nothing, and focus is in the tree (CONTROL: focus moved elsewhere keeps the name)', async () => {
  const el = await mount();
  let kept = 0;
  el.addEventListener('treerename', () => kept++);
  el.rename(el.querySelector('#readme'));
  document.activeElement.value = 'NOTES.md';
  el.querySelector('ul').append(el.querySelector('#readme'));
  await frame();
  expect(kept, ON).to.equal(0);
  expect(labelOf('readme').textContent, ON).to.equal('README.md');
  expect(el.querySelector('input') === null, `${ON}: the field is gone`).to.equal(true);
  expect(el.contains(document.activeElement), `${ON}: now ${focusedId()}`).to.equal(true);
  el.rename(el.querySelector('#readme'));
  document.activeElement.value = 'NOTES.md';
  el.parentElement.querySelector('.after').focus();
  await frame();
  expect(kept, `CONTROL on ${ON}`).to.equal(1);
});

it('rename: a link item\'s field is not in the link: a press in it goes nowhere', async () => {
  const el = await mount();
  const at = location.href;
  el.rename(el.querySelector('#index'));
  const input = document.activeElement;
  await sendMouse({ type: 'click', position: center(input) });
  await frame();
  expect(location.href, ON).to.equal(at);
  expect(document.activeElement === input, ON).to.equal(true);
});

it('rename: the field stands where the label\'s text stood, 24px high at least, and the hidden label takes no room; with the look off it still works', async () => {
  const el = await mount();
  const label = labelOf('readme');
  const range = document.createRange();
  range.selectNodeContents(label);
  const text = range.getBoundingClientRect().left;
  el.rename(el.querySelector('#readme'));
  const input = document.activeElement;
  expect(label.checkVisibility(), `${ON}: the label is not painted`).to.equal(false);
  const box = input.getBoundingClientRect();
  const style = getComputedStyle(input);
  const inner = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
  expect(Math.abs(inner - text), `${ON}: its text starts at ${inner}, the label's at ${text}`).to.be.below(2);
  expect(box.height, ON).to.be.at.least(24);
  const plain = await mount('aria-label="Files" data-vera-look="none"');
  const item = plain.querySelector('#readme');
  plain.rename(item);
  expect(item.querySelector('span').checkVisibility(), `${ON}: look off, the label is not painted`).to.equal(false);
  const bare = document.body.appendChild(document.createElement('input'));
  made.push(bare);
  expect(getComputedStyle(item.querySelector('input')).marginLeft, `CONTROL on ${ON}: our margin is not there`).to.equal(getComputedStyle(bare).marginLeft);
});

it('rename: a page\'s own rule for the field wins over ours', async () => {
  const sheet = document.createElement('style');
  sheet.textContent = 'input { border-top-width: 7px }';
  document.head.append(sheet);
  made.push(sheet);
  const el = await mount();
  el.rename(el.querySelector('#readme'));
  expect(getComputedStyle(document.activeElement).borderTopWidth, ON).to.equal('7px');
  sheet.remove();
  expect(getComputedStyle(document.activeElement).borderTopWidth, `CONTROL on ${ON}: ours`).to.equal('1px');
});
