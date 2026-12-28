/**
 * **<vera-input shortcut> in the three engines**: a real key goes to the field and is not typed in it, a key typed elsewhere stays there,
 * and an input the platform gives no focus to (hidden, inert, behind a modal) leaves the key to the page.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/input/dist/development/vera-input.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const FIELD = '<vera-input shortcut="/"><input aria-label="Search"><kbd data-vera-part="shortcut" hidden>/</kbd></vera-input>';
let box;
/** The keys the document heard, each with whether it was taken: read after the element's own listener. */
let keys;
/**
 * A "/" nobody takes is Firefox's quick find: it looks the sign up in the page, finds the hint, and takes the focus away some milliseconds later, now and then in the middle of a row. So one
 * that is typed nowhere is kept from the engine, once it is noted that the component left it alone.
 */
const onKey = (event) => {
  keys.push([event.key, event.defaultPrevented]);
  if (!event.composedPath()[0].closest?.('input,textarea,[contenteditable]')) event.preventDefault();
};
beforeEach(() => {
  keys = [];
  box = document.body.appendChild(document.createElement('div'));
  window.addEventListener('keydown', onKey);
});
afterEach(() => {
  window.removeEventListener('keydown', onKey);
  box.remove();
});
const place = async (markup) => {
  box.innerHTML = `<button id="from">b</button>${markup}`;
  await until(() => [...box.querySelectorAll('vera-input input')].every((input) => input.hasAttribute('aria-keyshortcuts')), `${ON}: the fields to be served`, 4000);
  box.querySelector('#from').focus();
  return box.querySelector('vera-input input');
};
/** Presses / where focus is, and waits until it was heard; whether it was taken. */
const slash = async () => {
  const before = keys.length;
  await sendKeys({ press: '/' });
  await until(() => keys.length > before, `${ON}: the key to be heard`, 2000);
  return keys[keys.length - 1][1];
};

it('the key goes to the field and is not typed in it; pressed there it is typed (CONTROL)', async () => {
  const input = await place(FIELD);
  expect(box.querySelector('kbd').checkVisibility(), `${ON}: the hint is shown`).to.equal(true);
  expect(await slash(), ON).to.equal(true);
  expect([document.activeElement === input, input.value], ON).to.deep.equal([true, '']);
  expect(await slash(), `${ON}: CONTROL`).to.equal(false);
  await until(() => input.value === '/', () => `${ON}: CONTROL, typed: ${input.value}`, 2000);
});

it('held down it types nothing in the field it went to (CONTROL: another key does)', async () => {
  const input = await place(FIELD);
  await sendKeys({ down: '/' });
  await sendKeys({ down: '/' });
  await sendKeys({ down: '/' });
  await sendKeys({ up: '/' });
  await sendKeys({ press: 'a' });
  await until(() => input.value.includes('a'), `${ON}: CONTROL`, 2000);
  expect(input.value, ON).to.equal('a');
  expect(keys, `${ON}: each is taken, the repeated ones too, and the other key isn't`).to.deep.equal([['/', true], ['/', true], ['/', true], ['a', false]]);
});

it('typed in a textarea, in editable text or in a field inside a shadow root it stays there (CONTROL: from a button it goes)', async () => {
  const input = await place(`${FIELD}<textarea></textarea><p contenteditable>a</p><div id="shadow"></div>`);
  const root = box.querySelector('#shadow').attachShadow({ mode: 'open' });
  root.innerHTML = '<input>';
  for (const [field, read] of [
    [box.querySelector('textarea'), (node) => node.value],
    [box.querySelector('[contenteditable]'), (node) => node.textContent],
    [root.querySelector('input'), (node) => node.value],
  ]) {
    field.focus();
    expect(await slash(), `${ON}: ${field.localName}`).to.equal(false);
    await until(() => read(field).includes('/'), () => `${ON}: ${field.localName} holds ${read(field)}`, 2000);
    expect(document.activeElement === input, `${ON}: ${field.localName}`).to.equal(false);
  }
  box.querySelector('#from').focus();
  expect(await slash(), `${ON}: CONTROL`).to.equal(true);
});

for (const [what, put, back] of [
  ['disabled by its fieldset', (holder) => (holder.disabled = true), (holder) => (holder.disabled = false)],
  ['hidden', (holder) => (holder.hidden = true), (holder) => (holder.hidden = false)],
  ['visibility: hidden', (holder) => (holder.style.visibility = 'hidden'), (holder) => (holder.style.visibility = '')],
  ['inert', (holder) => (holder.inert = true), (holder) => (holder.inert = false)],
])
  it(`an input that is ${what} leaves the key alone, and focus where it was (CONTROL: freed, it has it)`, async () => {
    const input = await place(`<fieldset>${FIELD}</fieldset>`);
    const holder = box.querySelector('fieldset');
    put(holder);
    expect(await slash(), ON).to.equal(false);
    expect(document.activeElement?.id, ON).to.equal('from');
    back(holder);
    expect(await slash(), `${ON}: CONTROL`).to.equal(true);
    expect(document.activeElement === input, `${ON}: CONTROL`).to.equal(true);
  });

it('behind an open modal dialog it leaves the key alone, and one inside the dialog has it (CONTROL: closed, the page\'s has it)', async () => {
  const input = await place(`${FIELD}<dialog><button id="in">b</button></dialog>`);
  const dialog = box.querySelector('dialog');
  dialog.showModal();
  expect(await slash(), ON).to.equal(false);
  expect(dialog.contains(document.activeElement), ON).to.equal(true);
  dialog.insertAdjacentHTML('beforeend', FIELD);
  const inside = dialog.querySelector('vera-input input');
  await until(() => inside.hasAttribute('aria-keyshortcuts'), `${ON}: the one inside to be served`, 4000);
  expect([await slash(), document.activeElement === inside], ON).to.deep.equal([true, true]);
  dialog.close();
  box.querySelector('#from').focus();
  expect([await slash(), document.activeElement === input], `${ON}: CONTROL`).to.deep.equal([true, true]);
});

it('of two fields with one key, the first that can be reached has it', async () => {
  const input = await place(`<div hidden>${FIELD}</div>${FIELD}`);
  expect(await slash(), ON).to.equal(true);
  expect(document.activeElement === box.querySelectorAll('vera-input input')[1], ON).to.equal(true);
  box.querySelector('div').hidden = false;
  box.querySelector('#from').focus();
  await slash();
  expect(document.activeElement === input, `${ON}: CONTROL, shown it is the first`).to.equal(true);
});

it('Mod and a letter, by the system the input itself names', async () => {
  const input = await place(FIELD.replace('"/"', '"Mod+K"'));
  const said = input.getAttribute('aria-keyshortcuts');
  expect(said, ON).to.be.oneOf(['Control+K', 'Meta+K']);
  await sendKeys({ press: said.replace('K', 'k') });
  await until(() => document.activeElement === input, () => `${ON}: focus, not ${document.activeElement?.outerHTML.slice(0, 80)}`, 2000);
  expect(input.value, ON).to.equal('');
});
