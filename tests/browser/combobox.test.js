/**
 * **<vera-combobox> in the three engines: what jsdom cannot answer.** Real keys and presses, undo after a choice, when
 * `change` comes (once, at blur, and before `submit`), focus that never leaves the input, Escape inside a modal dialog, the
 * top layer and its place, scrolling inside the list alone, a shadow root, `<vera-input>`, validity in a real form, the look,
 * and references and axe-core's rules (its control: axe reports the list with its name taken away). No row reads an
 * accessibility tree. A real IME, a phone's keyboard and screen readers are by hand.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/combobox';
import '@vera-components/input';
import { ON } from './engine.js';
import { expectUndoneAsOwnDeletion, pinOwnDeletionUndo } from './undo.js';
import { ever, until } from './until.js';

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
  window.scrollTo(0, 0);
});
const CITIES = '<option>Oslo</option><option value="Paris">France</option><option>São Paulo</option><option>Porto</option>';
const COMBOBOX = (own = '', host = '', options = CITIES) => `<vera-combobox${host}><label>City <input name="city" list="c"${own}></label><datalist id="c">${options}</datalist></vera-combobox>`;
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
  const list = () => $('[data-vera-part="list"]');
  const input = $('vera-combobox input');
  return {
    $,
    holder,
    host: $('vera-combobox'),
    input,
    list,
    rows: () => [...list().querySelectorAll('[role="option"]')].filter((row) => !row.hidden),
    isOpen: () => list().matches(':popover-open'),
    focused: () => (shadow ? root : document).activeElement === input,
    /** The row the input points at, resolved in its own root. */
    active: () => {
      const id = input.getAttribute('aria-activedescendant');
      return id === null ? null : (shadow ? root : document).getElementById(id);
    },
  };
};
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
};
const press = (node) => sendMouse({ type: 'click', position: center(node) });
const log = (node, names) => {
  const heard = [];
  for (const name of names) node.addEventListener(name, (event) => heard.push(event.type));
  return heard;
};

