/**
 * **The combobox README's times example, run as it is written there**, in the three engines: opened by a press, narrowed by
 * typing, a row taken, a time typed by hand, a text that is no time, a reset. What is read is what the form would send. The
 * example writes the page's body, so it has a file, and so a page, of its own.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '@vera-components/combobox';
import { ON } from './engine.js';
import { until } from './until.js';

const readme = await (await fetch(new URL('../../packages/components/combobox/README.md', import.meta.url))).text();
const recipes = [...readme.matchAll(/<!-- recipe -->\r?\n```js\r?\n([\s\S]*?)```/g)].map(([, code]) => code).filter((code) => code.includes('type="time"'));
const importLine = "import '@vera-components/combobox';";

/** A fresh page of the example. `sent` holds the `start` of each submit the form let through. */
const mount = async () => {
  new Function(recipes[0].replace(importLine, ''))();
  const form = document.querySelector('form');
  const text = form.querySelector('vera-combobox input:not([type="hidden"])');
  const sent = [];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sent.push(new FormData(form).get('start'));
  });
  const list = () => form.querySelector('[data-vera-part="list"]');
  await until(() => text.getAttribute('role') === 'combobox', `${ON}: served`, 2000);
  return {
    form,
    text,
    sent,
    value: () => new FormData(form).get('start'),
    isOpen: () => list()?.matches(':popover-open') === true,
    rows: () => [...list().querySelectorAll('[role="option"]')].map((row) => row.textContent.trim()),
    list,
  };
};
const press = (node) => {
  const box = node.getBoundingClientRect();
  return sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
};
const retype = async (page, words) => {
  page.text.focus();
  page.text.select();
  /** By name: letters added to the text that was there would find nothing, a few lines on. */
  expect([page.text.selectionStart, page.text.selectionEnd], `${ON}: the whole of "${page.text.value}" is selected`).to.deep.equal([0, page.text.value.length]);
  /**
   * A press at a time, about 35 ms a key. Sent as one burst (`type`, about 10 ms a key), Playwright's WebKit loses letters here:
   * the keydown and the keypress reach the input, nothing prevents them, and no beforeinput follows. 8 bursts of 10 lost
   * some, and none of 30 at 35 to 64 ms a key. A page with the same markup and writes and no combobox lost none in a burst
   * either, so the cause is not known, and this row does not cover a burst.
   */
  for (const letter of words) await sendKeys({ press: letter });
  expect(page.text.value, `${ON}: what was typed`).to.equal(words);
};
const save = (page) => press(page.form.querySelector('button'));

describe('the combobox README: times, typed or chosen', () => {
  it('CONTROL: the example is there once, and imports the combobox alone', () => {
    expect(recipes.length).to.equal(1);
    expect(recipes[0].split(importLine).length).to.equal(2);
    expect(recipes[0].match(/^import /gm).length).to.equal(1);
  });

  it('a press opens every time over a field that holds one; typing narrows; a row taken is sent as HH:MM', async () => {
    const page = await mount();
    expect([page.text.value, page.value(), page.isOpen()], ON).to.deep.equal(['6:15 PM', '18:15', false]);
    await press(page.text);
    await until(page.isOpen, `${ON}: open`, 2000);
    expect(page.rows().length, `${ON}: 8:00 to 20:00 by quarters`).to.equal(49);
    expect(page.list().scrollTop, `${ON}: at the field's own time`).to.be.greaterThan(0);
    await retype(page, '9:3');
    await until(() => page.rows().length === 1, `${ON}: narrowed`, 2000);
    expect(page.rows(), ON).to.deep.equal(['9:30 AM']);
    expect(page.value(), `${ON}: half a time is none, and the old one is gone`).to.equal('');
    await press(page.list().querySelector('[role="option"]'));
    await until(() => page.text.value === '9:30 AM', `${ON}: taken`, 2000);
    await save(page);
    await until(() => page.sent.length > 0, `${ON}: submitted`, 2000);
    expect(page.sent, ON).to.deep.equal(['09:30']);
    await press(page.text);
    await until(page.isOpen, `${ON}: open again`, 2000);
    expect(page.rows().length, `${ON}: every time again`).to.equal(49);
    const active = () => document.getElementById(page.text.getAttribute('aria-activedescendant') ?? '')?.textContent.trim();
    await sendKeys({ press: 'ArrowDown' });
    expect(active(), `${ON}: Down starts at the field's own time`).to.equal('9:30 AM');
    await sendKeys({ press: 'ArrowDown' });
    expect(active(), `${ON}: and goes on from it`).to.equal('9:45 AM');
  });

  it('a time typed by hand, with no space and not in the list, is sent, and is written as the page writes it', async () => {
    const page = await mount();
    await retype(page, '6:20am');
    expect(page.value(), ON).to.equal('06:20');
    await save(page);
    await until(() => page.sent.length > 0, `${ON}: submitted`, 2000);
    expect([page.sent, page.text.value], ON).to.deep.equal([['06:20'], '6:20 AM']);
  });

  it('Enter over a time typed by hand: change comes first, then the submit', async () => {
    const page = await mount();
    const heard = [];
    for (const name of ['change', 'submit']) page.form.addEventListener(name, () => heard.push(`${name} ${page.text.value} ${page.value()}`));
    await retype(page, '6:20am');
    await sendKeys({ press: 'Enter' });
    await until(() => page.sent.length > 0, `${ON}: submitted`, 2000);
    expect(heard, ON).to.deep.equal(['change 6:20 AM 06:20', 'submit 6:20 AM 06:20']);
  });

  it('typed without the space, a time in the list is found', async () => {
    const page = await mount();
    await retype(page, '9:30am');
    await until(() => page.isOpen() && page.rows().length === 1, () => `${ON}: found, not "${page.text.value}", open ${page.isOpen()}, ${page.list() === null ? 'no list' : `${page.rows().length} rows`}, focus on <${document.activeElement?.localName}>`, 2000);
    expect(page.rows(), ON).to.deep.equal(['9:30 AM']);
  });

  it('a text that is no time is not submitted, nor the time before it; emptied, the field is required; mended, it is sent', async () => {
    const page = await mount();
    for (const words of ['6:20', 'soon']) {
      await retype(page, words);
      await sendKeys({ press: 'Enter' });
      expect([page.value(), page.text.validity.customError, page.sent.length], `${ON}: ${words}`).to.deep.equal(['', true, 0]);
      expect(page.text.validationMessage, ON).to.contain('am or pm');
    }
    page.text.select();
    await sendKeys({ press: 'Backspace' });
    expect([page.value(), page.text.validity.valueMissing, page.text.validity.customError], `${ON}: emptied`).to.deep.equal(['', true, false]);
    await retype(page, '6 pm');
    await sendKeys({ press: 'Enter' });
    await until(() => page.sent.length > 0, `${ON}: submitted`, 2000);
    expect(page.sent, ON).to.deep.equal(['18:00']);
  });

  it('a reset puts back the text and the time that is sent', async () => {
    const page = await mount();
    await retype(page, 'soon');
    expect(page.value(), `${ON}: CONTROL`).to.equal('');
    page.form.reset();
    await until(() => page.value() !== '', `${ON}: reset`, 2000);
    expect([page.text.value, page.value(), page.text.validity.valid], ON).to.deep.equal(['6:15 PM', '18:15', true]);
  });
});
