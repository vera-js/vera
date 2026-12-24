/**
 * **<vera-inline-edit> in the three engines: what jsdom cannot answer.** Real keys and a real pointer: which of Enter,
 * Escape, leaving and the author's own buttons saves or puts back, what a waiting save locks, and that neither hover nor
 * focus moves the page.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/inline-edit/dist/development/vera-inline-edit.js';
import { ON } from './engine.js';
import { until } from './until.js';

const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);
const press = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
};

let box;
let saves;
/** The host and its field, ready: the field carries the element's mark. */
const place = async (inner, attributes = '') => {
  box.innerHTML = `<vera-inline-edit ${attributes}>${inner}</vera-inline-edit><button type="button" id="after">After</button>`;
  const host = box.querySelector('vera-inline-edit');
  const field = host.querySelector('input,textarea');
  await until(() => field.hasAttribute('data-vera-inline-edit'), 'the field to be served', 3000);
  return { host, field };
};
const TITLE = '<input aria-label="Title" value="One">';
const BUTTONS = '<button type="button" data-vera-part="save">Save</button><button type="button" data-vera-part="cancel">Cancel</button>';
/** Replaces the field's text with real keys. */
const retype = async (field, text) => {
  field.focus();
  field.select();
  await sendKeys({ type: text });
  expect(field.value, `CONTROL ${ON}: the keys reached the field`).to.equal(text);
};
const record = (event) => saves.push([event.detail.previous, event.detail.value]);

beforeEach(() => {
  saves = [];
  box = document.body.appendChild(document.createElement('div'));
  box.addEventListener('inlineeditsave', record);
});
afterEach(() => {
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
});

describe('inline-edit: saving', () => {
  it('Enter saves a changed value once, says so, keeps focus, and never submits the form', async () => {
    let submits = 0;
    box.addEventListener('submit', (event) => {
      event.preventDefault();
      submits++;
    });
    box.innerHTML = '<form><vera-inline-edit><input aria-label="Title" value="One"></vera-inline-edit></form><form id="plain"><input aria-label="Plain" value="One"></form>';
    const [field, plain] = box.querySelectorAll('input');
    await until(() => field.hasAttribute('data-vera-inline-edit'), 'the field to be served', 3000);
    plain.focus();
    await sendKeys({ press: 'Enter' });
    expect(submits, 'CONTROL: Enter submits a plain form').to.equal(1);
    await retype(field, 'Two');
    await sendKeys({ press: 'Enter' });
    expect(saves).to.deep.equal([['One', 'Two']]);
    expect(document.activeElement === field, 'focus stays in the field').to.equal(true);
    await sendKeys({ press: 'Enter' });
    expect(saves, 'nothing changed since').to.have.length(1);
    expect(submits).to.equal(1);
    await until(() => said().includes('Saved'), '"Saved" to be said', 3000);
  });

  it('leaving saves; save-on-blur="false" does not; an untouched field never does', async () => {
    const first = await place(TITLE);
    first.field.focus();
    await press(box.querySelector('#after'));
    expect(saves).to.deep.equal([]);
    await retype(first.field, 'Two');
    await press(box.querySelector('#after'));
    expect(saves).to.deep.equal([['One', 'Two']]);
    const second = await place(TITLE, 'save-on-blur="false"');
    await retype(second.field, 'Three');
    await press(box.querySelector('#after'));
    expect(saves).to.have.length(1);
    expect(second.field.value).to.equal('Three');
  });

  it('the document is heard only through a press on save, which still saves; the author\'s own mark stays (CONTROL: ours goes)', async () => {
    const heard = new Map();
    const { addEventListener: add, removeEventListener: remove } = document;
    document.addEventListener = function (type, ...rest) {
      if (type === 'pointerup') heard.set('add', (heard.get('add') ?? 0) + 1);
      return add.call(this, type, ...rest);
    };
    document.removeEventListener = function (type, ...rest) {
      if (type === 'pointerup') heard.set('remove', (heard.get('remove') ?? 0) + 1);
      return remove.call(this, type, ...rest);
    };
    try {
      const { host, field } = await place(TITLE + BUTTONS);
      expect(heard.get('add') ?? 0, 'nothing on the document at rest').to.equal(0);
      await retype(field, 'Two');
      await press(host.querySelector('[data-vera-part="save"]'));
      await until(() => saves.length > 0, 'the save', 3000);
      await until(() => (heard.get('remove') ?? 0) === 1, 'the listener taken off after the press', 3000);
      expect(heard.get('add'), 'CONTROL: heard through the press').to.equal(1);
    } finally {
      document.addEventListener = add;
      document.removeEventListener = remove;
    }
    const mine = await place('<input aria-label="Title" value="One" data-vera-inline-edit="mine">');
    /** Its mark is there from the start, so the wait is for the serve itself, which writes ours over it. */
    await until(() => mine.field.getAttribute('data-vera-inline-edit') === '', 'the field to be served', 3000);
    expect(mine.field.getAttribute('data-vera-inline-edit'), 'CONTROL: served, ours over theirs').to.equal('');
    const ours = await place(TITLE);
    box.innerHTML = '';
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect([mine.field.getAttribute('data-vera-inline-edit'), ours.field.hasAttribute('data-vera-inline-edit')]).to.deep.equal(['mine', false]);
  });

  it('a press on save saves once, and a press on cancel puts the value back and saves nothing', async () => {
    const { host, field } = await place(TITLE + BUTTONS);
    await retype(field, 'Two');
    await press(host.querySelector('[data-vera-part="cancel"]'));
    await until(() => field.value === 'One', 'the old value', 3000);
    expect(saves).to.deep.equal([]);
    await retype(field, 'Three');
    await press(host.querySelector('[data-vera-part="save"]'));
    await until(() => saves.length > 0, 'the save', 3000);
    await retype(field, 'Four');
    await press(host.querySelector('[data-vera-part="save"]'));
    await until(() => saves.at(-1)[1] === 'Four', 'the next save', 3000);
    expect(saves).to.deep.equal([['One', 'Three'], ['Three', 'Four']]);
  });

  it('an invalid value is not saved: it stays, and invalid fires', async () => {
    const { field } = await place('<input aria-label="Title" value="One" required>');
    let invalid = 0;
    field.addEventListener('invalid', () => invalid++);
    field.focus();
    field.select();
    await sendKeys({ press: 'Backspace' });
    await sendKeys({ press: 'Enter' });
    expect(saves).to.deep.equal([]);
    expect(invalid).to.equal(1);
    expect(field.value).to.equal('');
  });

  it('in a textarea Enter is a new line and Control or Meta with Enter saves', async () => {
    const { field } = await place('<textarea aria-label="Notes">One</textarea>');
    await retype(field, 'Two');
    await sendKeys({ press: 'Enter' });
    expect(field.value).to.equal('Two\n');
    expect(saves).to.deep.equal([]);
    await sendKeys({ press: 'ControlOrMeta+Enter' });
    expect(saves).to.deep.equal([['One', 'Two\n']]);
  });
});

