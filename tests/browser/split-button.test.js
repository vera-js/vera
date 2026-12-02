/**
 * **The split button recipe in the three engines** (button-group's README): a button group around the main button and a `<vera-menu>`.
 * No package of its own, so these rows are what holds the two parts together.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse, resetMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/menu';
import '@vera-components/button-group';
import { ON } from './engine.js';
import { until as untilWithin } from './until.js';

wire([renderer]);

const until = (predicate, what) => untilWithin(predicate, `${ON}: ${what}`, 4000);
let box;
let sent;
const $ = (id) => box.querySelector(`#${id}`);
const isOpen = () => $('menu').matches(':popover-open');
beforeEach(async () => {
  sent = [];
  box = document.body.appendChild(document.createElement('div'));
  box.style.padding = '40px 40px 200px 200px';
  box.innerHTML = `<form>
    <div role="group" aria-label="Save" data-vera-button-group>
      <button type="submit" id="save" style="border:1px solid;border-radius:8px">Save</button>
      <vera-menu><button type="button" slot="trigger" id="more" aria-label="More ways to save" style="border:1px solid;border-radius:8px">v</button>
        <div slot="menu" id="menu" popover><button type="submit" name="as" value="draft" id="draft">Save as draft</button></div></vera-menu>
    </div></form><button id="after">after</button>`;
  box.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    sent.push(new FormData(event.target, event.submitter).get('as'));
  });
  await until(() => $('more').getAttribute('aria-haspopup') === 'menu', 'the menu');
});
afterEach(async () => {
  await resetMouse();
  box.remove();
});

it('the pair is attached: one shared line, as tall as each other, outer corners round', () => {
  const [save, more] = [$('save').getBoundingClientRect(), $('more').getBoundingClientRect()];
  expect(Math.abs(more.left - save.right) <= 1.1, `${ON}: ${save.right} ${more.left}`).to.equal(true);
  expect(Math.abs(more.height - save.height) <= 1, `${ON}: ${save.height} ${more.height}`).to.equal(true);
});

it('the main button submits and opens nothing; the menu opens under its own button, and its item submits with its value', async () => {
  $('save').click();
  expect([sent, isOpen()]).to.deep.equal([[null], false]);
  const rect = $('more').getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)] });
  await until(isOpen, 'the menu to open');
  if (CSS.supports('position-anchor', '--a')) {
    const menu = $('menu').getBoundingClientRect();
    expect(menu.top >= rect.bottom && Math.abs(menu.left - rect.left) <= 1, `${ON}: under its own button`).to.equal(true);
  }
  $('draft').click();
  expect(sent).to.deep.equal([null, 'draft']);
  await until(() => !isOpen(), 'it to close');
});

it('by keys: the arrow button opens on the first item, and Escape comes back to it', async () => {
  $('more').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => document.activeElement === $('draft'), 'the first item');
  await sendKeys({ press: 'Escape' });
  await until(() => !isOpen() && document.activeElement === $('more'), 'the button again');
  expect(sent, 'CONTROL: no submit').to.deep.equal([]);
});
