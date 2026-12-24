/**
 * **The keys that come between a `<vera-select>`'s opening and the frame that focuses its search line.** A busy page draws that frame late,
 * and a person types on. The rows hold every frame back and send real keys, so the moment lasts as long as the row needs it; jsdom
 * focuses anything, a list not drawn yet too, so only an engine can say this.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys as send } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/select';
import { ON } from './engine.js';
import { trackKeys } from './keys.js';
import { until } from './until.js';

const { sendKeys, drain } = trackKeys(send);
wire([renderer, styles]);

const OPTIONS = ['Oslo', 'Istanbul', 'Lisbon', 'Paris'].map((label) => ({ label, value: label.toLowerCase() }));
const own = window.requestAnimationFrame;
const frames = () => new Promise((resolve) => own.call(window, () => own.call(window, () => setTimeout(resolve, 0))));

let element;
let held = [];
const hold = () => (window.requestAnimationFrame = (call) => held.push(call));
const release = async () => {
  window.requestAnimationFrame = own;
  for (const call of held.splice(0)) call(performance.now());
  await frames();
};
afterEach(async () => {
  await release();
  await drain();
  element?.remove();
});

const mount = async (attributes = '', inside = '') => {
  const box = document.createElement('div');
  box.innerHTML = `<vera-select aria-label="City" ${attributes}>${inside}</vera-select>`;
  element = document.body.appendChild(box.firstElementChild);
  element.options = OPTIONS;
  await frames();
  return element;
};
const part = (name) => element.querySelector(`[slot="${name}"]`) ?? element.shadowRoot.querySelector(`[part="${name}"]`);
const focused = (node) => node.getRootNode().activeElement === node;
const rows = () => [...element.shadowRoot.querySelectorAll('[part="option"]')];
const labels = () => rows().map((row) => row.textContent.trim());
const active = () => rows().find((row) => row.hasAttribute('data-active'))?.textContent.trim();
const isOpen = () => part('menu').getAttribute('data-state') === 'open';
/** Opened by a real key with every frame held back; the list is drawn and the focus is still on the trigger. */
const openHeld = async () => {
  part('trigger').focus();
  hold();
  await sendKeys({ press: 'Enter' });
  await until(isOpen, `${ON}: the list to be drawn`, 2000);
  expect(held.length, `${ON}: CONTROL, the frame is held back`).to.be.above(0);
  expect(focused(part('trigger')), `${ON}: CONTROL, the focus has not moved`).to.equal(true);
};

for (const [what, attributes, inside] of [
  ['searchable', 'searchable', ''],
  ['creatable', 'creatable', ''],
  ["the page's own search", '', '<input slot="search" aria-label="Find">'],
  ["the page's own trigger", 'searchable', '<button type="button" slot="trigger">City</button>'],
])
  it(`${what}: every letter typed before the frame is in the search, which filters by it`, async () => {
    await mount(attributes, inside);
    await openHeld();
    await sendKeys({ type: 'lis' });
    expect(part('search').value, ON).to.equal('lis');
    expect(focused(part('search')), ON).to.equal(true);
    await until(() => labels()[0] === 'Lisbon' && !labels().includes('Oslo'), () => `${ON}: the list to be filtered, ${labels()}`, 2000);
    await release();
    expect([part('search').value, focused(part('search'))], `${ON}: when the frame comes`).to.deep.equal(['lis', true]);
  });

it('Backspace and Delete before the frame take no value away (CONTROL: on the closed trigger each does)', async () => {
  await mount('searchable multi clearable');
  let changes = 0;
  element.addEventListener('change', () => changes++);
  for (const key of ['Backspace', 'Delete']) {
    element.value = ['oslo', 'paris'];
    await frames();
    await openHeld();
    changes = 0;
    await sendKeys({ press: key });
    expect([element.value, changes], `${ON}: ${key}`).to.deep.equal([['oslo', 'paris'], 0]);
    await release();
    await sendKeys({ press: 'Escape' });
    await until(() => !isOpen() && focused(part('trigger')), `${ON}: closed`, 2000);
    await sendKeys({ press: key });
    expect([element.value, changes], `${ON}: CONTROL, ${key} closed`).to.deep.equal([key === 'Delete' ? [] : ['oslo'], 1]);
  }
});

