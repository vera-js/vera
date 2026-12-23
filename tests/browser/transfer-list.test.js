/**
 * **<vera-transfer-list> in the engines, around a `<vera-listbox>` and a `<vera-sortable-list>`**: real presses and keys on an
 * option make and take entries, an entry moved by its handle's keys moves its value in the form, a reset goes back to the
 * served order, the remove button hands focus on, both lists fit beside each other or one above the other, and axe.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/listbox/dist/development/vera-listbox.js';
import '../../packages/components/sortable-list/dist/development/vera-sortable-list.js';
import '../../packages/components/transfer-list/dist/development/vera-transfer-list.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const row = (value, name, more = '') => `<li><label><input type="checkbox" name="cols" value="${value}"${more}> ${name}</label></li>`;
let holder;
let form;
afterEach(() => holder.remove());
const place = async (width = '40em') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.style.inlineSize = width;
  holder.innerHTML = `<form><vera-transfer-list>
    <vera-listbox aria-label="Columns"><ul>${row('name', 'Name', ' checked data-place="2"')}${row('size', 'Size', ' checked data-place="1"')}${row('date', 'Date')}</ul></vera-listbox>
    <vera-sortable-list><ol data-vera-part="chosen" aria-label="Chosen"></ol></vera-sortable-list>
  </vera-transfer-list></form>`;
  form = holder.firstElementChild;
  await flush();
  await until(() => entries().length === 2, `${ON}: served`, 2000);
};
const data = () => new FormData(form).getAll('cols');
const option = (text) => [...holder.querySelectorAll('[role="option"]')].find((each) => each.textContent.trim() === text);
const entries = () => [...holder.querySelectorAll('[data-vera-part="chosen"] > li')];
const is = (...values) => data().join() === values.join();
const press = async (element) => {
  element.scrollIntoView({ block: 'nearest' });
  const r = element.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
};

it('a real press on an option and Space on one make and take entries, and the form has each value once', async () => {
  await place();
  expect(data(), ON).to.deep.equal(['size', 'name']);
  await press(option('Date'));
  await until(() => is('size', 'name', 'date'), `${ON}: pressed`, 2000);
  expect(option('Date').getAttribute('aria-selected'), ON).to.equal('true');
  await sendKeys({ press: 'Space' });
  await until(() => is('size', 'name'), `${ON}: Space takes it away`, 2000);
});

it("an entry moved by its handle's keys moves its value, and a reset goes back to the served order", async () => {
  await place();
  entries()[0].querySelector('[data-vera-part="handle"]').focus();
  for (const key of ['Space', 'ArrowDown', 'Space']) await sendKeys({ press: key });
  await until(() => is('name', 'size'), `${ON}: moved`, 2000);
  form.reset();
  await until(() => is('size', 'name'), `${ON}: reset`, 2000);
  expect(entries().length, `${ON}: no entry is left over`).to.equal(2);
});

it('the remove button unticks its row and focus goes on, at the last one to the list of choices', async () => {
  await place();
  const remove = () => entries()[0].querySelector('[data-vera-part="remove"]');
  remove().focus();
  await sendKeys({ press: 'Enter' });
  await until(() => is('name'), `${ON}: the first is gone`, 2000);
  expect(document.activeElement === remove(), `${ON}: on the next`).to.equal(true);
  expect(option('Size').getAttribute('aria-selected'), `${ON}: the option says it`).to.equal('false');
  await sendKeys({ press: 'Enter' });
  await until(() => data().length === 0, `${ON}: none is left`, 2000);
  expect(document.activeElement.getAttribute('role'), `${ON}: in the listbox`).to.equal('option');
});

it('the lists stand side by side where there is room, and one above the other where not', async () => {
  for (const [width, beside] of [['40em', true], ['16em', false]]) {
    await place(width);
    const [a, b] = ['vera-listbox', 'vera-sortable-list'].map((tag) => holder.querySelector(tag).getBoundingClientRect());
    expect(b.left >= a.right, `${ON}: ${width}`).to.equal(beside);
    expect(b.top >= a.bottom, `${ON}: ${width}`).to.equal(!beside);
    const { width: size, height } = entries()[0].querySelector('[data-vera-part="remove"]').getBoundingClientRect();
    expect(Math.min(size, height), `${ON}: the target`).to.be.at.least(24);
    if (beside) holder.remove();
  }
});

it('axe finds nothing (CONTROL: a remove button with no name is found)', async () => {
  if (window.axe === undefined)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/node_modules/axe-core/axe.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  await place();
  const run = async () => (await window.axe.run(holder)).violations.map(({ id }) => id);
  expect(await run(), ON).to.deep.equal([]);
  const remove = entries()[0].querySelector('[data-vera-part="remove"]');
  remove.removeAttribute('aria-label');
  remove.textContent = '';
  expect(await run(), `${ON}: CONTROL`).to.include('button-name');
});

const spoken = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);
const hush = () => document.querySelectorAll('[data-vera-announce]').forEach((region) => region.replaceChildren());

it('at max an option held back is reached by the keys, and a press or Space on it chooses nothing and says why (CONTROL: with room it is chosen)', async () => {
  await place();
  const host = holder.querySelector('vera-transfer-list');
  host.setAttribute('max', '2');
  await until(() => option('Date').getAttribute('aria-disabled') === 'true', `${ON}: held back`, 2000);
  for (const act of [() => press(option('Date')), () => sendKeys({ press: 'Space' })]) {
    hush();
    await act();
    await until(() => spoken().includes('No more than 2 can be chosen'), () => `${ON}: said, not ${spoken().join(' | ')}`, 4000);
    expect(data(), ON).to.deep.equal(['size', 'name']);
    expect(document.activeElement === option('Date'), `${ON}: focus`).to.equal(true);
  }
  host.setAttribute('max', '3');
  await until(() => option('Date').getAttribute('aria-disabled') !== 'true', `${ON}: room`, 2000);
  await press(option('Date'));
  await until(() => is('size', 'name', 'date'), `${ON}: CONTROL`, 2000);
});

it('at max a press on a plain checkbox, on its label too, leaves it unticked, with no change, and Space keeps focus on it', async () => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = `<form><vera-transfer-list max="1"><ul>${row('a', 'A', ' checked')}${row('b', 'B')}</ul><ol data-vera-part="chosen"></ol></vera-transfer-list></form>`;
  form = holder.firstElementChild;
  await until(() => entries().length === 1, `${ON}: served`, 2000);
  const box = holder.querySelector('[value="b"]');
  let changes = 0;
  let clicks = 0;
  box.addEventListener('change', () => changes++);
  box.addEventListener('click', () => clicks++);
  await press(box);
  await until(() => clicks === 1, `${ON}: pressed`, 2000);
  box.focus();
  await sendKeys({ press: 'Space' });
  await until(() => clicks === 2, `${ON}: Space`, 2000);
  expect(document.activeElement === box, `${ON}: it keeps focus`).to.equal(true);
  await press(box.parentElement);
  await until(() => clicks === 3, `${ON}: its label`, 2000);
  expect([box.checked, changes, data().join()], ON).to.deep.equal([false, 0, 'a']);
  entries()[0].querySelector('[data-vera-part="remove"]').click();
  await press(box);
  await until(() => is('b'), `${ON}: CONTROL`, 2000);
});

it("with the chosen searched, an entry moved by its handle's keys passes the hidden one, which keeps its place", async () => {
  await place();
  option('Date').setAttribute('data-vera-label', 'Size of the date');
  await press(option('Date'));
  await until(() => is('size', 'name', 'date'), `${ON}: three`, 2000);
  const field = document.createElement('input');
  field.type = 'search';
  field.setAttribute('aria-label', 'Find');
  field.setAttribute('data-vera-part', 'search-chosen');
  holder.querySelector('vera-transfer-list').append(field);
  field.focus();
  await sendKeys({ type: 'size' });
  expect(entries().map((entry) => entry.getBoundingClientRect().height > 0), `${ON}: CONTROL, the middle one is hidden`).to.deep.equal([true, false, true]);
  entries()[0].querySelector('[data-vera-part="handle"]').focus();
  for (const key of ['Space', 'ArrowDown', 'Space']) await sendKeys({ press: key });
  await until(() => is('name', 'date', 'size'), () => `${ON}: moved, not ${data().join()}`, 2000);
});
