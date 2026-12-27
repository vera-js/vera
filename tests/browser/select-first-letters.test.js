/**
 * **The keys that open a `<vera-select>`, and those that come between its opening and the frame that focuses its search line.** A busy page draws that frame late,
 * and a person types on. The rows hold every frame back and send real keys, so the moment lasts as long as the row needs it; jsdom
 * focuses anything, a list not drawn yet too, so only an engine can say this.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys as send } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/select';
import '@vera-components/input';
import { ON } from './engine.js';
import { trackKeys } from './keys.js';
import { VoidReading, heard, readTwice } from './late-runner.js';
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
const takeAway = async () => {
  await release();
  await drain();
  element?.remove();
};
afterEach(takeAway);
/** Letters half a second apart are two words. */
const wordTyped = async (word) => {
  const inputs = heard(`"${word}" typed`, 500, [[part('trigger'), 'keydown']]);
  await sendKeys({ type: word });
  inputs.check(word.length);
};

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
  /** An opening before this one may be less than a frame ago, on a busy machine whose keys come fast: its frame would move the focus in this one (WebKit, 13 of 150 under load). */
  await frames();
  part('trigger').focus();
  hold();
  await sendKeys({ press: 'Enter' });
  await until(isOpen, `${ON}: the list to be drawn`, 2000);
  expect(held.length, `${ON}: CONTROL, the frame is held back`).to.be.above(0);
  expect(focused(part('trigger')), `${ON}: CONTROL, the focus has not moved`).to.equal(true);
};

const SEARCHES = [
  ['searchable', 'searchable', ''],
  ['creatable', 'creatable', ''],
  ["the page's own search", '', '<input slot="search" aria-label="Find">'],
  ["the page's own trigger", 'searchable', '<button type="button" slot="trigger">City</button>'],
];
const isFiltered = () => until(() => labels()[0] === 'Lisbon' && !labels().includes('Oslo'), () => `${ON}: the list to be filtered, ${labels()}`, 2000);
for (const [what, attributes, inside] of SEARCHES) {
  it(`${what}: every letter typed before the frame is in the search, which filters by it`, async () => {
    await mount(attributes, inside);
    await openHeld();
    await sendKeys({ type: 'lis' });
    expect(part('search').value, ON).to.equal('lis');
    expect(focused(part('search')), ON).to.equal(true);
    await isFiltered();
    await release();
    expect([part('search').value, focused(part('search'))], `${ON}: when the frame comes`).to.deep.equal(['lis', true]);
  });

  for (const late of [true, false])
    it(`${what}: a word typed on the closed trigger opens it and is the search's text, whole, with its frame ${late ? 'held back' : 'on time'}`, async () => {
      await mount(attributes, inside);
      part('trigger').focus();
      if (late) hold();
      await sendKeys({ type: 'lis' });
      expect([part('search').value, focused(part('search')), isOpen()], ON).to.deep.equal(['lis', true, true]);
      await isFiltered();
      await release();
      expect([part('search').value, element.shadowRoot.querySelectorAll('[part="menu"][data-state="open"]').length], `${ON}: when the frame comes`).to.deep.equal(['lis', 1]);
    });
}

