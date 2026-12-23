/**
 * **<vera-time-picker> in the three engines: what jsdom cannot answer.** Real keys and presses open it, choose and close it,
 * where focus is each time, why it closed as `createPicker` says it, a held Enter and the form, what the platform refuses
 * against what is offered, scrolling inside the list only, a label around it, a dialog, a shadow root, right to left, a
 * transformed ancestor, the look, forced colors, and axe-core (its control: axe reports the button with its name taken away).
 * No row reads an accessibility tree, the clock, the time zone or the language: `hour-cycle` and `Intl` give what is expected.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/time-picker';
import { createPicker } from '@verajs/components-utils';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const made = [];
afterEach(async () => {
  for (const node of made.splice(0)) node.remove();
  await emulateMedia({ forcedColors: 'none' });
});

/** Whether this engine has a time field at all: one that has empties a value that is no time. */
const REAL = (() => {
  const field = document.createElement('input');
  field.type = 'time';
  field.value = 'x';
  return field.value === '';
})();
const spoken = (time) => new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'UTC', hourCycle: 'h23' }).format(new Date(`1970-01-01T${time}:00Z`));
const PICKER = (attributes = 'value="09:30"', host = '') => `<vera-time-picker hour-cycle="h23" ${host}><label>Start <input type="time" name="t" ${attributes}></label></vera-time-picker>`;
/** The markup in a holder, or in a shadow root on it. */
const mount = async (markup, shadow = false) => {
  const holder = document.body.appendChild(document.createElement('div'));
  holder.style.padding = '20px';
  made.push(holder);
  const root = shadow ? holder.attachShadow({ mode: 'open' }) : holder;
  root.innerHTML = markup;
  await frame();
  const $ = (selector) => root.querySelector(selector);
  const items = () => [...root.querySelectorAll('[data-vera-part="option"]')];
  const active = () => (shadow ? root : document).activeElement;
  return {
    $,
    items,
    active,
    host: $('vera-time-picker'),
    input: $('input[type="time"]'),
    trigger: $('[data-vera-part="trigger"]'),
    popup: $('[data-vera-part="popup"]'),
    item: (time) => items().find((each) => each.textContent === spoken(time)),
    isOpen: () => $('[data-vera-part="popup"]').matches(':popover-open'),
    on: (time) => active()?.getAttribute('role') === 'option' && active().textContent === spoken(time),
  };
};
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
};
const press = (node) => sendMouse({ type: 'click', position: center(node) });
const opened = (p, time = '09:30') => until(() => p.isOpen() && p.on(time), `${ON}: open, focus on ${time}`, 2000);
const closed = (p) => until(() => !p.isOpen(), `${ON}: closed`, 2000);
const heard = (node) => {
  const log = [];
  for (const type of ['input', 'change']) node.addEventListener(type, () => log.push(type));
  return log;
};