it('opened, closed and opened again before the first frame: every letter is in the search, as each frame comes', async () => {
  await mount('searchable');
  await openHeld();
  await sendKeys({ press: 'Escape' });
  await until(() => !isOpen() && focused(part('trigger')), `${ON}: closed`, 2000);
  await sendKeys({ press: 'Enter' });
  await until(isOpen, `${ON}: open again`, 2000);
  expect([held.length > 1, focused(part('trigger'))], `${ON}: CONTROL, a frame of each opening is held back`).to.deep.equal([true, true]);
  /** The first opening's frame alone, then a letter, then the rest. */
  held.shift()(performance.now());
  await sendKeys({ type: 'l' });
  expect([part('search').value, focused(part('search'))], `${ON}: after the first`).to.deep.equal(['l', true]);
  await sendKeys({ type: 'is' });
  await release();
  expect([part('search').value, focused(part('search'))], `${ON}: after the last`).to.deep.equal(['lis', true]);
});

it('a paste before the frame lands in the search, and takes no value away', async () => {
  const from = document.body.appendChild(Object.assign(document.createElement('input'), { value: 'lis' }));
  try {
    from.focus();
    await sendKeys({ press: 'ControlOrMeta+a' });
    await sendKeys({ press: 'ControlOrMeta+c' });
    from.value = '';
    await sendKeys({ press: 'ControlOrMeta+v' });
    expect(from.value, `${ON}: CONTROL, the engine copies and pastes here`).to.equal('lis');
    await mount('searchable multi clearable');
    element.value = ['oslo', 'paris'];
    await frames();
    await openHeld();
    await sendKeys({ press: 'ControlOrMeta+v' });
    await until(() => part('search').value === 'lis', () => `${ON}: the paste, "${part('search').value}"`, 2000);
    expect(element.value, ON).to.deep.equal(['oslo', 'paris']);
  } finally {
    from.remove();
  }
});

it('Space before the frame is a character of the search, and chooses nothing', async () => {
  await mount('searchable');
  await openHeld();
  await sendKeys({ press: ' ' });
  expect([part('search').value, element.value, isOpen()], ON).to.deep.equal([' ', '', true]);
});

it('the arrows, Home and End, Enter, Escape and Tab before the frame do what they do in an open list', async () => {
  await mount('searchable');
  await openHeld();
  for (const [key, row] of [['ArrowDown', 'Istanbul'], ['End', 'Paris'], ['Home', 'Oslo'], ['ArrowDown', 'Istanbul']]) {
    await sendKeys({ press: key });
    await until(() => active() === row, () => `${ON}: ${key} to ${row}, on ${active()}`, 2000);
  }
  await sendKeys({ press: 'Enter' });
  await until(() => !isOpen(), `${ON}: Enter to close it`, 2000);
  expect(element.value, `${ON}: Enter`).to.equal('istanbul');
  await release();
  for (const key of ['Escape', 'Tab']) {
    await openHeld();
    await sendKeys({ press: key });
    await until(() => !isOpen(), `${ON}: ${key} to close it`, 2000);
    await release();
    expect([element.value, focused(part('search'))], `${ON}: ${key}`).to.deep.equal(['istanbul', false]);
  }
});

it('CONTROL: with no search a word moves the highlight, before the frame and after it', async () => {
  await mount();
  await openHeld();
  await sendKeys({ type: 'lis' });
  await until(() => active() === 'Lisbon', () => `${ON}: on ${active()}`, 2000);
  expect([labels().length, focused(part('trigger'))], ON).to.deep.equal([OPTIONS.length, true]);
});

it('a word begun on the closed trigger moves the highlight until the frame, as it did', async () => {
  await mount('searchable');
  part('trigger').focus();
  hold();
  await sendKeys({ type: 'lis' });
  await until(() => isOpen() && active() === 'Lisbon', () => `${ON}: on ${active()}`, 2000);
  expect([labels().length, part('search').value], ON).to.deep.equal([OPTIONS.length, '']);
});

it('after the frame the trigger, focused again while the list is open, keeps its own keys: Backspace takes the last pill', async () => {
  await mount('searchable multi');
  element.value = ['oslo', 'paris'];
  await frames();
  await openHeld();
  await release();
  await until(() => focused(part('search')), `${ON}: CONTROL, the frame focused the search`, 2000);
  part('trigger').focus();
  await sendKeys({ press: 'Backspace' });
  expect([element.value, isOpen()], ON).to.deep.equal([['oslo'], true]);
});
