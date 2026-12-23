/**
 * **The calendar README's typed date, run as it is written there**, in the three engines: opened by a press with the focus
 * left in the text, typed, chosen, refused in words, by the keys, in two languages' orders. What is read is what the form
 * would send. The example writes the page's body, so it has a file, and so a page, of its own.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { anchor } from '@verajs/hooks/anchor';
import { lightDismiss } from '@verajs/hooks/light-dismiss';
import '@vera-components/calendar';
import { ON } from './engine.js';
import { until } from './until.js';

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const readme = await (await fetch(new URL('../../packages/components/calendar/README.md', import.meta.url))).text();
const recipes = [...readme.matchAll(/<!-- recipe -->\r?\n```js\r?\n([\s\S]*?)```/g)].map(([, code]) => code).filter((code) => code.includes('type="date"'));
const YEAR = new Date().getFullYear();

/** `own` is added to the example's date input. */
const run = (own = '') => new Function('wire', 'renderer', 'anchor', 'lightDismiss', recipes[0].replace(/^import .*$/gm, '').replace('name="due"', `name="due"${own}`))(wire, renderer, anchor, lightDismiss);
const parts = () => {
  const form = document.querySelector('form');
  const text = form.querySelector('[role="combobox"]');
  const popup = form.querySelector('[role="dialog"]');
  const sent = [];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sent.push(new FormData(form).get('due'));
  });
  const day = (iso) => popup.querySelector(`td[data-date="${iso}"]`);
  return { form, text, popup, sent, day, value: () => new FormData(form).get('due'), isOpen: () => popup.matches(':popover-open') };
};
const mount = async (lang = 'en-US', own = '') => {
  document.documentElement.lang = lang;
  run(own);
  const page = parts();
  await until(() => page.day('2026-10-03') !== null, `${ON}: the calendar is drawn`, 3000);
  return page;
};
afterEach(() => {
  document.documentElement.lang = 'en-US';
});
const press = (node) => {
  const box = node.getBoundingClientRect();
  return sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
};
const retype = async (page, words) => {
  page.text.focus();
  page.text.select();
  await sendKeys({ type: words });
};