describe('inline-edit: a save that waits', () => {
  it('locks the field until the promise settles; rejected, the text stays and can be saved again', async () => {
    const { host, field } = await place(TITLE);
    let settle;
    box.addEventListener('inlineeditsave', (event) => event.detail.waitUntil(new Promise((resolve, reject) => (settle = { resolve, reject }))));
    await retype(field, 'Two');
    await sendKeys({ press: 'Enter' });
    expect(field.readOnly).to.equal(true);
    expect(field.getAttribute('aria-busy')).to.equal('true');
    expect(host.hasAttribute('data-vera-saving')).to.equal(true);
    await sendKeys({ press: 'Enter' });
    expect(saves, 'one at a time').to.have.length(1);
    settle.reject(new Error('refused'));
    await until(() => !field.readOnly, 'the field to unlock', 3000);
    expect(host.hasAttribute('data-vera-saving')).to.equal(false);
    expect(field.value).to.equal('Two');
    await until(() => said().includes('Not saved'), '"Not saved" to be said', 3000);
    expect(host.hasAttribute('data-vera-failed'), 'marked for the look').to.equal(true);
    await sendKeys({ press: 'Enter' });
    expect(host.hasAttribute('data-vera-failed'), 'a new save takes the mark off').to.equal(false);
    expect(saves).to.deep.equal([['One', 'Two'], ['One', 'Two']]);
    settle.resolve();
    await until(() => !field.readOnly, 'the field to unlock again', 3000);
    await sendKeys({ press: 'Enter' });
    expect(saves, 'saved, so nothing is left to save').to.have.length(2);
  });
});

describe('inline-edit: putting back', () => {
  it('Escape puts the saved value back and is taken; with nothing changed it is left alone', async () => {
    const { field } = await place(TITLE);
    const taken = [];
    box.addEventListener('keydown', (event) => event.key === 'Escape' && taken.push(event.defaultPrevented));
    await retype(field, 'Two');
    await sendKeys({ press: 'Escape' });
    expect(field.value).to.equal('One');
    await sendKeys({ press: 'Escape' });
    expect(taken).to.deep.equal([true, false]);
    await press(box.querySelector('#after'));
    expect(saves).to.deep.equal([]);
  });

  it('a reset that is canceled saves nothing by itself: the text is still to be saved', async () => {
    box.innerHTML = '<form><vera-inline-edit><input aria-label="Title" value="One"></vera-inline-edit></form>';
    const field = box.querySelector('input');
    await until(() => field.hasAttribute('data-vera-inline-edit'), 'the field to be served', 3000);
    await retype(field, 'Three');
    addEventListener('reset', (event) => event.preventDefault(), { once: true });
    box.querySelector('form').reset();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await sendKeys({ press: 'Enter' });
    expect(saves).to.deep.equal([['One', 'Three']]);
  });

  it('a reset makes the reset value the saved one', async () => {
    box.innerHTML = '<form><vera-inline-edit><input aria-label="Title" value="One"></vera-inline-edit></form>';
    const field = box.querySelector('input');
    await until(() => field.hasAttribute('data-vera-inline-edit'), 'the field to be served', 3000);
    await retype(field, 'Two');
    await sendKeys({ press: 'Enter' });
    box.querySelector('form').reset();
    /** The reset's own timer was set before this one. */
    await new Promise((resolve) => setTimeout(resolve, 0));
    await retype(field, 'Three');
    await sendKeys({ press: 'Escape' });
    expect(field.value).to.equal('One');
  });
});

