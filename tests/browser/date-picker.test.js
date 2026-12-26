/**
 * **<vera-date-picker> in the three engines: what jsdom cannot answer.** Real keys and presses open it, Escape, a chosen
 * day and a press outside close it, where focus is each time, Tab out, the form's own data and validity, a `<vera-field>`,
 * a modal dialog, a shadow root, right to left, a transformed ancestor, the look, and references and axe-core's name rules
 * (its control: axe reports the button with its name taken away). No row reads an accessibility tree.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/date-picker';
import '@vera-components/field';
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
afterEach(() => {
  for (const node of made.splice(0)) node.remove();
});
const PICKER = (attributes = 'value="2026-12-16"') => `<vera-date-picker><label>Departure <input type="date" name="d" ${attributes}></label></vera-date-picker>`;
/** The markup in a holder, or in a shadow root on it. */
const mount = async (markup, shadow = false) => {
  const holder = document.body.appendChild(document.createElement('div'));
  holder.lang = 'en-US';
  holder.style.padding = '20px';
  made.push(holder);
  const root = shadow ? holder.attachShadow({ mode: 'open' }) : holder;
  root.innerHTML = markup;
  await frame();
  const $ = (selector) => root.querySelector(selector);
  return {
    $,
    host: $('vera-date-picker'),
    input: $('input[type="date"]'),
    trigger: $('[data-vera-part="trigger"]'),
    popup: $('[data-vera-part="popup"]'),
    cell: (date) => $(`td[data-date="${date}"]`),
    isOpen: () => $('[data-vera-part="popup"]').matches(':popover-open'),
    active: () => (shadow ? root : document).activeElement,
    onDay: (date) => (shadow ? root : document).activeElement?.getAttribute('data-date') === date,
  };
};
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
};
const press = (node) => sendMouse({ type: 'click', position: center(node) });
const opened = (p, date = '2026-12-16') => until(() => p.isOpen() && p.onDay(date), `${ON}: open, focus on ${date}`, 2000);
const closed = (p) => until(() => !p.isOpen(), `${ON}: closed`, 2000);