describe('vera-time-picker', () => {
  it('a press on the button opens it on the input\'s time; a time pressed is in the input, said once, and focus is on the button', async () => {
    const p = await mount(PICKER());
    const log = heard(p.host);
    expect(p.isOpen(), `${ON}: CONTROL, closed at first`).to.equal(false);
    await press(p.trigger);
    await opened(p);
    await press(p.item('10:00'));
    await closed(p);
    expect(p.input.value, ON).to.equal('10:00');
    expect(log, ON).to.deep.equal(['input', 'change']);
    expect(p.active() === p.trigger, ON).to.equal(true);
  });

  it('now, pressed for real, is a time the platform takes, and focus is on the button', async () => {
    const p = await mount('<vera-time-picker now-label="Now"><label>Start <input type="time" required></label></vera-time-picker>');
    const minutes = () => new Date().getHours() * 60 + new Date().getMinutes();
    await press(p.trigger);
    await until(() => p.isOpen(), `${ON}: open`, 2000);
    const row = p.popup.querySelector('[role="option"]');
    expect(row.textContent, ON).to.equal('Now');
    const before = minutes();
    await press(row);
    await until(() => !p.isOpen(), `${ON}: closed`, 2000);
    const [hours, rest] = p.input.value.split(':').map(Number);
    /** A minute may turn meanwhile, and midnight pass. */
    expect((hours * 60 + rest - before + 1440) % 1440 <= 1, `${ON}: ${p.input.value}`).to.equal(true);
    expect(p.input.validity.valid, ON).to.equal(true);
    await until(() => p.active() === p.trigger, `${ON}: focus is back on the button`, 2000);
  });

  it('a second press on the button closes it and it stays closed', async () => {
    const p = await mount(PICKER());
    await press(p.trigger);
    await opened(p);
    await press(p.trigger);
    await closed(p);
    await frame();
    expect(p.isOpen(), ON).to.equal(false);
    expect(p.active() === p.trigger, ON).to.equal(true);
  });

  it('Enter and Space on the button open it and on a time choose it, once each; the arrows and Escape write nothing', async () => {
    const p = await mount(PICKER());
    const log = heard(p.host);
    for (const [key, from, to] of [['Enter', '09:30', '10:00'], ['Space', '10:00', '10:30']]) {
      log.length = 0;
      p.trigger.focus();
      await sendKeys({ press: key });
      await opened(p, from);
      await sendKeys({ press: 'ArrowDown' });
      expect(p.on(to), `${ON}: ${key}: moved`).to.equal(true);
      await sendKeys({ press: 'Escape' });
      await closed(p);
      expect(p.active() === p.trigger, `${ON}: ${key}, Escape`).to.equal(true);
      expect([p.input.value, log.length], `${ON}: ${key}, Escape`).to.deep.equal([from, 0]);
      await sendKeys({ press: key });
      await opened(p, from);
      await sendKeys({ press: 'ArrowDown' });
      await sendKeys({ press: key });
      await closed(p);
      await frame();
      expect(p.isOpen(), `${ON}: ${key}'s release does not press the button again`).to.equal(false);
      expect([p.input.value, ...log], `${ON}: ${key}`).to.deep.equal([to, 'input', 'change']);
    }
  });

  it('Space, Alt+ArrowDown and F4 in the input open it, and focus goes back to the input', async () => {
    const p = await mount(PICKER());
    /** Where an engine has no time field it is a text one, and Space is typed in it. */
    for (const key of [...(p.input.type === 'time' ? ['Space'] : []), 'Alt+ArrowDown', 'F4']) {
      p.input.focus();
      await sendKeys({ press: key });
      await opened(p);
      await sendKeys({ press: 'Escape' });
      await closed(p);
      expect(p.active() === p.input, `${ON}: ${key}`).to.equal(true);
    }
  });

  it('an Enter that chooses, held too, does not submit the form from the input (CONTROL: one of its own does)', async () => {
    const p = await mount(`<form>${PICKER()}<button id="send">Send</button></form>`);
    let sent = 0;
    p.$('form').addEventListener('submit', (event) => {
      event.preventDefault();
      sent++;
    });
    p.input.focus();
    await sendKeys({ press: 'Alt+ArrowDown' });
    await opened(p);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ down: 'Enter' });
    await closed(p);
    expect(p.active() === p.input, `${ON}: CONTROL, focus is where Enter submits`).to.equal(true);
    /** A key already down goes down again as a repeat. */
    await sendKeys({ down: 'Enter' });
    await sendKeys({ up: 'Enter' });
    await frame();
    expect([p.input.value, sent], ON).to.deep.equal(['10:00', 0]);
    await sendKeys({ press: 'Enter' });
    await until(() => sent === 1, `${ON}: CONTROL`, 2000);
  });

  it('a press outside closes it, and focus is not taken back; so does focus that leaves the element', async () => {
    const p = await mount(`<button id="else">Elsewhere</button> ${PICKER()} <input id="after" aria-label="After">`);
    await press(p.trigger);
    await opened(p);
    const other = p.$('#else').getBoundingClientRect();
    const over = p.popup.getBoundingClientRect();
    expect(over.top >= other.bottom || over.left >= other.right, `${ON}: CONTROL, the button is not under the list`).to.equal(true);
    await press(p.$('#else'));
    await closed(p);
    expect(p.active() === p.trigger, ON).to.equal(false);
    await press(p.trigger);
    await opened(p);
    p.$('#after').focus();
    await closed(p);
    await frame();
    expect(p.active().id, ON).to.equal('after');
    expect(p.input.value, ON).to.equal('09:30');
  });

  it('Tab from the list goes on past the element and closes it', async () => {
    const p = await mount(`${PICKER()} <input id="after" aria-label="After">`);
    await press(p.trigger);
    await opened(p);
    await sendKeys({ press: 'Tab' });
    await closed(p);
    expect(p.active().id, `${ON}: one stop, the list's box is none`).to.equal('after');
  });

  it('a page that cancels the opening after our listener leaves it closed, and the next one opens', async () => {
    const p = await mount(PICKER());
    p.popup.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true });
    p.input.focus();
    await sendKeys({ press: 'Alt+ArrowDown' });
    await frame();
    expect(p.isOpen(), ON).to.equal(false);
    expect(p.items().length > 0, `${ON}: CONTROL, it had been made ready`).to.equal(true);
    await press(p.trigger);
    await opened(p);
    await sendKeys({ press: 'Escape' });
    await closed(p);
    expect(p.active() === p.trigger, `${ON}: the refused key is not what opened it`).to.equal(true);
  });

  it('the platform takes every time that is offered, and refuses the one left out', async () => {
    const p = await mount(PICKER('min="08:00" max="10:00" step="1800"', 'interval="15"'));
    await press(p.trigger);
    await until(() => p.isOpen(), `${ON}: open`, 2000);
    const times = p.items().map((each) => each.textContent);
    p.input.value = '08:15';
    /** The WebKit that runs these rows may have no time field, and judges nothing then. */
    const judges = p.input.validity.stepMismatch;
    if (ENGINE.name !== 'WebKit') expect(REAL && judges, `${ON}: CONTROL, it refuses 08:15`).to.equal(true);
    const expected = judges ? ['08:00', '08:30', '09:00', '09:30', '10:00'] : ['08:00', '08:15', '08:30', '08:45', '09:00', '09:15', '09:30', '09:45', '10:00'];
    expect(times, ON).to.deep.equal(expected.map(spoken));
    for (const time of expected) {
      p.input.value = time;
      expect(p.input.checkValidity(), `${ON}: ${time}`).to.equal(true);
    }
  });

  it('past midnight: what is offered is valid to the platform too, and midnight is in it', async () => {
    const p = await mount(PICKER('min="23:00" max="00:30" value="23:50"'));
    await press(p.trigger);
    await opened(p, '00:00');
    expect(p.items().map((each) => each.textContent), ON).to.deep.equal(['23:00', '23:30', '00:00', '00:30'].map(spoken));
    if (!REAL) return;
    p.input.value = '12:00';
    expect(p.input.checkValidity(), `${ON}: CONTROL, noon is refused`).to.equal(false);
    for (const time of ['23:00', '00:00', '00:30']) {
      p.input.value = time;
      expect(p.input.checkValidity(), `${ON}: ${time}`).to.equal(true);
    }
  });

  it('the nearest time is focused, not selected, in the middle of the list, and the page does not scroll', async () => {
    const p = await mount(`${PICKER('value="12:10"')}<div style="block-size:3000px"></div>`);
    const before = scrollY;
    await press(p.trigger);
    await opened(p, '12:00');
    expect(p.active().getAttribute('aria-selected'), ON).to.equal('false');
    expect(p.popup.scrollTop > 0 && p.popup.scrollHeight > p.popup.clientHeight, `${ON}: CONTROL, it scrolled`).to.equal(true);
    const [, at] = center(p.active());
    const [, middle] = center(p.popup);
    expect(Math.abs(at - middle) < 4, `${ON}: ${at} beside ${middle}`).to.equal(true);
    expect(scrollY, ON).to.equal(before);
    expect(document.documentElement.scrollHeight > innerHeight, `${ON}: CONTROL, the page could`).to.equal(true);
  });

  it('a real field\'s own list is off while served: the slots are the author\'s, and the taken one stays', async () => {
    const p = await mount(`${PICKER('value="09:30" list="slots"')}<datalist id="slots"><option value="09:15"></option><option value="10:40" disabled></option></datalist>`);
    expect(p.input.list === null, ON).to.equal(true);
    await press(p.trigger);
    await opened(p, '09:15');
    await press(p.item('10:40'));
    await frame();
    expect([p.isOpen(), p.input.value], ON).to.deep.equal([true, '09:30']);
    await press(p.item('09:15'));
    await closed(p);
    expect(p.input.value, `${ON}: CONTROL`).to.equal('09:15');
    const { input, host } = p;
    host.remove();
    await frame();
    expect(input.getAttribute('list'), `${ON}: given back`).to.equal('slots');
  });

  it('in a label around the whole element, a press on a time chooses and focus stays on the button', async () => {
    const p = await mount('<label id="around">Start <vera-time-picker hour-cycle="h23"><input type="time" value="09:30"></vera-time-picker></label>');
    await press(p.trigger);
    await opened(p);
    expect(p.trigger.getAttribute('aria-label'), ON).to.equal('Choose time, Start');
    await press(p.item('10:00'));
    await closed(p);
    await frame();
    expect(p.input.value, ON).to.equal('10:00');
    expect(p.active() === p.trigger, ON).to.equal(true);
    /** A real press, on the label's own text: Firefox did not take a script's `click()` here, after a press elsewhere in the label. */
    const text = document.createRange();
    text.selectNodeContents(p.$('#around').firstChild);
    await sendMouse({ type: 'click', position: center(text) });
    await until(() => p.active() === p.input, `${ON}: CONTROL, the label does go to the input`, 2000);
  });

  it('in a modal dialog Escape closes the list, not the dialog (CONTROL: the next one does)', async () => {
    const p = await mount(`<dialog aria-label="Visit">${PICKER()}</dialog>`);
    const dialog = p.$('dialog');
    dialog.showModal();
    await frame();
    await press(p.trigger);
    await opened(p);
    await sendKeys({ press: 'Escape' });
    await closed(p);
    expect(dialog.open, ON).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await until(() => !dialog.open, `${ON}: CONTROL`, 2000);
  });

  it('in a shadow root: opens, focuses, chooses, finds its slots, and has its look (CONTROL: no look on a plain button there)', async () => {
    const p = await mount(`${PICKER('list="slots"')}<datalist id="slots"><option value="09:30"></option><option value="10:40"></option></datalist><button id="plain">Plain</button>`, true);
    expect(getComputedStyle(p.trigger).display, ON).to.not.equal(getComputedStyle(p.$('#plain')).display);
    await press(p.trigger);
    await opened(p);
    await press(p.item('10:40'));
    await closed(p);
    expect(p.input.value, ON).to.equal('10:40');
    expect(p.active() === p.trigger, ON).to.equal(true);
  });

  it('it is under the input from its start, right to left too, and under a transformed one', async () => {
    expect(CSS.supports('position-area', 'block-end'), `${ON}: CONTROL, the engine places by anchor`).to.equal(true);
    for (const [style, edge] of [['', 'left'], ['direction:rtl', 'right'], ['transform:translate(30px, 20px)', 'left']]) {
      const p = await mount(`<div style="inline-size:700px;${style}">${PICKER()}</div>`);
      await press(p.trigger);
      await opened(p);
      await until(() => Math.abs(p.popup.getBoundingClientRect()[edge] - p.input.getBoundingClientRect()[edge]) < 2, `${ON}: ${style || 'plain'}: ${edge} edges meet`, 2000);
      const gap = p.popup.getBoundingClientRect().top - p.input.getBoundingClientRect().bottom;
      expect(gap >= 0 && gap < 12, `${ON}: ${style || 'plain'}: ${gap}px under it`).to.equal(true);
      made.pop().remove();
    }
  });

  it('a part that runs the other way than the page, near either side: the popup is in the window, beside its input', async function () {
    this.timeout(20000);
    /** Taken back however the row ends. */
    made.push({ remove: () => document.documentElement.removeAttribute('dir') });
    for (const page of ['ltr', 'rtl'])
      for (const way of ['ltr', 'rtl'])
        for (const side of ['left', 'right']) {
          document.documentElement.dir = page;
          const p = await mount(`<div dir="${way}" style="position:absolute;top:20px;${side}:4px">${PICKER()}</div>`);
          await press(p.trigger);
          await opened(p);
          await frame();
          const said = `${ON}: ${way} in ${page}, at the ${side}, the field's own direction ${getComputedStyle(p.input).direction}`;
          expect(p.popup.hasAttribute('data-vera-crossed'), `${said}: CONTROL, marked where they differ`).to.equal(way !== page);
          const [a, b] = [p.popup.getBoundingClientRect(), p.input.getBoundingClientRect()];
          expect(a.left >= -0.5 && a.right <= document.documentElement.clientWidth + 0.5, `${said}: in the window, ${a.left} to ${a.right}`).to.equal(true);
          expect(a.top >= b.bottom || a.bottom <= b.top, `${said}: not over it`).to.equal(true);
          p.popup.hidePopover();
          p.host.remove();
          await frame();
          expect(p.popup.hasAttribute('data-vera-crossed'), `${said}: taken off at release`).to.equal(false);
          made.pop().remove();
        }
  });

  it('a page rule of one element wins over the look, the look can be dropped, and a press has 24px (CONTROL: it was there)', async () => {
    const p = await mount(`<div style="font-size:8px">${PICKER()}</div>`);
    await press(p.trigger);
    await opened(p);
    for (const node of [p.trigger, p.active()]) {
      const box = node.getBoundingClientRect();
      expect(Math.min(box.width, box.height) >= 23.99, `${ON}: ${box.width}x${box.height}`).to.equal(true);
    }
    const page = document.head.appendChild(document.createElement('style'));
    made.push(page);
    expect(getComputedStyle(p.trigger).borderTopWidth, `${ON}: CONTROL`).to.equal('1px');
    page.textContent = 'button{border:5px solid red}';
    expect(getComputedStyle(p.trigger).borderTopWidth, ON).to.equal('5px');
    page.textContent = '';
    p.host.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle(p.trigger).display, ON).to.not.equal('inline-grid');
    p.popup.hidePopover();
    expect(getComputedStyle(p.popup).display, `${ON}: still a closed popover`).to.equal('none');
  });

  it('createPicker says why it closed: Escape, a press outside, the button, focus, a script', async () => {
    const p = await mount('<button id="else">Elsewhere</button> <x-picker><input aria-label="Plain"></x-picker> <input id="after" aria-label="After">');
    const log = [];
    const picker = createPicker({
      host: p.$('x-picker'),
      input: p.$('x-picker input'),
      name: 'demo',
      opens: 'dialog',
      icon: 'M4 4h16',
      popup: null,
      words: () => 'Choose',
      prepare: () => true,
      focus: () => picker.popup.firstElementChild.focus(),
      follow: () => {},
      closed: (why) => log.push(why),
    });
    picker.popup.innerHTML = '<button type="button">Inside</button>';
    try {
      for (const [why, close] of [
        ['escape', () => sendKeys({ press: 'Escape' })],
        ['outside', () => press(p.$('#else'))],
        ['trigger', () => press(picker.trigger)],
        ['focus', () => p.$('#after').focus()],
        ['unknown', () => picker.popup.hidePopover()],
      ]) {
        log.length = 0;
        picker.trigger.focus();
        await sendKeys({ press: 'Enter' });
        await until(() => picker.shown() && picker.popup.contains(document.activeElement), `${ON}: ${why}: open`, 2000);
        /** Where the engine puts it, the popover must not be over what is pressed. */
        Object.assign(picker.popup.style, { position: 'fixed', inset: 'auto 0 0 auto', margin: '0' });
        await close();
        await until(() => !picker.shown(), `${ON}: ${why}: closed`, 2000);
        await frame();
        expect(log, ON).to.deep.equal([why]);
      }
    } finally {
      picker.release();
    }
  });

  it('in forced colors the chosen time still stands out (CONTROL: an engine that has them)', async () => {
    await emulateMedia({ forcedColors: 'active' });
    if (!matchMedia('(forced-colors:active)').matches) {
      expect(ENGINE.name, `${ON}: CONTROL, only WebKit has none`).to.equal('WebKit');
      return;
    }
    const p = await mount(PICKER());
    await press(p.trigger);
    await opened(p);
    expect(getComputedStyle(p.item('09:30')).backgroundColor, ON).to.not.equal(getComputedStyle(p.item('11:30')).backgroundColor);
  });

  it('axe finds nothing, closed or open (CONTROL: it reports the button with no name)', async () => {
    const p = await mount(`<main>${PICKER()}</main>`);
    const faults = async () => (await globalThis.axe.run(p.$('main'), { resultTypes: ['violations'] })).violations.map((found) => found.id);
    expect(p.trigger.popoverTargetElement === p.popup, ON).to.equal(true);
    expect(await faults(), ON).to.deep.equal([]);
    await press(p.trigger);
    await opened(p);
    /**
     * Faded in: no animation left and the opacity at 1, both. The opacity alone passes at once in Firefox, where an
     * anchored popover with position-try fallbacks reads 1 all through its fade (BROWSER-LEDGER); getAnimations()
     * flushes style first, so the fade is listed from its start.
     */
    await until(() => p.popup.getAnimations().length === 0 && getComputedStyle(p.popup).opacity === '1', `${ON}: faded in`, 2000);
    expect(await faults(), `${ON}: open`).to.deep.equal([]);
    p.trigger.removeAttribute('aria-label');
    expect(await faults(), `${ON}: CONTROL`).to.include('button-name');
  });

  it('what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
    const p = await mount(PICKER());
    for (const node of [p.host, p.trigger]) {
      expect(getComputedStyle(node).display, `${ON}: CONTROL`).to.not.equal('none');
      node.hidden = true;
      expect(getComputedStyle(node).display, ON).to.equal('none');
      node.hidden = false;
    }
  });
});