describe('inline-edit: the look', () => {
  it('is 24px tall or more, the same box at rest, hovered and focused, with its text in the page color on the surface', async () => {
    const { field } = await place(TITLE);
    const rect = () => {
      const { x, y, width, height } = field.getBoundingClientRect();
      return [x, y, width, height];
    };
    const rest = rect();
    const edge = getComputedStyle(field).borderTopColor;
    expect(rest[3]).to.be.at.least(24);
    await sendMouse({ type: 'move', position: [Math.round(rest[0] + 5), Math.round(rest[1] + 5)] });
    await until(() => getComputedStyle(field).borderTopColor !== edge, 'CONTROL: the hover edge', 3000);
    expect(rect()).to.deep.equal(rest);
    box.style.color = 'rgb(255, 255, 255)';
    expect(getComputedStyle(field).color, 'CONTROL: inherited at rest').to.equal('rgb(255, 255, 255)');
    field.focus();
    expect(rect()).to.deep.equal(rest);
    expect(getComputedStyle(field).color).to.not.equal('rgb(255, 255, 255)');
  });

  it('look none drops it', async () => {
    const { field } = await place('<input aria-label="Title" value="One"><i></i>');
    const { backgroundColor } = getComputedStyle(field);
    expect(backgroundColor, 'CONTROL').to.equal('rgba(0, 0, 0, 0)');
    field.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle(field).backgroundColor).to.not.equal(backgroundColor);
  });
});

describe('inline-edit: a tap, a dialog and a submit button', () => {
  /** A tap as touch sends it: the pointer is up a task before the mouse events, and a button that takes no focus. */
  const tap = async (field, target, between = 20) => {
    const fire = (Type, name) => target.dispatchEvent(new Type(name, { bubbles: true, composed: true, cancelable: true }));
    fire(PointerEvent, 'pointerdown');
    fire(PointerEvent, 'pointerup');
    if (between > 0) await new Promise((resolve) => setTimeout(resolve, between));
    fire(MouseEvent, 'mousedown');
    field.blur();
    /** Long enough for a timer the pointer left behind to run while the button is still down. */
    await new Promise((resolve) => setTimeout(resolve, 20));
    fire(MouseEvent, 'mouseup');
    target.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
  };

  for (const [when, between] of [['a task later', 20], ['at once, with the first timer still to run', 0]])
    it(`a tap on cancel, its mouse events ${when}, saves nothing (CONTROL: the same tap outside saves)`, async () => {
    const { host, field } = await place(TITLE + BUTTONS);
    await retype(field, 'Two');
    await tap(field, host.querySelector('[data-vera-part="cancel"]'), between);
    expect(saves).to.deep.equal([]);
    expect(field.value).to.equal('One');
    await retype(field, 'Three');
    await tap(field, box.querySelector('#after'), between);
    expect(saves, 'CONTROL').to.deep.equal([['One', 'Three']]);
  });

  it('in a modal dialog, Escape with a change puts it back and leaves the dialog open; the next closes it', async () => {
    box.innerHTML = '<dialog><vera-inline-edit><input aria-label="Title" value="One"></vera-inline-edit></dialog>';
    const dialog = box.querySelector('dialog');
    const field = box.querySelector('input');
    dialog.showModal();
    await until(() => field.hasAttribute('data-vera-inline-edit'), 'the field to be served', 3000);
    await retype(field, 'Two');
    await sendKeys({ press: 'Escape' });
    expect(field.value).to.equal('One');
    expect(dialog.open, `${ON}: still open`).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await until(() => !dialog.open, 'CONTROL: the dialog to close', 3000);
  });

  it('says that a save button would submit the form, and nothing about one that does not', async () => {
    const { warn } = console;
    const heard = [];
    console.warn = (...args) => heard.push(String(args[0]));
    try {
      /** The one that is right comes first, so its check has run by the other's warning. */
      box.innerHTML = `<form><vera-inline-edit>${TITLE}${BUTTONS}</vera-inline-edit></form><form><vera-inline-edit>${TITLE}<button data-vera-part="save">Save</button></vera-inline-edit></form>`;
      await until(() => heard.some((line) => line.includes('inline-edit-submits')), 'the warning', 3000);
      expect(heard, 'one, not of type="button"').to.have.length(1);
    } finally {
      console.warn = warn;
    }
  });
});