for (const [what, attributes, inside] of SEARCHES.filter(([name]) => name === 'searchable' || name === "the page's own trigger"))
  it(`${what}: an input on the page whose shortcut is that letter does not take it, closed or before the frame (CONTROL: from a button it does, and Mod+K does from the select)`, async () => {
    const box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = '<button type="button">b</button><vera-input shortcut="s"><input aria-label="Find"></vera-input><vera-input shortcut="Mod+K"><input aria-label="Command"></vera-input>';
    const [find, command] = box.querySelectorAll('input');
    try {
      await until(() => command.hasAttribute('aria-keyshortcuts') && find.hasAttribute('aria-keyshortcuts'), `${ON}: the inputs to be served`, 4000);
      await mount(attributes, inside);
      const typed = () => [part('search').value, focused(part('search')), find.value, document.activeElement === find];
      part('trigger').focus();
      await sendKeys({ press: 's' });
      expect(typed(), `${ON}: closed`).to.deep.equal(['s', true, '', false]);
      await sendKeys({ press: 'Backspace' });
      await sendKeys({ press: 'Escape' });
      await until(() => !isOpen() && focused(part('trigger')), `${ON}: closed again`, 2000);
      await openHeld();
      await sendKeys({ press: 's' });
      expect(typed(), `${ON}: before the frame`).to.deep.equal(['s', true, '', false]);
      await release();
      await sendKeys({ press: 'Escape' });
      await until(() => !isOpen() && focused(part('trigger')), `${ON}: closed at the end`, 2000);
      await sendKeys({ press: command.getAttribute('aria-keyshortcuts').replace('K', 'k') });
      await until(() => document.activeElement === command, `${ON}: CONTROL, Mod+K from the closed select`, 2000);
      box.querySelector('button').focus();
      await sendKeys({ press: 's' });
      await until(() => document.activeElement === find && find.value === '', `${ON}: CONTROL, from a button`, 2000);
    } finally {
      box.remove();
    }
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

/**
 * The clipboard is the machine's, one for every page and program: a page tested beside this one can write to it between the copy and the paste (WebKit on Windows
 * does at every drag: the search once held the address of a link dragged in another file). So the copy is the last thing before the list opens, and a clipboard that no longer holds
 * the copied text makes the reading void: it is taken once more from a new copy. A paste that did not land while the clipboard still held it is the select's failure, at once.
 */
it('a paste before the frame lands in the search, and takes no value away', readTwice(async () => {
  await mount('searchable multi clearable');
  element.value = ['oslo', 'paris'];
  await frames();
  const from = document.body.appendChild(Object.assign(document.createElement('input'), { value: 'lis' }));
  const pasted = async () => {
    from.value = '';
    from.focus();
    await sendKeys({ press: 'ControlOrMeta+v' });
    return from.value;
  };
  try {
    from.focus();
    await sendKeys({ press: 'ControlOrMeta+a' });
    await sendKeys({ press: 'ControlOrMeta+c' });
    const copied = await pasted();
    if (copied !== 'lis') throw new VoidReading(`${ON}: CONTROL, the engine copies and pastes here: right after the copy the clipboard gave "${copied}"`);
    await openHeld();
    await sendKeys({ press: 'ControlOrMeta+v' });
    try {
      await until(() => part('search').value === 'lis', () => `${ON}: the paste, "${part('search').value}"`, 2000);
    } catch (error) {
      const holds = await pasted();
      throw holds === 'lis' ? error : new VoidReading(`${error.message}; the clipboard was changed after the copy: it holds "${holds}"`, { cause: error });
    }
    expect(element.value, ON).to.deep.equal(['oslo', 'paris']);
  } finally {
    from.remove();
  }
}, takeAway));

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

it('Tab before the frame goes to the next control after the select, and Shift+Tab to the one before it, each in one press', async () => {
  await mount('searchable');
  const [before, after] = ['before', 'after'].map((where) => {
    const button = document.createElement('button');
    button.textContent = where;
    element[where](button);
    return button;
  });
  try {
    for (const [key, to] of [['Tab', after], ['Shift+Tab', before]]) {
      await openHeld();
      await sendKeys({ press: key });
      await until(() => !isOpen(), `${ON}: ${key} to close it`, 2000);
      await release();
      expect(document.activeElement === element ? `the select's ${element.shadowRoot.activeElement?.getAttribute('part')}` : document.activeElement.textContent, `${ON}: ${key}`).to.equal(to.textContent);
    }
  } finally {
    before.remove();
    after.remove();
  }
});

it('CONTROL: with no search a word moves the highlight, before the frame and after it', readTwice(async () => {
  await mount();
  await openHeld();
  await wordTyped('lis');
  await until(() => active() === 'Lisbon', () => `${ON}: on ${active()}`, 2000);
  expect([labels().length, focused(part('trigger'))], ON).to.deep.equal([OPTIONS.length, true]);
}, takeAway));

it('closed: Space, Enter and the arrows open it and type nothing, and a key with Ctrl, Alt or Meta opens nothing', async () => {
  await mount('searchable');
  for (const key of [' ', 'Enter', 'ArrowDown', 'ArrowUp']) {
    part('trigger').focus();
    await sendKeys({ press: key });
    await until(() => isOpen() && focused(part('search')), `${ON}: "${key}" to open it`, 2000);
    expect(part('search').value, `${ON}: "${key}"`).to.equal('');
    await sendKeys({ press: 'Escape' });
    await until(() => !isOpen() && focused(part('trigger')), `${ON}: closed`, 2000);
  }
  for (const key of ['ctrlKey', 'altKey', 'metaKey']) {
    /** Made here: a real one is the browser's own command. */
    const event = new KeyboardEvent('keydown', { key: 'l', [key]: true, bubbles: true, cancelable: true, composed: true });
    part('trigger').dispatchEvent(event);
    await frames();
    expect([event.defaultPrevented, isOpen(), part('search').value], `${ON}: ${key}`).to.deep.equal([false, false, '']);
  }
});

it('disabled, or with its opening refused by the page: a letter opens nothing and is nowhere', async () => {
  await mount('searchable');
  let asked = 0;
  const refuse = (event) => (asked++, event.preventDefault());
  element.addEventListener('beforetoggle', refuse);
  part('trigger').focus();
  await sendKeys({ press: 'l' });
  await frames();
  expect([asked, isOpen(), part('search').value, focused(part('trigger'))], `${ON}: refused`).to.deep.equal([1, false, '', true]);
  element.removeEventListener('beforetoggle', refuse);
  element.disabled = true;
  await sendKeys({ press: 'l' });
  await frames();
  expect([isOpen(), part('search').value], `${ON}: disabled`).to.deep.equal([false, '']);
  element.disabled = false;
  await frames();
  part('trigger').focus();
  await sendKeys({ press: 'l' });
  await until(() => isOpen() && part('search').value === 'l', `${ON}: CONTROL, the same key once nothing is in its way`, 2000);
});

it('CONTROL: with no search a word typed on the closed trigger opens it and moves the highlight', readTwice(async () => {
  await mount();
  part('trigger').focus();
  await wordTyped('lis');
  await until(() => isOpen() && active() === 'Lisbon', () => `${ON}: on ${active()}`, 2000);
  expect([labels().length, focused(part('trigger'))], ON).to.deep.equal([OPTIONS.length, true]);
}, takeAway));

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
