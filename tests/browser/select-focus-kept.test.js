/**
 * **`<vera-select>` in a form: what it puts in the page, and where the focus is after a choice**, by a real press and a real Enter, with its shadow root
 * and with `light`, whose slots distribute (`@verajs/renderer/slots`). The same rows run in jsdom (`tests/select.test.mjs`), where nothing takes the
 * focus by itself.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { slots } from '@verajs/renderer/slots';
import { styles } from '@verajs/styles';
import '@vera-components/select';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, slots, styles]);

let form;
afterEach(() => form.remove());
const mount = async (attributes) => {
  form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = `<vera-select ${attributes} name="tone" aria-label="Tone"><option value="a">Alpha</option><option value="b">Beta</option></vera-select><input name="title" aria-label="Title">`;
  await frames(3);
  const element = form.firstElementChild;
  const root = element.shadowRoot ?? element;
  return { element, title: form.lastElementChild, part: (name) => root.querySelector(`[part="${name}"]`), rows: () => root.querySelectorAll('[part="option"]'), focused: () => root.activeElement ?? document.activeElement };
};
const middle = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
};

it('the first input of the form is the page\'s, and with searchable written later the select\'s own is there, takes the focus and filters', async () => {
  const { element, title, part, rows, focused } = await mount('light');
  expect(form.querySelector('input'), ON).to.equal(title);
  element.setAttribute('searchable', '');
  await until(() => part('search') !== null, `${ON}: the search line`, 2000);
  part('trigger').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => focused() === part('search'), `${ON}: it takes the focus`, 2000);
  await sendKeys({ press: 'b' });
  await until(() => rows().length === 1, `${ON}: one match`, 2000);
  element.close();
  element.removeAttribute('searchable');
  await until(() => part('search') === null, `${ON}: gone again`, 2000);
  expect(form.querySelector('input'), ON).to.equal(title);
});

for (const mode of ['', 'light'])
  for (const by of ['press', 'Enter'])
    it(`${mode || 'shadow'}, by ${by}: a change listener's own focus stays (CONTROL: with none it goes back to the trigger)`, async () => {
      const { element, title, part, rows, focused } = await mount(mode);
      const choose = async (index) => {
        if (by === 'press') {
          await sendMouse({ type: 'click', position: middle(part('trigger')) });
          await until(() => part('menu').getAttribute('data-state') === 'open', `${ON}: open`, 2000);
          await frames(3);
          await sendMouse({ type: 'click', position: middle(rows()[index]) });
        } else {
          part('trigger').focus();
          await sendKeys({ press: 'Enter' });
          await until(() => part('menu').getAttribute('data-state') === 'open', `${ON}: open`, 2000);
          await sendKeys({ press: index === 0 ? 'Home' : 'End' });
          await sendKeys({ press: 'Enter' });
        }
        await until(() => element.value === ['a', 'b'][index], `${ON}: chosen`, 2000);
        await frames(3);
      };
      await choose(0);
      expect(focused(), `${ON}: CONTROL`).to.equal(part('trigger'));
      element.addEventListener('change', () => title.focus(), { once: true });
      await choose(1);
      expect(document.activeElement, ON).to.equal(title);
    });