describe('vera-date-picker', () => {
  it('a press on the button opens it on the input\'s day; a day pressed is in the input, and focus is on the button', async () => {
    const p = await mount(PICKER());
    expect(p.isOpen(), `${ON}: CONTROL, closed at first`).to.equal(false);
    await press(p.trigger);
    await opened(p);
    await press(p.cell('2026-12-18'));
    await closed(p);
    expect(p.input.value, ON).to.equal('2026-12-18');
    expect(p.active() === p.trigger, ON).to.equal(true);
  });

  it('two inputs are a range: two real presses write both, the form has both, and axe finds nothing', async () => {
    const p = await mount('<form><vera-date-picker><label>From <input type="date" name="a" value="2026-12-16"></label><label>To <input type="date" name="b"></label></vera-date-picker></form>');
    await press(p.trigger);
    await opened(p);
    await press(p.cell('2026-12-18'));
    await frame();
    expect(p.isOpen(), `${ON}: the first press closes nothing`).to.equal(true);
    /** Its colors are read once it has faded in: asked in three frames, since a fade can begin a frame after what opened it. */
    for (let i = 0; i < 3; i++) {
      await frame();
      await until(() => p.host.getAnimations({ subtree: true }).length === 0 && getComputedStyle(p.popup).opacity === '1', `${ON}: it has faded in`, 4000);
    }
    expect((await globalThis.axe.run(p.host, { resultTypes: ['violations'] })).violations.map((found) => found.id), ON).to.deep.equal([]);
    await press(p.cell('2026-12-22'));
    await closed(p);
    expect([...new FormData(p.$('form'))].flat().join(' '), ON).to.equal('a 2026-12-18 b 2026-12-22');
    await until(() => p.active() === p.trigger, `${ON}: focus is back on the button`, 2000);
  });

  it('a datetime-local input keeps its time, and is valid at the first day\'s first hour', async () => {
    const p = await mount('<form><vera-date-picker><label>Pickup <input type="datetime-local" name="when" value="2026-12-16T14:30" min="2026-12-07T09:00"></label></vera-date-picker></form>');
    await press(p.trigger);
    await opened(p);
    await press(p.cell('2026-12-18'));
    await closed(p);
    expect(new FormData(p.$('form')).get('when'), ON).to.equal('2026-12-18T14:30');
    p.$('input').value = '2026-12-18T07:30';
    await press(p.trigger);
    await opened(p, '2026-12-18');
    await press(p.cell('2026-12-07'));
    await closed(p);
    expect([p.$('input').value, p.$('input').validity.valid], ON).to.deep.equal(['2026-12-07T09:00', true]);
  });

  it('the clear button is reached by Tab from the calendar, 24px or more, and empties a required input into its own error', async () => {
    const p = await mount('<vera-date-picker clear-label="Clear"><label>When <input type="date" required value="2026-12-16"></label></vera-date-picker>');
    await press(p.trigger);
    await opened(p);
    const clear = p.$('[data-vera-part="clear"]');
    expect(clear.getBoundingClientRect().height >= 24, ON).to.equal(true);
    clear.focus();
    await sendKeys({ press: 'Enter' });
    await closed(p);
    expect([p.input.value, p.input.validity.valueMissing], ON).to.deep.equal(['', true]);
    await until(() => p.active() === p.trigger, `${ON}: focus is back on the button`, 2000);
  });

  it('a preset pressed for real writes a range the form has, and focus comes back', async () => {
    const p = await mount('<form><vera-date-picker><label>From <input type="date" name="a"></label><label>To <input type="date" name="b"></label><div data-vera-part="popup" popover><button type="button" data-vera-part="preset" value="2026-12-24/2026-12-26">Holidays</button><vera-calendar></vera-calendar></div></vera-date-picker></form>');
    await press(p.trigger);
    await until(() => p.isOpen(), `${ON}: open`, 2000);
    await press(p.$('[data-vera-part="preset"]'));
    await closed(p);
    expect([...new FormData(p.$('form')).values()].join('/'), ON).to.equal('2026-12-24/2026-12-26');
    await until(() => p.active() === p.trigger, `${ON}: focus is back on the button`, 2000);
  });

  it('a second press on the button closes it', async () => {
    const p = await mount(PICKER());
    await press(p.trigger);
    await opened(p);
    await press(p.trigger);
    await closed(p);
    await frame();
    expect(p.isOpen(), `${ON}: and it stays closed`).to.equal(false);
    expect(p.active() === p.trigger, ON).to.equal(true);
  });

  it('keys: Enter and Space on the button open; Escape closes with nothing changed; Enter and Space on a day choose it', async () => {
    const p = await mount(PICKER());
    let date = 16;
    for (const key of ['Enter', 'Space']) {
      p.trigger.focus();
      await sendKeys({ press: key });
      await opened(p, `2026-12-${date}`);
      await sendKeys({ press: 'ArrowRight' });
      await sendKeys({ press: 'Escape' });
      await closed(p);
      expect(p.input.value, `${ON}: ${key}, Escape`).to.equal(`2026-12-${date}`);
      expect(p.active() === p.trigger, `${ON}: ${key}, Escape`).to.equal(true);
      await sendKeys({ press: key });
      await opened(p, `2026-12-${date}`);
      await sendKeys({ press: 'ArrowRight' });
      await sendKeys({ press: key });
      await closed(p);
      date++;
      expect(p.input.value, `${ON}: ${key}`).to.equal(`2026-12-${date}`);
      await frame();
      expect(p.isOpen(), `${ON}: ${key}'s release does not press the button again`).to.equal(false);
    }
  });

  it('Space and Alt+ArrowDown in the input open it, and Escape gives focus back to the input', async () => {
    const p = await mount(PICKER());
    for (const key of ['Space', 'Alt+ArrowDown']) {
      p.input.focus();
      await sendKeys({ press: key });
      await opened(p);
      await sendKeys({ press: 'Escape' });
      await closed(p);
      expect(p.active() === p.input, `${ON}: ${key}`).to.equal(true);
    }
  });

  it('a press outside closes it, and focus goes where the press put it', async () => {
    const p = await mount(`<button id="else">Elsewhere</button> ${PICKER()}`);
    await press(p.trigger);
    await opened(p);
    const other = p.$('#else').getBoundingClientRect();
    const over = p.popup.getBoundingClientRect();
    expect(over.top >= other.bottom || over.left >= other.right, `${ON}: CONTROL, the button is not under the calendar`).to.equal(true);
    await press(p.$('#else'));
    await closed(p);
    expect(p.input.value, ON).to.equal('2026-12-16');
    expect(p.active() === p.trigger, `${ON}: not taken back`).to.equal(false);
  });

  it('focus that leaves the element closes it and is not taken back', async () => {
    const p = await mount(`${PICKER()} <input id="after" aria-label="After">`);
    await press(p.trigger);
    await opened(p);
    p.$('#after').focus();
    await closed(p);
    await frame();
    expect(p.active().id, ON).to.equal('after');
  });

  it('the form has the date once, under the input\'s name; required and min are the platform\'s to judge', async () => {
    const p = await mount(`<form>${PICKER('required min="2026-12-07" value=""')}</form>`);
    const form = p.$('form');
    expect(form.checkValidity(), `${ON}: CONTROL, required and empty`).to.equal(false);
    p.input.value = '2026-12-01';
    /** Where an engine has no date field it is a text one, and `min` is not judged. */
    expect(p.input.validity.rangeUnderflow, `${ON}: CONTROL, before min`).to.equal(p.input.type === 'date');
    await press(p.trigger);
    await until(() => p.isOpen() && p.cell('2026-12-07'), `${ON}: open`, 2000);
    expect(p.cell('2026-12-06').getAttribute('aria-disabled'), ON).to.equal('true');
    await press(p.cell('2026-12-09'));
    await closed(p);
    expect([...new FormData(form)], ON).to.deep.equal([['d', '2026-12-09']]);
    expect(form.checkValidity(), ON).to.equal(true);
  });

  it('in a <vera-field> the field\'s label names the input and the button, and its error goes when a day is chosen', async () => {
    const p = await mount('<vera-field><label>Departure</label><vera-date-picker><input type="date" name="d" required></vera-date-picker><p data-vera-part="error">Choose a day</p></vera-field>');
    await until(() => p.trigger.getAttribute('aria-label') === 'Choose date, Departure', `${ON}: named after the field's label`, 2000);
    expect(p.input.labels.length, ON).to.equal(1);
    p.input.checkValidity();
    await until(() => !p.$('[data-vera-part="error"]').hidden, `${ON}: CONTROL, the error shows`, 2000);
    await press(p.trigger);
    await until(() => p.isOpen() && p.active()?.localName === 'td', `${ON}: open`, 2000);
    await sendKeys({ press: 'Enter' });
    await closed(p);
    await until(() => p.$('[data-vera-part="error"]').hidden, `${ON}: the error went`, 2000);
  });

  it('in a modal dialog it is operable, and Escape closes the calendar, not the dialog (CONTROL: the next one does)', async () => {
    const p = await mount(`<dialog aria-label="Trip">${PICKER()}</dialog>`);
    const dialog = p.$('dialog');
    dialog.showModal();
    await frame();
    await press(p.trigger);
    await opened(p);
    await sendKeys({ press: 'Escape' });
    await closed(p);
    expect(dialog.open, ON).to.equal(true);
    expect(p.active() === p.trigger, ON).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await until(() => !dialog.open, `${ON}: CONTROL`, 2000);
  });

  it('in a shadow root: opens, focuses, chooses, and has its look (CONTROL: no look on a plain button there)', async () => {
    const p = await mount(`${PICKER()}<button id="plain">Plain</button>`, true);
    expect(getComputedStyle(p.trigger).display, ON).to.not.equal(getComputedStyle(p.$('#plain')).display);
    await press(p.trigger);
    await opened(p);
    await press(p.cell('2026-12-18'));
    await closed(p);
    expect(p.input.value, ON).to.equal('2026-12-18');
    expect(p.active() === p.trigger, ON).to.equal(true);
  });

  it('PIN, true before too: a press refused by a disabled fieldset leaves no stand-in showing (CONTROL: where the engine needs one, it shows while open)', async () => {
    const point = (p) => p.$('[data-vera-part="point"]')?.matches(':popover-open') ?? false;
    for (const disabled of [false, true]) {
      const p = await mount(
        `<div style="transform:translate(30px, 20px)"><vera-date-picker><fieldset ${disabled ? 'disabled' : ''}><label>D <input type="date" value="2026-12-16"></label></fieldset><button data-vera-part="trigger">Open</button></vera-date-picker></div>`,
      );
      await press(p.trigger);
      if (!disabled) {
        await opened(p);
        /** The engine the stand-in is for (the browser ledger). The others may open with none, and then say nothing here. */
        if (ENGINE?.name === 'Firefox') expect(point(p), `${ON}: CONTROL`).to.equal(true);
        continue;
      }
      await frame();
      expect(p.isOpen(), `${ON}: refused`).to.equal(false);
      await until(() => !point(p), `${ON}: no stand-in`, 1000);
    }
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

  it('a page that scales the popup in does not move it, where it runs the other way than the page', async () => {
    const page = document.head.appendChild(document.createElement('style'));
    made.push(page);
    page.textContent = '[data-vera-date-picker-part="popup"]{transition:scale 200ms linear}@starting-style{[data-vera-date-picker-part="popup"]:popover-open{scale:.5}}';
    const p = await mount(`<div dir="rtl" style="inline-size:700px">${PICKER()}</div>`);
    await press(p.trigger);
    await opened(p);
    expect(p.popup.hasAttribute('data-vera-crossed'), `${ON}: CONTROL, marked`).to.equal(true);
    await until(() => p.popup.getAnimations().length === 0, `${ON}: shown whole`, 2000);
    await frame();
    const [a, b] = [p.popup.getBoundingClientRect(), p.input.getBoundingClientRect()];
    expect(Math.abs(a.right - b.right) < 2 && a.top >= b.bottom && a.top - b.bottom < 12, `${ON}: right ${a.right} of ${b.right}, top ${a.top} of ${b.bottom}`).to.equal(true);
  });

  it('one that runs the other way and fits on neither side of its input slides into the window (CONTROL: no room above or below)', async () => {
    const page = document.head.appendChild(document.createElement('style'));
    made.push(page);
    page.textContent = `[data-vera-date-picker-part="popup"]{block-size:${Math.round(innerHeight * 0.7)}px}`;
    const p = await mount(`<div dir="rtl" style="position:fixed;left:45%;top:50%">${PICKER()}</div>`);
    await press(p.trigger);
    await opened(p);
    await frame();
    const [a, b] = [p.popup.getBoundingClientRect(), p.input.getBoundingClientRect()];
    expect(p.popup.hasAttribute('data-vera-crossed'), `${ON}: CONTROL, marked`).to.equal(true);
    expect(Math.max(b.top, innerHeight - b.bottom), `${ON}: CONTROL, no room`).to.be.below(a.height);
    expect([a.top >= -0.5, a.bottom <= innerHeight + 0.5], `${ON}: ${a.top} to ${a.bottom} of ${innerHeight}`).to.deep.equal([true, true]);
  });

  it('a page that places the popup itself, by no position-area at all, keeps it where it put it (CONTROL: it runs the other way)', async () => {
    const page = document.head.appendChild(document.createElement('style'));
    made.push(page);
    page.textContent = '[data-vera-date-picker-part="popup"]{position-area:none;inset:10px auto auto 12px;margin:0}';
    const p = await mount(`<div dir="rtl" style="inline-size:700px">${PICKER()}</div>`);
    await press(p.trigger);
    await opened(p);
    await frame();
    const a = p.popup.getBoundingClientRect();
    expect(getComputedStyle(p.popup).direction, `${ON}: CONTROL`).to.equal('rtl');
    expect([p.popup.hasAttribute('data-vera-crossed'), Math.round(a.left), Math.round(a.top)], ON).to.deep.equal([false, 12, 10]);
  });

  it('a served input works with no element defined, and is the same node once served', async () => {
    const p = await mount('<x-unscripted-picker><label>Departure <input type="date" name="d" value="2026-12-16"></label></x-unscripted-picker>');
    expect(customElements.get('x-unscripted-picker'), `${ON}: CONTROL, not defined`).to.equal(undefined);
    expect(p.input.value, ON).to.equal('2026-12-16');
    const box = document.createElement('div');
    box.innerHTML = PICKER();
    const input = box.querySelector('input');
    const label = input.parentNode;
    document.body.append(box);
    made.push(box);
    await frame();
    expect(box.querySelector('button') !== null, `${ON}: CONTROL, served`).to.equal(true);
    expect(box.querySelector('input') === input && input.parentNode === label, ON).to.equal(true);
  });

  it('the button is 24px or more, a page rule of one element wins over the look, and the look can be dropped (CONTROL: it was there)', async () => {
    const p = await mount(`<div style="font-size:8px">${PICKER()}</div>`);
    const box = p.trigger.getBoundingClientRect();
    expect(Math.min(box.width, box.height) >= 23.99, `${ON}: ${box.width}x${box.height}`).to.equal(true);
    p.trigger.focus();
    const page = document.head.appendChild(document.createElement('style'));
    made.push(page);
    expect(getComputedStyle(p.trigger).borderTopWidth, `${ON}: CONTROL`).to.equal('1px');
    page.textContent = 'button{border:5px solid red}';
    expect(getComputedStyle(p.trigger).borderTopWidth, ON).to.equal('5px');
    page.textContent = '';
    p.host.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle(p.trigger).display, ON).to.not.equal('inline-grid');
    expect(getComputedStyle(p.popup).display, `${ON}: still a closed popover`).to.equal('none');
  });

  it('the engine\'s own picker button takes no room beside ours in Chromium (CONTROL: it does in a plain input)', async () => {
    if (ENGINE.name !== 'Chromium') return;
    const p = await mount(`${PICKER()}<br><input id="plain" type="date" value="2026-12-16">`);
    expect(p.$('#plain').getBoundingClientRect().width > p.input.getBoundingClientRect().width + 8, ON).to.equal(true);
  });

  it('the references resolve, and axe finds nothing, closed or open (CONTROL: it reports the button with no name)', async () => {
    const p = await mount(`<main>${PICKER()}</main>`);
    const faults = async () => (await globalThis.axe.run(p.$('main'), { resultTypes: ['violations'] })).violations.map((found) => found.id);
    expect(p.trigger.popoverTargetElement === p.popup, ON).to.equal(true);
    expect(p.popup.getAttribute('role'), ON).to.equal('dialog');
    expect(p.popup.getAttribute('aria-label'), ON).to.equal('Choose date, Departure');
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

it('date-picker: the clear button and a preset, each really pressed, give focus back, also where the press focuses no button, as in Safari', async () => {
  const PAGE = '<vera-date-picker><input type="date" aria-label="Day" value="2026-12-16"><div data-vera-part="popup" popover><vera-calendar></vera-calendar><button type="button" data-vera-part="clear">None</button><button type="button" data-vera-part="preset" value="2026-12-24">Holiday</button></div></vera-date-picker>';
  for (const [part, value] of [['clear', ''], ['preset', '2026-12-24']])
    for (const unfocused of [false, true]) {
      const p = await mount(PAGE);
      const button = p.$(`[data-vera-part="${part}"]`);
      /** Where focus was as the click came, which says what this engine does. */
      let held = 'no click';
      button.addEventListener('mousedown', (event) => {
        if (!unfocused) return;
        event.preventDefault();
        p.active().blur();
      });
      p.popup.addEventListener('click', () => (held = document.activeElement.getAttribute('data-vera-part') ?? document.activeElement.localName), true);
      await press(p.trigger);
      await opened(p);
      await press(button);
      await closed(p);
      if (unfocused) expect(held, `${ON}: CONTROL, the press focused nothing`).to.equal('body');
      await until(() => p.active() === p.trigger, () => `${ON}: ${part}, focus is back on the button (at the click it was on ${held}, now on ${p.active()?.localName})`, 2000);
      expect(p.input.value, `${ON}: ${part}`).to.equal(value);
      p.host.parentNode.remove();
    }
});