describe('vera-combobox', () => {
  it('a served value, a row taken over it: one undo brings the served value back (on every engine)', async () => {
    const c = await mount(COMBOBOX(' value="Os"'));
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(c.isOpen, `${ON}: open`, 2000);
    await sendKeys({ press: 'Enter' });
    expect(c.input.value, `${ON}: CONTROL, the row taken by the component's edit`).to.equal('Oslo');
    document.execCommand('undo');
    expect(c.input.value, `${ON}: undone`).to.equal('Os');
  });

  it("typing opens it, Down and Enter take a row, and one undo brings the typed text back as the user's own deletion does (on macOS WebKit: membership only)", async () => {
    await pinOwnDeletionUndo('fr', { undo: () => document.execCommand('undo') });
    const c = await mount(COMBOBOX());
    c.input.focus();
    expect(c.isOpen(), `${ON}: CONTROL, closed at first`).to.equal(false);
    await sendKeys({ type: 'fr' });
    await until(c.isOpen, `${ON}: open`, 2000);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    expect(c.input.value, ON).to.equal('Paris');
    expect(c.isOpen(), ON).to.equal(false);
    expect(c.focused(), ON).to.equal(true);
    document.execCommand('undo');
    expectUndoneAsOwnDeletion(c.input.value, 'fr', `${ON}: undone`);
  });

  it(`type="email": one undo after a choice brings the typed text back as the user's own deletion does (on macOS WebKit: membership only)`, async () => {
    await pinOwnDeletionUndo('bo', { undo: () => document.execCommand('undo') });
    const c = await mount(COMBOBOX(' type="email"', '', '<option>ada@example.com</option><option>bob@example.com</option>'));
    c.input.focus();
    await sendKeys({ type: 'bo' });
    await until(c.isOpen, `${ON}: open`, 2000);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    expect(c.input.value, `${ON}: CONTROL, chosen`).to.equal('bob@example.com');
    document.execCommand('undo');
    expectUndoneAsOwnDeletion(c.input.value, 'bo', ON);
  });

  it('CONTROL: a value written by the setter is not undone to the typed text', async () => {
    const c = await mount(COMBOBOX());
    c.input.focus();
    await sendKeys({ type: 'fr' });
    c.input.value = 'Paris';
    document.execCommand('undo');
    expect(c.input.value, ON).to.not.equal('fr');
  });

  it('change comes once, at blur, after a choice', async () => {
    const c = await mount(`${COMBOBOX()}<button class="after">after</button>`);
    const heard = log(c.host, ['input', 'change', 'comboboxselect']);
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    expect(heard, `${ON}: at the choice`).to.deep.equal(['input', 'comboboxselect']);
    c.$('.after').focus();
    expect(heard, `${ON}: at blur`).to.deep.equal(['input', 'comboboxselect', 'change']);
  });

  it('a choice, then Enter: one submit with the chosen value, and change before it', async () => {
    const c = await mount(`<form>${COMBOBOX()}<button>Send</button></form>`);
    const form = c.$('form');
    const heard = log(form, ['change', 'submit']);
    let sent = null;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      sent = new FormData(form).get('city');
    });
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    await frame();
    expect(heard, `${ON}: the Enter that takes a row submits nothing`).to.deep.equal([]);
    await sendKeys({ press: 'Enter' });
    await until(() => sent !== null, `${ON}: submitted`, 2000);
    expect(sent, ON).to.equal('Oslo');
    expect(heard, ON).to.deep.equal(['change', 'submit']);
  });

  it('Enter with nothing active submits the typed text once, the list open', async () => {
    const c = await mount(`<form>${COMBOBOX()}<button>Send</button></form>`);
    const sent = [];
    c.$('form').addEventListener('submit', (event) => {
      event.preventDefault();
      sent.push(new FormData(event.target).get('city'));
    });
    c.input.focus();
    await sendKeys({ type: 'o' });
    await until(c.isOpen, `${ON}: open`, 2000);
    await sendKeys({ press: 'Enter' });
    await until(() => sent.length > 0, `${ON}: submitted`, 2000);
    await frame();
    expect(sent, ON).to.deep.equal(['o']);
  });

  it('a press on the input opens it; a press on a row takes it, and focus stays in the input', async () => {
    const c = await mount(`${COMBOBOX()}<p class="bare" style="margin-top:20em">bare</p>`);
    await press(c.input);
    await until(c.isOpen, `${ON}: open`, 2000);
    let blurs = 0;
    c.input.addEventListener('blur', () => blurs++);
    await press(c.rows()[1]);
    expect(c.input.value, ON).to.equal('Paris');
    expect(c.isOpen(), ON).to.equal(false);
    expect([c.focused(), blurs], ON).to.deep.equal([true, 0]);
    await press(c.input);
    await until(c.isOpen, `${ON}: open again`, 2000);
    await press(c.$('.bare'));
    expect([c.focused(), c.isOpen(), blurs], `${ON}: CONTROL, a press elsewhere blurs and closes`).to.deep.equal([false, false, 1]);
  });

  it('a press on the label\'s text focuses the input and opens nothing; CONTROL: a press on the input opens', async () => {
    const c = await mount(COMBOBOX());
    let clicks = 0;
    c.input.addEventListener('click', () => clicks++);
    const text = document.createRange();
    text.selectNodeContents(c.$('label').firstChild);
    await press(text);
    await until(c.focused, `${ON}: focused`, 2000);
    await frame();
    expect([clicks, c.isOpen()], `${ON}: the platform clicked the input`).to.deep.equal([1, false]);
    await press(c.input);
    await until(c.isOpen, `${ON}: CONTROL, open`, 2000);
  });

  it('a click on the input with no pointer before it, as a screen reader\'s, opens it', async () => {
    const c = await mount(COMBOBOX());
    c.input.click();
    expect(c.isOpen(), ON).to.equal(true);
  });

  it('the label holds the same text open and closed, and no part of the list', async () => {
    const c = await mount(COMBOBOX());
    const [label] = c.input.labels;
    const closed = label.textContent;
    await press(c.input);
    await until(c.isOpen, `${ON}: open`, 2000);
    expect(c.rows().length, `${ON}: CONTROL, there are rows to leak`).to.equal(4);
    expect(label.textContent, ON).to.equal(closed);
    expect(label.contains(c.list()), ON).to.equal(false);
    expect(c.input.labels.length, ON).to.equal(1);
    expect(c.list().getAttribute('aria-label'), ON).to.equal('City');
  });

  it('list written again while served: off again, the caret and the text stay, and the new list is followed', async () => {
    const c = await mount(`${COMBOBOX()}<datalist id="d"><option>Lima</option></datalist>`);
    c.input.focus();
    await sendKeys({ type: 'li' });
    c.input.setAttribute('list', 'd');
    await until(() => !c.input.hasAttribute('list'), `${ON}: taken off`, 2000);
    expect([c.focused(), c.input.value, c.input.selectionStart], ON).to.deep.equal([true, 'li', 2]);
    await until(() => c.isOpen() && c.rows()[0]?.textContent === 'Lima', `${ON}: followed`, 2000);
  });

  it('Escape in a modal dialog closes the list first, and the dialog at the next one', async () => {
    const c = await mount(`<dialog>${COMBOBOX()}</dialog>`);
    const dialog = c.$('dialog');
    dialog.showModal();
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(c.isOpen, `${ON}: open over the dialog`, 2000);
    await sendKeys({ press: 'Escape' });
    expect([c.isOpen(), dialog.open, c.focused()], ON).to.deep.equal([false, true, true]);
    await sendKeys({ press: 'Escape' });
    await until(() => !dialog.open, `${ON}: CONTROL, the dialog closes`, 2000);
  });

  it('Tab closes it, leaves the text, and goes to the next control, not to the list', async () => {
    const c = await mount(`${COMBOBOX('', '', Array.from({ length: 60 }, (_, at) => `<option>Room ${at}</option>`).join(''))}<input class="after" aria-label="After">`);
    c.input.focus();
    await sendKeys({ type: 'room' });
    await until(c.isOpen, `${ON}: open`, 2000);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Tab' });
    expect(document.activeElement === c.$('.after'), ON).to.equal(true);
    expect([c.isOpen(), c.input.value], ON).to.deep.equal([false, 'room']);
  });

  it('the active row is scrolled into view inside the list, and the page does not move', async () => {
    const c = await mount(`<div style="position:sticky;top:0">${COMBOBOX('', '', Array.from({ length: 60 }, (_, at) => `<option>Room ${at}</option>`).join(''))}</div><div style="block-size:3000px"></div>`);
    window.scrollTo(0, 400);
    await frame();
    c.input.focus({ preventScroll: true });
    const before = window.scrollY;
    expect(before, `${ON}: CONTROL, the page is scrolled`).to.be.greaterThan(0);
    await sendKeys({ press: 'ArrowUp' });
    await until(() => c.active() !== null, `${ON}: the last row`, 2000);
    await frame();
    const row = c.active().getBoundingClientRect();
    const list = c.list().getBoundingClientRect();
    expect(row.bottom <= list.bottom + 1 && row.top >= list.top - 1, `${ON}: ${row.top}..${row.bottom} in ${list.top}..${list.bottom}`).to.equal(true);
    expect(c.list().scrollTop, `${ON}: CONTROL, the list scrolled`).to.be.greaterThan(0);
    expect(window.scrollY, ON).to.equal(before);
  });

  it('left open, the list stays as wide as its field', async function () {
    /** It watches for a second and a half, three times: 4.5 s of the usual 5. */
    this.timeout(15000);
    for (const width of [308, 507.3, 608]) {
      const c = await mount(COMBOBOX(` style="box-sizing: border-box; inline-size: ${width}px"`));
      await press(c.input);
      await until(c.isOpen, `${ON}: open`, 2000);
      const off = () => Math.abs(c.list().getBoundingClientRect().width - c.input.getBoundingClientRect().width) > 0.1;
      const grew = await ever(off, 1500);
      expect(grew, `${ON}: ${width}, the list is ${c.list().getBoundingClientRect().width}`).to.equal(false);
      await sendKeys({ press: 'Escape' });
    }
  });

  it("a long list opens at the row that is the input's text, by a press, the button and Alt+Down, and no row is active; CONTROL: a text that is no row opens it at the top", async () => {
    const rooms = Array.from({ length: 60 }, (_, at) => `<option>Room ${at}</option>`).join('');
    const c = await mount(`${COMBOBOX(' value="Room 30"', ' filter="none"', rooms).replace('</label>', '</label><button type="button" data-vera-part="trigger" aria-label="Show rooms"></button>')}<div style="block-size:3000px"></div>`);
    const own = () => {
      const row = c.rows().find((each) => each.textContent.trim() === c.input.value).getBoundingClientRect();
      const box = c.list().getBoundingClientRect();
      return Math.abs(row.top + row.height / 2 - (box.top + box.height / 2));
    };
    const ways = [
      ['a press', () => press(c.input)],
      ['the button', () => press(c.$('[data-vera-part="trigger"]'))],
      ['Alt+Down', async () => {
        await sendKeys({ down: 'Alt' });
        await sendKeys({ press: 'ArrowDown' });
        await sendKeys({ up: 'Alt' });
      }],
    ];
    for (const [name, open] of ways) {
      await open();
      await until(c.isOpen, `${ON}: open by ${name}`, 2000);
      await frame();
      expect(c.list().scrollTop, `${ON}: ${name}: CONTROL, the list scrolls`).to.be.greaterThan(0);
      expect(own(), `${ON}: ${name}: from the middle`).to.be.lessThan(3);
      expect([c.active(), c.focused(), window.scrollY], `${ON}: ${name}`).to.deep.equal([null, true, 0]);
      await sendKeys({ press: 'Escape' });
      await until(() => !c.isOpen(), `${ON}: closed`, 2000);
    }
    await press(c.input);
    await until(c.isOpen, `${ON}: open for Down`, 2000);
    await frame();
    const opened = c.list().scrollTop;
    await sendKeys({ press: 'ArrowDown' });
    expect([c.active().textContent.trim(), c.list().scrollTop], `${ON}: the first Down is that row, and nothing scrolls`).to.deep.equal(['Room 30', opened]);
    await sendKeys({ press: 'ArrowDown' });
    expect(c.active().textContent.trim(), `${ON}: the next moves on`).to.equal('Room 31');
    await sendKeys({ press: 'Escape' });
    await until(() => !c.isOpen(), `${ON}: closed`, 2000);
    await sendKeys({ press: 'ArrowUp' });
    expect(c.active().textContent.trim(), `${ON}: Up on the closed list opens it there too`).to.equal('Room 30');
    await sendKeys({ press: 'Escape' });
    c.input.value = 'Room 30 or so';
    await press(c.input);
    await until(c.isOpen, `${ON}: open over another text`, 2000);
    await frame();
    expect(c.list().scrollTop, `${ON}: CONTROL, no such row`).to.equal(0);
  });

  it('start-at: the list of an empty field opens scrolled to that row, and the first Down goes to it; CONTROL: without it, at the top', async () => {
    const rooms = Array.from({ length: 60 }, (_, at) => `<option>Room ${at}</option>`).join('');
    for (const [own, first] of [[' start-at="Room 30"', 'Room 30'], ['', 'Room 0']]) {
      const c = await mount(COMBOBOX('', own, rooms));
      await press(c.input);
      await until(c.isOpen, `${ON}: open`, 2000);
      if (own !== '') await until(() => c.list().scrollTop > 0, `${ON}: scrolled to its row`, 2000);
      await frame();
      expect([c.list().scrollTop > 0, c.active(), c.input.value], `${ON}: "${own}"`).to.deep.equal([own !== '', null, '']);
      await sendKeys({ press: 'ArrowDown' });
      expect([c.active().textContent.trim(), c.input.value], `${ON}: "${own}"`).to.deep.equal([first, '']);
      made.pop().remove();
    }
  });

  it("a long list in groups opens at the text's row too, the groups positioned by the page or not", async () => {
    const group = (name, from) => `<optgroup label="${name}">${Array.from({ length: 25 }, (_, at) => `<option>Room ${from + at}</option>`).join('')}</optgroup>`;
    for (const position of ['static', 'relative']) {
      const c = await mount(`<style>vera-combobox [role="group"] { position: ${position}; }</style>${COMBOBOX(' value="Room 40"', ' filter="none"', group('East', 0) + group('West', 25) + group('North', 50))}`);
      await press(c.input);
      await until(c.isOpen, `${ON}: open`, 2000);
      await frame();
      const row = c.rows().find((each) => each.textContent.trim() === 'Room 40');
      expect(getComputedStyle(row.closest('[role="group"]')).position, `${ON}: CONTROL`).to.equal(position);
      const own = row.getBoundingClientRect();
      const box = c.list().getBoundingClientRect();
      expect(Math.abs(own.top + own.height / 2 - (box.top + box.height / 2)), `${ON}: ${position}: from the middle`).to.be.lessThan(3);
      await sendKeys({ press: 'Escape' });
    }
  });

  it('it is under the input, as wide at least, under a transform and inside a box that clips', async () => {
    for (const css of ['', 'transform:translate(30px,10px)', 'block-size:70px;overflow:hidden']) {
      const c = await mount(`<div style="${css}">${COMBOBOX()}</div>`);
      c.input.focus();
      await sendKeys({ press: 'ArrowDown' });
      await until(c.isOpen, `${ON}: open`, 2000);
      await frame();
      const input = c.input.getBoundingClientRect();
      const list = c.list().getBoundingClientRect();
      expect(Math.abs(list.left - input.left) < 2 && list.top >= input.bottom && list.top - input.bottom < 8, `${ON}, "${css}": ${list.left},${list.top} under ${input.left},${input.bottom}`).to.equal(true);
      expect(list.width >= input.width - 1, `${ON}, "${css}": ${list.width} for ${input.width}`).to.equal(true);
      const at = document.elementFromPoint(...center(c.rows()[3]));
      expect(c.rows()[3].contains(at), `${ON}, "${css}": its last row can be pressed`).to.equal(true);
      made.pop().remove();
    }
  });

  it('it is under the box the author marks around the input, and as wide; CONTROL: with no mark, under the input', async () => {
    for (const mark of [' data-vera-part="box"', '']) {
      const c = await mount(`<vera-combobox><div class="around"${mark} style="display:flex;padding:6px 6px 6px 60px;border:2px solid;inline-size:400px;box-sizing:border-box"><input aria-label="City" list="c" style="inline-size:120px"></div><datalist id="c">${CITIES}</datalist></vera-combobox>`);
      await press(c.input);
      await until(c.isOpen, `${ON}: open`, 2000);
      await frame();
      const by = (mark === '' ? c.input : c.$('.around')).getBoundingClientRect();
      const list = c.list().getBoundingClientRect();
      expect(Math.abs(list.left - by.left) < 2 && Math.abs(list.top - by.bottom - 4) < 2, `${ON}, "${mark}": ${list.left},${list.top} under ${by.left},${by.bottom}`).to.equal(true);
      expect(list.width >= by.width - 1 && (mark !== '' || list.width < 300), `${ON}, "${mark}": ${list.width} for ${by.width}`).to.equal(true);
      made.pop().remove();
    }
  });

  it('in a shadow root: the datalist, the active row and a choice', async () => {
    const c = await mount(COMBOBOX(), true);
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(() => c.active() !== null, `${ON}: pointed at inside the root`, 2000);
    expect(c.active() === c.rows()[0], ON).to.equal(true);
    expect(c.active().getAttribute('aria-selected'), ON).to.equal('true');
    if ('ariaActiveDescendantElement' in c.input) expect(c.input.ariaActiveDescendantElement === c.rows()[0], `${ON}: the engine resolves it`).to.equal(true);
    await sendKeys({ press: 'Enter' });
    expect([c.input.value, c.focused()], ON).to.deep.equal(['Oslo', true]);
  });

  it('a value longer than maxlength is written whole', async () => {
    const c = await mount(COMBOBOX(' maxlength="3"'));
    c.input.focus();
    await sendKeys({ type: 'osloo' });
    expect(c.input.value, `${ON}: CONTROL, typing is cut`).to.equal('osl');
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    expect(c.input.value, ON).to.equal('Oslo');
  });

  it('an edit the page refuses in beforeinput is not forced, and is no choice, where the engine asks the page before a command', async () => {
    const c = await mount(COMBOBOX());
    const heard = log(c.host, ['comboboxselect']);
    let asked = 0;
    c.input.addEventListener('beforeinput', (event) => {
      asked++;
      event.preventDefault();
    }, { once: true });
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    expect([c.input.value, heard.length], `${ON}: asked ${asked} times`).to.deep.equal(asked === 0 ? ['Oslo', 1] : ['', 0]);
    console.log(`${ON}: beforeinput for a command, ${asked}`);
    if (asked === 0) return;
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    expect([c.input.value, heard.length], `${ON}: CONTROL`).to.deep.equal(['Oslo', 1]);
  });

  it('strict: a text that is no suggestion does not submit and is kept; a choice does', async () => {
    const c = await mount(`<form>${COMBOBOX('', ' strict')}<button>Send</button></form>`);
    let sent = 0;
    c.$('form').addEventListener('submit', (event) => {
      event.preventDefault();
      sent++;
    });
    c.input.focus();
    await sendKeys({ type: 'Osl' });
    await sendKeys({ press: 'Enter' });
    await frame();
    expect([sent, c.input.value, c.input.validity.customError], ON).to.deep.equal([0, 'Osl', true]);
    /** Asked during the event, as Firefox does to take its bubble away: left up, it took the presses of the rows after this one. */
    const valid = [];
    c.input.addEventListener('input', () => valid.push([c.input.value, c.input.validity.valid]));
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    expect(valid, `${ON}: a choice is good as it is heard`).to.deep.equal([['Oslo', true]]);
    await sendKeys({ press: 'Enter' });
    await until(() => sent === 1, `${ON}: CONTROL, submitted`, 2000);
  });

  it('in a <vera-input>: Escape closes the list and the search text stays; the list is as wide as the box', async () => {
    const c = await mount('<vera-combobox><vera-input clearable><input type="search" aria-label="City" list="c"></vera-input><datalist id="c"><option>Oslo</option></datalist></vera-combobox>');
    c.input.focus();
    await sendKeys({ type: 'os' });
    await until(c.isOpen, `${ON}: open`, 2000);
    await frame();
    expect(c.list().getBoundingClientRect().width >= c.$('vera-input').getBoundingClientRect().width - 1, ON).to.equal(true);
    await sendKeys({ press: 'Escape' });
    expect([c.isOpen(), c.input.value], ON).to.deep.equal([false, 'os']);
    await sendKeys({ press: 'Escape' });
    expect(c.input.value, `${ON}: CONTROL, the next one clears`).to.equal('');
  });

  it('the open button shows every suggestion, and focus stays in the input', async () => {
    const c = await mount(COMBOBOX(' value="Oslo"').replace('<datalist', '<button data-vera-part="trigger" aria-label="Show cities">v</button><datalist'));
    await press(c.$('button'));
    await until(c.isOpen, `${ON}: open`, 2000);
    expect([c.rows().length, c.focused()], ON).to.deep.equal([4, true]);
    await press(c.$('button'));
    await frame();
    expect([c.isOpen(), c.focused()], `${ON}: and closes`).to.deep.equal([false, true]);
  });

  it('the look: the active row is told, hidden hides, and data-vera-look="none" drops it and keeps the scrolling', async () => {
    const c = await mount(COMBOBOX());
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(c.isOpen, `${ON}: open`, 2000);
    const [active, other] = c.rows().map((row) => getComputedStyle(row).borderInlineStartColor);
    expect(active, ON).to.not.equal(other);
    expect(getComputedStyle(c.host).display, `${ON}: CONTROL`).to.equal('inline-flex');
    c.host.hidden = true;
    expect(getComputedStyle(c.host).display, ON).to.equal('none');
    const plain = await mount(COMBOBOX('', ' data-vera-look="none"'));
    plain.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(plain.isOpen, `${ON}: open`, 2000);
    expect(getComputedStyle(plain.rows()[0]).paddingTop, ON).to.equal('0px');
    expect(getComputedStyle(plain.list()).overflowY, ON).to.equal('auto');
  });

  it('a box around it with its look off, another component\'s, takes nothing from it; its own look off does (CONTROL)', async () => {
    for (const [around, own, padding, display] of [['<vera-dialog data-vera-look="none">', '', '6px', 'inline-flex'], ['<div data-vera-look="none">', '', '6px', 'inline-flex'], ['<div>', ' data-vera-look="none"', '0px', 'inline']]) {
      const c = await mount(`${around}${COMBOBOX('', own)}</${/\w[\w-]*/.exec(around)[0]}>`);
      c.input.focus();
      await sendKeys({ press: 'ArrowDown' });
      await until(c.isOpen, `${ON}: open`, 2000);
      expect([getComputedStyle(c.rows()[0]).paddingTop, getComputedStyle(c.host).display], `${ON}: ${around}${own}`).to.deep.equal([padding, display]);
      await sendKeys({ press: 'Escape' });
    }
  });

  it('axe: an open list with more than it draws has no violation, and the label names it; CONTROL: an option with a wrong state has one', async () => {
    const c = await mount(COMBOBOX('', '', Array.from({ length: 140 }, (_, at) => `<option>Room ${at}</option>`).join('')));
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(c.isOpen, `${ON}: open`, 2000);
    expect(c.$('[data-vera-part="more"]').textContent, `${ON}: CONTROL, the last line is there`).to.equal('100 of 140');
    const run = async () => {
      const { violations } = await window.axe.run(c.holder, {
        runOnly: { type: 'rule', values: ['aria-allowed-attr', 'aria-input-field-name', 'aria-required-attr', 'aria-required-children', 'aria-required-parent', 'aria-valid-attr-value', 'duplicate-id-aria', 'label'] },
      });
      return violations.map(({ id }) => id);
    };
    expect(await run(), ON).to.deep.equal([]);
    /** Asked by hand: axe passes over the name of a combobox's list. */
    expect(c.list().getAttribute('aria-label'), ON).to.equal('City');
    c.$('[role="option"]').setAttribute('aria-selected', 'maybe');
    expect(await run(), `${ON}: CONTROL`).to.include('aria-valid-attr-value');
  });

  const HALLS = ['North', 'South', 'West'].map((name) => `<optgroup label="${name}">${Array.from({ length: 20 }, (_, at) => `<option>${name} ${at}</option>`).join('')}</optgroup>`).join('');

  it('groups: the first row of one brings its heading into view, and a press on a heading takes nothing and keeps focus', async () => {
    const c = await mount(COMBOBOX('', '', HALLS));
    c.input.focus();
    await sendKeys({ press: 'ArrowUp' });
    await until(() => c.active()?.textContent === 'West 19', `${ON}: the last row`, 2000);
    expect(c.list().scrollTop, `${ON}: CONTROL, the list scrolled`).to.be.greaterThan(0);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'ArrowDown' });
    await until(() => c.active()?.textContent === 'North 0', `${ON}: the first row`, 2000);
    const heading = c.$('[data-vera-part="group-label"]');
    expect(heading.textContent, ON).to.equal('North');
    const seen = () => heading.getBoundingClientRect().top >= c.list().getBoundingClientRect().top - 1;
    await until(seen, `${ON}: its heading is in view`, 2000);
    /** On the window, with where each went: a press that the engine gave to another node, or to none, is told apart. */
    const heard = [];
    const told = new AbortController();
    for (const type of ['pointermove', 'pointerdown', 'pointerup', 'click', 'scroll'])
      window.addEventListener(type, ({ target }) => heard.push(`${type} ${target.localName ?? 'document'} ${target.textContent?.slice(0, 12) ?? ''}`), { capture: true, signal: told.signal });
    await press(heading);
    await until(() => heard.some((line) => line.startsWith('click')), () => `${ON}: CONTROL, the heading is pressed (heard ${heard})`, 2000);
    expect(heard.filter((line) => line.startsWith('pointerdown')).join(), `${ON}: CONTROL, on the heading`).to.contain('North');
    expect([c.input.value, c.isOpen(), c.focused()], ON).to.deep.equal(['', true, true]);
    const [row] = c.rows();
    const [x, y] = center(row);
    const hit = document.elementFromPoint(x, y)?.textContent.slice(0, 20);
    await press(row);
    await until(() => c.input.value === 'North 0', () => `${ON}: CONTROL, a press on a row takes it (at ${x}, ${y} was ${hit}; heard ${heard}; open ${c.isOpen()}; focus ${document.hasFocus()})`, 2000);
    told.abort();
  });

  it('axe: an open list of groups has no violation; CONTROL: a group with a role no listbox may hold has one', async () => {
    const c = await mount(COMBOBOX('', '', HALLS));
    c.input.focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(c.isOpen, `${ON}: open`, 2000);
    const run = async () => {
      const { violations } = await window.axe.run(c.holder, { runOnly: { type: 'rule', values: ['aria-allowed-attr', 'aria-required-children', 'aria-required-parent', 'aria-valid-attr-value'] } });
      return violations.map(({ id }) => id);
    };
    expect(c.$('[role="group"]').getAttribute('aria-label'), `${ON}: CONTROL, there is a group`).to.equal('North');
    expect(await run(), ON).to.deep.equal([]);
    c.$('[role="group"]').setAttribute('role', 'region');
    expect((await run()).length, `${ON}: CONTROL`).to.be.greaterThan(0);
  });

  const selected = (input) => input.value.slice(input.selectionStart, input.selectionEnd);

  it('complete-inline: the rest is added and selected, the next letter replaces it, and each edit is heard once, by the typed text', async () => {
    const c = await mount(COMBOBOX('', ' complete-inline', '<option>Oslo</option><option>Osaka</option>'));
    const heard = [];
    c.host.addEventListener('input', () => heard.push([c.input.value, c.input.value.slice(0, c.input.selectionStart)]));
    c.input.focus();
    await sendKeys({ press: 'o' });
    await until(() => selected(c.input) === 'slo', () => `${ON}: completed, not "${c.input.value}"`, 2000);
    expect(c.input.value, ON).to.equal('oslo');
    expect(heard, ON).to.deep.equal([['o', 'o'], ['oslo', 'o']]);
    await sendKeys({ press: 's' });
    await until(() => selected(c.input) === 'lo', () => `${ON}: completed again, not "${c.input.value}"`, 2000);
    await sendKeys({ press: 'a' });
    await until(() => selected(c.input) === 'ka', () => `${ON}: by the other, not "${c.input.value}"`, 2000);
    expect([c.input.value, c.rows().length], ON).to.deep.equal(['osaka', 1]);
  });

  it('complete-inline: Backspace drops the rest and brings none back; a letter inside the text adds none; CONTROL: one at the end does', async () => {
    const c = await mount(COMBOBOX('', ' complete-inline'));
    c.input.focus();
    await sendKeys({ press: 'o' });
    await until(() => c.input.value === 'oslo', `${ON}: CONTROL, completed`, 2000);
    await sendKeys({ press: 'Backspace' });
    expect(c.input.value, ON).to.equal('o');
    expect(await ever(() => c.input.value !== 'o', 300), `${ON}: after a deletion`).to.equal(false);
    await sendKeys({ press: 'Backspace' });
    await sendKeys({ type: 'sl' });
    /** Not Home: on a Mac it need not move the caret. */
    c.input.setSelectionRange(0, 0);
    await sendKeys({ press: 'o' });
    expect(c.input.value, `${ON}: CONTROL, typed at the start`).to.equal('osl');
    expect(await ever(() => c.input.value !== 'osl', 300), `${ON}: with the caret inside`).to.equal(false);
  });

  it('without complete-inline nothing is added', async () => {
    const c = await mount(COMBOBOX());
    c.input.focus();
    await sendKeys({ press: 'o' });
    await until(c.isOpen, `${ON}: CONTROL, open`, 2000);
    expect(await ever(() => c.input.value !== 'o', 300), ON).to.equal(false);
  });

  it('complete-inline: Escape gives the typed text back; Enter submits the text that is shown, once, with change before it', async () => {
    const c = await mount(`<form>${COMBOBOX('', ' complete-inline')}<button>Send</button></form>`);
    const form = c.$('form');
    const sent = [];
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      sent.push(new FormData(form).get('city'));
    });
    c.input.focus();
    await sendKeys({ press: 'o' });
    await until(() => c.input.value === 'oslo', `${ON}: completed`, 2000);
    await sendKeys({ press: 'Escape' });
    expect([c.input.value, c.input.selectionStart, c.isOpen()], ON).to.deep.equal(['o', 1, false]);
    await sendKeys({ press: 's' });
    await until(() => c.input.value === 'oslo', `${ON}: completed again`, 2000);
    const heard = log(form, ['input', 'change', 'submit']);
    await sendKeys({ press: 'Enter' });
    await until(() => sent.length > 0, `${ON}: submitted`, 2000);
    await frame();
    expect(sent, ON).to.deep.equal(['oslo']);
    expect(heard, ON).to.deep.equal(['change', 'submit']);
  });

  it('complete-inline: Tab keeps the rest, and change comes once, with no input of its own', async () => {
    const c = await mount(`${COMBOBOX('', ' complete-inline')}<input class="after" aria-label="After">`);
    c.input.focus();
    await sendKeys({ press: 'o' });
    await until(() => c.input.value === 'oslo', `${ON}: completed`, 2000);
    const heard = log(c.host, ['input', 'change']);
    await sendKeys({ press: 'Tab' });
    await until(() => document.activeElement === c.$('.after'), `${ON}: left`, 2000);
    expect([c.input.value, c.isOpen()], ON).to.deep.equal(['oslo', false]);
    expect(heard, ON).to.deep.equal(['change']);
  });

  it('complete-inline: one undo leaves the typed text or none, never a part of the added one, and adds nothing again', async () => {
    const c = await mount(COMBOBOX('', ' complete-inline'));
    c.input.focus();
    await sendKeys({ press: 'o' });
    await until(() => c.input.value === 'oslo', `${ON}: CONTROL, completed`, 2000);
    document.execCommand('undo');
    const undone = c.input.value;
    console.log(`${ON}: one undo after a completion of "o" leaves "${undone}"`);
    expect(['o', ''], ON).to.include(undone);
    expect(await ever(() => c.input.value !== undone, 300), ON).to.equal(false);
  });
});
