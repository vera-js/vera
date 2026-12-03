/**
 * **<vera-listbox selection="extended"> in real engines**: real presses, alone and with Shift and Ctrl or Cmd held, on rows and on the empty
 * space of the list. Ctrl and a press is a context menu on macOS, so there Cmd is held.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/listbox';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

const ADD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
let holder;
afterEach(async () => {
  for (const key of ['Shift', ADD]) await sendKeys({ up: key });
  holder.remove();
});
const mount = async (selection) => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = `<vera-listbox aria-label="Files" selection="${selection}"><ul style="block-size:260px;inline-size:300px">${['a', 'b', 'c', 'd'].map((id) => `<li id="${id}">${id}</li>`).join('')}</ul></vera-listbox>`;
  await until(() => holder.querySelector('#a').getAttribute('aria-selected') === 'false', `${ON}: the list is served`, 2000);
};
const chosen = () => [...holder.querySelectorAll('[aria-selected="true"]')].map((row) => row.id).join('');
const press = async (id) => {
  const box = holder.querySelector(`#${id}`).getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
};
/** Under the last row, inside the list. */
const pressEmpty = async () => {
  const list = holder.querySelector('ul').getBoundingClientRect();
  expect(list.bottom - holder.querySelector('#d').getBoundingClientRect().bottom, `${ON}: CONTROL, there is empty space`).to.be.above(40);
  await sendMouse({ type: 'click', position: [Math.round(list.left + 100), Math.round(list.bottom - 20)] });
};

it('a press replaces the choice, Ctrl or Cmd adds, Shift is the range, and the empty space clears', async () => {
  await mount('extended');
  await press('a');
  await until(() => chosen() === 'a', `${ON}: one`, 2000);
  await press('b');
  await until(() => chosen() === 'b', `${ON}: the other alone`, 2000);
  await sendKeys({ down: ADD });
  await press('d');
  await until(() => chosen() === 'bd', `${ON}: added`, 2000);
  await sendKeys({ up: ADD });
  await sendKeys({ down: 'Shift' });
  await press('c');
  await until(() => chosen() === 'bcd', `${ON}: the range`, 2000);
  await sendKeys({ up: 'Shift' });
  expect(getSelection().toString(), `${ON}: no text`).to.equal('');
  await pressEmpty();
  await until(() => chosen() === '', `${ON}: none`, 2000);
  expect(holder.contains(document.activeElement), `${ON}: focus stays in the list`).to.equal(true);
});

it('multiple toggles, and its empty space does nothing (CONTROL)', async () => {
  await mount('multiple');
  await press('a');
  await press('b');
  await until(() => chosen() === 'ab', `${ON}: both`, 2000);
  await pressEmpty();
  await press('a');
  await until(() => chosen() === 'b', `${ON}: toggled, and nothing was cleared`, 2000);
});
