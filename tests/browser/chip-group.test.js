/**
 * **<vera-chip-group> in real engines**: the one tab stop, Up and Down across the lines of a row that wraps (by where the chips
 * are drawn), right to left, and focus kept in the row when the focused chip is removed by Delete, by a press on its button, and
 * when it is hidden. jsdom has no layout, real focus or `:dir()`, so these are the engines' rows.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '@vera-components/chip';
import '@vera-components/chip-group';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const chip = (name) => `<li data-vera-chip>${name} <button type="button" id="${name}" aria-label="Remove ${name}"></button></li>`;

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
/** The row, between two buttons, its chips removed by the page's own listener. */
const mount = async (names, around = '') => {
  const holder = document.createElement('div');
  holder.innerHTML = `<button class="before">before</button><vera-chip-group aria-label="Tags"${around}><ul role="list">${names.map(chip).join('')}</ul></vera-chip-group><button class="after">after</button>`;
  document.body.append(holder);
  made.push(holder);
  holder.querySelector('vera-chip-group').addEventListener('click', (event) => event.target.closest('button')?.closest('[data-vera-chip]')?.remove());
  await frame();
  return holder.querySelector('vera-chip-group');
};
const focusedId = () => document.activeElement?.id || document.activeElement?.className;

it('one tab stop: Tab enters on the first chip and the next Tab leaves; Shift+Tab comes back to the chip last used', async () => {
  const el = await mount(['a', 'b', 'c']);
  el.parentElement.querySelector('.before').focus();
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), `${ON}: the first chip`).to.equal('a');
  await sendKeys({ press: 'ArrowRight' });
  expect(focusedId(), `${ON}: Right moves`).to.equal('b');
  await sendKeys({ press: 'Tab' });
  expect(focusedId(), `${ON}: out in one press`).to.equal('after');
  await sendKeys({ press: 'Shift+Tab' });
  expect(focusedId(), `${ON}: back on the chip last used`).to.equal('b');
});

it('a row that wraps: Down and Up go to the nearest chip of the next and the previous line (CONTROL: the row did wrap)', async () => {
  const el = await mount(['a', 'b', 'c', 'd', 'e', 'f'], ' style="display:block;inline-size:15em"');
  const top = (id) => document.getElementById(id).getBoundingClientRect().top;
  expect(top('f'), `${ON}: CONTROL: f is drawn on a later line than a`).to.be.greaterThan(top('a') + 4);
  document.getElementById('a').focus();
  await sendKeys({ press: 'ArrowDown' });
  const below = focusedId();
  expect(top(below), `${ON}: Down lands on a later line`).to.be.greaterThan(top('a') + 4);
  await sendKeys({ press: 'ArrowUp' });
  expect(focusedId(), `${ON}: Up comes back`).to.equal('a');
  expect(el.querySelectorAll('[tabindex="0"]').length, `${ON}: one stop`).to.equal(1);
});

it('right to left: Left goes to the next chip', async () => {
  await mount(['a', 'b', 'c'], ' dir="rtl"');
  document.getElementById('a').focus();
  await sendKeys({ press: 'ArrowLeft' });
  expect(focusedId(), ON).to.equal('b');
});

it('the focused chip goes: by Delete, by a press on its button, and hidden, focus is on the chip now in its place, else the one before', async () => {
  const el = await mount(['a', 'b', 'c', 'd']);
  document.getElementById('b').focus();
  await sendKeys({ press: 'Delete' });
  await frame();
  expect(focusedId(), `${ON}: Delete: the next`).to.equal('c');
  const d = document.getElementById('d');
  const box = d.getBoundingClientRect();
  d.focus();
  /** A press where the button is drawn: Safari does not focus a button on a press, so focus is put there first. */
  d.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: box.x + 2, clientY: box.y + 2 }));
  await frame();
  expect(focusedId(), `${ON}: the last went by a press: the one before`).to.equal('c');
  document.getElementById('c').closest('li').hidden = true;
  await frame();
  await frame();
  expect(focusedId(), `${ON}: hidden: the one before`).to.equal('a');
  expect(el.querySelectorAll('[tabindex="0"]').length, `${ON}: one stop`).to.equal(1);
});
