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

for (const by of ['press', 'Enter'])
  it(`a button of the page as the trigger, in a box that takes the focus, opened by a press and chosen by ${by}: the focus is on the button, and a change listener's own stays`, async () => {
    form = document.body.appendChild(document.createElement('form'));
    form.innerHTML = '<div tabindex="-1" id="box"><vera-select name="tone" aria-label="Tone"><button type="button" slot="trigger">Tone</button><option value="a">Alpha</option><option value="b">Beta</option></vera-select><input name="title" aria-label="Title"></div>';
    await frames(3);
    const box = form.firstElementChild;
    const [element, title] = box.children;
    const button = element.querySelector('button');
    const part = (name) => element.shadowRoot.querySelector(`[part="${name}"]`);
    const choose = async (index, onBox) => {
      await sendMouse({ type: 'click', position: middle(button) });
      await until(() => part('menu').getAttribute('data-state') === 'open', `${ON}: open`, 2000);
      await frames(3);
      /** Where WebKit on macOS leaves the focus of a pressed button. Another engine gives it to the button, so a script puts it there and opens. */
      if (onBox) {
        element.close();
        await frames(3);
        box.focus();
        element.open();
        await frames(3);
        expect(document.activeElement, `${ON}: CONTROL, on the box`).to.equal(box);
      }
      if (by === 'press') await sendMouse({ type: 'click', position: middle(element.shadowRoot.querySelectorAll('[part="option"]')[index]) });
      else {
        if (!onBox) button.focus();
        const on = onBox ? part('menu') : button;
        for (const key of [index === 0 ? 'Home' : 'End', 'Enter']) on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true }));
      }
      await until(() => element.value === ['a', 'b'][index], `${ON}: chosen`, 2000);
      await frames(3);
    };
    await choose(0, false);
    expect(document.activeElement, `${ON}: as the engine leaves it`).to.equal(button);
    await choose(1, true);
    expect(document.activeElement, `${ON}: from the box`).to.equal(button);
    element.addEventListener('change', () => title.focus(), { once: true });
    await choose(0, true);
    expect(document.activeElement, `${ON}: the listener's`).to.equal(title);
  });

for (const mode of ['', 'light'])
  it(`${mode || 'shadow'}: a field that has the focus while a script opens the list keeps it, after a choice, after Escape, and where a change listener focuses it again (CONTROL: with the focus nowhere it goes to the trigger)`, async () => {
    const { element, title, part, rows, focused } = await mount(mode);
    const open = async (from) => {
      if (from === null) document.activeElement?.blur();
      else from.focus();
      element.open();
      await until(() => part('menu').getAttribute('data-state') === 'open', `${ON}: open`, 2000);
      await frames(3);
    };
    /** By script: a real press on a row would take the focus into the list first. */
    const choose = async (index) => {
      rows()[index].click();
      await until(() => element.value === ['a', 'b'][index], `${ON}: chosen`, 2000);
      await frames(3);
    };
    await open(null);
    await choose(0);
    expect(focused(), `${ON}: CONTROL`).to.equal(part('trigger'));
    await open(title);
    await choose(1);
    expect(document.activeElement, `${ON}: a choice`).to.equal(title);
    await open(title);
    await sendKeys({ press: 'Escape' });
    await until(() => part('menu').getAttribute('data-state') === 'closed', `${ON}: closed`, 2000);
    await frames(3);
    expect(document.activeElement, `${ON}: Escape`).to.equal(title);
    let heard = 0;
    element.addEventListener('change', () => {
      heard++;
      title.focus();
    });
    await open(title);
    await choose(0);
    expect([heard, document.activeElement], `${ON}: a listener that focuses it`).to.deep.equal([1, title]);
  });