describe('the calendar README: a date, typed or chosen', () => {
  it('CONTROL: the example is there once', () => {
    expect(recipes.length).to.equal(1);
    expect(recipes[0].match(/^import /gm).length).to.equal(5);
  });

  it('a press opens the calendar under the text and leaves the focus in it, a second press too; a day chosen is shown and sent', async () => {
    const page = await mount();
    expect([page.text.value, page.value(), page.isOpen()], ON).to.deep.equal(['Sat, Oct 3, 2026', '2026-10-03', false]);
    for (const time of ['first', 'second']) {
      await press(page.text);
      await until(page.isOpen, `${ON}: open at the ${time} press`, 2000);
      expect([document.activeElement === page.text, page.text.getAttribute('aria-expanded')], `${ON}: ${time}`).to.deep.equal([true, 'true']);
    }
    expect(page.popup.getBoundingClientRect().top >= page.text.getBoundingClientRect().bottom, `${ON}: under it`).to.equal(true);
    await press(page.day('2026-10-15'));
    await until(() => page.text.value === 'Thu, Oct 15, 2026', () => `${ON}: chosen, the text is ${page.text.value}`, 2000);
    expect([page.isOpen(), document.activeElement === page.text], ON).to.deep.equal([false, true]);
    await press(page.form.querySelector(':scope > button'));
    await until(() => page.sent.length > 0, `${ON}: submitted`, 2000);
    expect(page.sent, ON).to.deep.equal(['2026-10-15']);
  });

  it('typed by hand, the calendar follows, and Enter writes the date out and sends it', async () => {
    const page = await mount();
    await press(page.text);
    await retype(page, 'nov 4');
    await until(() => page.day(`${YEAR}-11-04`)?.getAttribute('aria-selected') === 'true', `${ON}: the calendar shows it`, 2000);
    expect([page.value(), page.isOpen()], ON).to.deep.equal([`${YEAR}-11-04`, true]);
    await sendKeys({ press: 'Enter' });
    await until(() => page.sent.length > 0, `${ON}: submitted`, 2000);
    expect([page.sent, page.isOpen()], ON).to.deep.equal([[`${YEAR}-11-04`], false]);
    expect(page.text.value, ON).to.contain(`Nov 4, ${YEAR}`);
  });

  it('half a date, or one that is none, is kept as typed, refused in words and not sent; nor is the date before it', async () => {
    const page = await mount();
    for (const words of ['Oct', 'Feb 30', '13/1', 'soon']) {
      await retype(page, words);
      await sendKeys({ press: 'Enter' });
      expect([page.text.value, page.value(), page.sent.length, page.text.validity.customError], `${ON}: ${words}`).to.deep.equal([words, '', 0, true]);
      expect(page.text.validationMessage, `${ON}: ${words}`).to.contain('not a date').and.to.contain('Dec 31, 2026');
    }
    page.text.select();
    await sendKeys({ press: 'Backspace' });
    expect([page.value(), page.text.validity.valueMissing, page.text.validity.customError], `${ON}: emptied`).to.deep.equal(['', true, false]);
    await retype(page, '2026-12-01');
    await sendKeys({ press: 'Enter' });
    await until(() => page.sent.length > 0, `${ON}: mended`, 2000);
    expect(page.sent, ON).to.deep.equal(['2026-12-01']);
  });

  it("numbers are in the language's own order", async () => {
    for (const [lang, iso] of [['en-US', `${YEAR}-03-04`], ['en-GB', `${YEAR}-04-03`]]) {
      const page = await mount(lang);
      await retype(page, '3/4');
      expect(page.value(), `${ON}: ${lang}`).to.equal(iso);
    }
  });

  it('Down goes into the calendar at the chosen day, Escape comes back and changes nothing, and Enter there chooses', async () => {
    const page = await mount();
    page.text.focus();
    await sendKeys({ press: 'ArrowDown' });
    expect(document.activeElement.getAttribute('data-date'), ON).to.equal('2026-10-03');
    await sendKeys({ press: 'Escape' });
    await until(() => !page.isOpen(), `${ON}: closed`, 2000);
    expect([document.activeElement === page.text, page.value()], ON).to.deep.equal([true, '2026-10-03']);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'ArrowRight' });
    await until(() => document.activeElement.getAttribute('data-date') === '2026-10-04', `${ON}: the day after`, 2000);
    await sendKeys({ press: 'Enter' });
    await until(() => page.value() === '2026-10-04', `${ON}: chosen`, 2000);
    expect([page.text.value, page.isOpen(), document.activeElement === page.text, page.sent.length], ON).to.deep.equal(['Sun, Oct 4, 2026', false, true, 0]);
  });

  it('Tab and a press outside close it, and the focus goes where it was going', async () => {
    const page = await mount();
    const button = page.form.querySelector(':scope > button');
    button.type = 'button';
    await press(page.text);
    await until(page.isOpen, `${ON}: open`, 2000);
    await sendKeys({ press: 'Tab' });
    expect([page.isOpen(), page.popup.contains(document.activeElement)], `${ON}: Tab`).to.deep.equal([false, false]);
    await press(page.text);
    await until(page.isOpen, `${ON}: open again`, 2000);
    await sendMouse({ type: 'click', position: [innerWidth - 5, innerHeight - 5] });
    await until(() => !page.isOpen(), `${ON}: a press outside`, 2000);
  });

  it("the input's min and max hold for the text and for the calendar", async () => {
    const page = await mount('en-US', ' min="2026-10-02" max="2026-10-20"');
    expect(['01', '02', '20', '21'].map((day) => page.day(`2026-10-${day}`).getAttribute('aria-disabled')), ON).to.deep.equal(['true', null, null, 'true']);
    for (const [words, refused] of [['2026-10-01', true], ['2026-10-02', false], ['2026-10-20', false], ['2026-10-21', true]]) {
      await retype(page, words);
      expect(page.text.validity.customError, `${ON}: ${words}`).to.equal(refused);
    }
    expect(page.text.validationMessage, ON).to.contain('cannot be chosen');
  });

  it('a reset puts back the text, the date that is sent, and the calendar', async () => {
    const page = await mount();
    await retype(page, 'soon');
    expect(page.value(), `${ON}: CONTROL`).to.equal('');
    page.form.reset();
    await until(() => page.value() !== '', `${ON}: reset`, 2000);
    expect([page.text.value, page.value(), page.text.validity.valid], ON).to.deep.equal(['Sat, Oct 3, 2026', '2026-10-03', true]);
  });

  it("half a date already in the platform's input is not taken away: the text field comes once it is finished or left", async () => {
    const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'validity');
    let half = true;
    Object.defineProperty(HTMLInputElement.prototype, 'validity', { configurable: true, get() {
      return half && this.getAttribute('type') === 'date' ? { badInput: true } : own.get.call(this);
    } });
    try {
      run();
      const date = document.querySelector('input[name="due"]');
      date.dispatchEvent(new Event('blur'));
      /** By the attribute: WebKit on Windows has no date input, and says "text". */
      expect([date.getAttribute('type'), document.querySelector('[role="combobox"]')], `${ON}: still half`).to.deep.equal(['date', null]);
      half = false;
      date.dispatchEvent(new Event('blur'));
      expect([date.getAttribute('type'), document.querySelector('[role="combobox"]').value], `${ON}: finished`).to.deep.equal(['hidden', 'Sat, Oct 3, 2026']);
    } finally {
      Object.defineProperty(HTMLInputElement.prototype, 'validity', own);
    }
  });

  it('axe: open, it has no violation; CONTROL: with no label it has one', async () => {
    const page = await mount();
    await press(page.text);
    await until(page.isOpen, `${ON}: open`, 2000);
    const found = async () => (await window.axe.run(page.form, { resultTypes: ['violations'] })).violations.map(({ id }) => id);
    expect(await found(), ON).to.deep.equal([]);
    page.form.querySelector('label').replaceWith(page.text);
    expect(await found(), `${ON}: CONTROL`).to.include('label');
  });
});
