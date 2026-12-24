/**
 * **<vera-menubar> over real <vera-menu>s in the three engines**: one Tab stop, the APG's keys along the bar and across open menus, a
 * mouse that switches only while one is open, disabled items, right to left, and the roles put back. It needs menu's `show(focus)`.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/menu';
import '../../packages/components/menubar/dist/development/vera-menubar.js';
import { ON } from './engine.js';
import { squeezed } from './squeezed.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const settle = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const menu = (name, items, more = '') =>
  `<vera-menu><button type="button" slot="trigger" id="${name}" ${more}>${name}</button><div slot="menu" popover>${items.map((item) => `<button type="button" id="${item}">${item}</button>`).join('')}</div></vera-menu>`;

let box;
let host;
const $ = (id) => box.querySelector(`#${id}`);
const focused = () => document.activeElement?.id;
const open = () => [...box.querySelectorAll('[slot="menu"]:popover-open')].map((node) => node.parentElement.firstElementChild.id);
const place = async (attributes = '', view = '', more = '<button type="button" id="Help">Help</button>') => {
  box.innerHTML = `<button id="before">b</button><vera-menubar aria-label="Document" ${attributes}>${menu('File', ['New', 'Open'])}${menu('Edit', ['Undo', 'Redo'])}${menu('View', ['Zoom'], view)}${more}</vera-menubar><button id="after">a</button>`;
  host = box.querySelector('vera-menubar');
  await until(() => $('File').getAttribute('role') === 'menuitem' && $('File').hasAttribute('popovertarget'), 'the bar and its menus', 4000);
  await settle();
};
const over = (id) => {
  const rect = $(id).getBoundingClientRect();
  return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
};
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.paddingBlockEnd = '200px';
});
afterEach(async () => {
  await resetMouse();
  box.remove();
});

it('it is a menubar of menuitems with one Tab stop, and the arrows go around it with nothing opened', async () => {
  await place();
  expect([host.getAttribute('role'), $('Help').getAttribute('role')]).to.deep.equal(['menubar', 'menuitem']);
  expect(['File', 'Edit', 'View', 'Help'].map((id) => $(id).getAttribute('tabindex'))).to.deep.equal(['0', '-1', '-1', '-1']);
  $('File').focus();
  for (const [press, to] of [['ArrowRight', 'Edit'], ['End', 'Help'], ['ArrowRight', 'File'], ['ArrowLeft', 'Help'], ['Home', 'File']]) {
    await sendKeys({ press });
    expect(focused(), `${ON}: ${press}`).to.equal(to);
  }
  await sendKeys({ press: 'v' });
  expect(focused(), `${ON}: a letter`).to.equal('View');
  expect(open()).to.deep.equal([]);
});

it('a letter goes by an item\'s own words, a shortcut shown before them left out (CONTROL: focus starts on File)', async () => {
  await place('', '', '<button type="button" id="Help"><kbd>F1</kbd> Help</button>');
  $('File').focus();
  expect(focused(), `${ON}: CONTROL`).to.equal('File');
  await sendKeys({ press: 'h' });
  expect(focused(), ON).to.equal('Help');
  expect(open()).to.deep.equal([]);
});

it('Down opens on the first item and Up on the last; Right in a menu opens the next with focus on the bar, and Down then goes in', async () => {
  await place();
  $('File').focus();
  await sendKeys({ press: 'ArrowUp' });
  await until(() => focused() === 'Open', 'the last item', 4000);
  await sendKeys({ press: 'Escape' });
  await until(() => open().length === 0 && focused() === 'File', 'the bar again', 4000);
  await sendKeys({ press: 'ArrowDown' });
  await until(() => focused() === 'New', 'the first item', 4000);
  await sendKeys({ press: 'ArrowRight' });
  await until(() => open().join() === 'Edit', 'the next menu alone', 4000);
  await settle();
  expect(focused()).to.equal('Edit');
  await sendKeys({ press: 'ArrowDown' });
  await until(() => focused() === 'Undo', 'Down to go in', 4000);
  await sendKeys({ press: 'ArrowLeft' });
  await until(() => open().join() === 'File' && focused() === 'File', 'Left to go back', 4000);
  await sendKeys({ press: 'ArrowLeft' });
  await until(() => open().length === 0 && focused() === 'Help', 'an item with no menu closes the open one', 4000);
});

it('a mouse over another item switches only while one is open (CONTROL: with none open it opens nothing)', async () => {
  await place();
  await sendMouse({ type: 'move', position: over('File') });
  await sendMouse({ type: 'move', position: over('Edit') });
  await settle();
  expect(open(), 'CONTROL').to.deep.equal([]);
  await sendMouse({ type: 'click', position: over('Edit') });
  await until(() => open().join() === 'Edit', 'a press opens', 4000);
  await sendMouse({ type: 'move', position: over('File') });
  await until(() => open().join() === 'File', 'the mouse to switch', 4000);
  expect(focused()).to.equal('File');
});

it('an aria-disabled item takes focus and opens nothing, a disabled one is passed over', async () => {
  await place('', 'aria-disabled="true"');
  $('Edit').focus();
  await sendKeys({ press: 'ArrowRight' });
  expect(focused()).to.equal('View');
  await sendKeys({ press: 'ArrowDown' });
  await sendKeys({ press: 'Enter' });
  $('View').click();
  await settle();
  expect(open()).to.deep.equal([]);
  $('View').removeAttribute('aria-disabled');
  $('View').click();
  await until(() => open().join() === 'View', 'CONTROL: enabled, the same press opens', 4000);
  await sendKeys({ press: 'Escape' });
  $('View').disabled = true;
  $('Edit').focus();
  await sendKeys({ press: 'ArrowRight' });
  expect(focused()).to.equal('Help');
});

it('an aria-disabled plain button of the bar hears no press (CONTROL: enabled, it does)', async () => {
  await place();
  let pressed = 0;
  $('Help').addEventListener('click', () => pressed++);
  $('Help').setAttribute('aria-disabled', 'true');
  $('Help').click();
  expect(pressed).to.equal(0);
  $('Help').removeAttribute('aria-disabled');
  $('Help').click();
  expect(pressed, 'CONTROL').to.equal(1);
});

it('Tab from inside a menu closes it and leaves the bar', async () => {
  await place();
  $('File').focus();
  await sendKeys({ press: 'ArrowDown' });
  await until(() => focused() === 'New', 'the first item', 4000);
  await sendKeys({ press: 'Tab' });
  await until(() => open().length === 0, 'it to close', 4000);
  /** WebKit's Tab passes buttons by on a Mac unless its setting says otherwise; on it only the closing is read. */
  if (!/webkit/i.test(ON)) expect(focused()).to.equal('after');
});

it('right to left, Left goes on', async () => {
  await place('dir="rtl"');
  $('File').focus();
  await sendKeys({ press: 'ArrowLeft' });
  expect(focused()).to.equal('Edit');
  await sendKeys({ press: 'ArrowDown' });
  await until(() => focused() === 'Undo', 'the first item', 4000);
  await sendKeys({ press: 'ArrowLeft' });
  await until(() => open().join() === 'View', 'the next menu', 4000);
});

it('a menu added later is an item too, and the element taken out puts the roles back', async () => {
  await place();
  host.insertAdjacentHTML('beforeend', menu('More', ['Last']));
  await until(() => $('More').getAttribute('role') === 'menuitem', 'its role', 4000);
  expect($('More').getAttribute('tabindex')).to.equal('-1');
  host.remove();
  await until(() => !host.hasAttribute('role'), 'the role to go', 4000);
  expect([...host.querySelectorAll(':scope>[role],:scope>*>[slot="trigger"][role]')].length).to.equal(0);
});

it('an item that leaves the bar loses the role we gave it, and a role the page wrote since stays (CONTROL: both had ours)', async () => {
  await place();
  const help = $('Help');
  expect([help.getAttribute('role'), $('Edit').getAttribute('role')], 'CONTROL').to.deep.equal(['menuitem', 'menuitem']);
  box.append(help);
  await until(() => !help.hasAttribute('role'), 'the role to go', 4000);
  $('Edit').setAttribute('role', 'button');
  host.remove();
  await until(() => !host.hasAttribute('role'), 'the bar to be put back', 4000);
  expect(host.querySelector('#Edit').getAttribute('role')).to.equal('button');
});

it('a mouse that crosses a plain item still switches, until it leaves the bar (CONTROL: after that a hover opens nothing)', async () => {
  await place();
  await sendMouse({ type: 'click', position: over('File') });
  await until(() => open().join() === 'File', 'a press opens', 4000);
  await sendMouse({ type: 'move', position: over('Help') });
  await until(() => open().length === 0, 'a plain item to close it', 4000);
  await sendMouse({ type: 'move', position: over('View') });
  await until(() => open().join() === 'View', 'the next one to open', 4000);
  await sendMouse({ type: 'move', position: over('Help') });
  await until(() => open().length === 0, 'closed again', 4000);
  await sendMouse({ type: 'move', position: over('before') });
  await sendMouse({ type: 'move', position: over('Edit') });
  await settle();
  expect(open(), 'CONTROL').to.deep.equal([]);
});

it('an item chosen with the mouse ends the switching: a hover then opens nothing (CONTROL: before it, a hover did)', async () => {
  await place();
  await sendMouse({ type: 'click', position: over('File') });
  await until(() => open().join() === 'File', 'a press opens', 4000);
  await sendMouse({ type: 'move', position: over('Help') });
  await until(() => open().length === 0, 'a plain item to close it', 4000);
  await sendMouse({ type: 'move', position: over('Edit') });
  await until(() => open().join() === 'Edit', 'CONTROL', 4000);
  await sendMouse({ type: 'click', position: over('Undo') });
  await until(() => open().length === 0, 'the choice to close it', 4000);
  await sendMouse({ type: 'move', position: over('File') });
  await settle();
  expect(open()).to.deep.equal([]);
});

it('Left from a menu whose trigger was disabled meanwhile goes to the item before it', async () => {
  await place();
  $('View').focus();
  await sendKeys({ press: 'ArrowDown' });
  await until(() => focused() === 'Zoom', 'the first item', 4000);
  $('View').disabled = true;
  await sendKeys({ press: 'ArrowLeft' });
  await until(() => focused() === 'Edit', 'the item before', 4000);
});

it('the open item is filled, and look none drops it (CONTROL: a closed one is not)', async () => {
  await place();
  $('File').click();
  await until(() => open().join() === 'File', 'the menu', 4000);
  const fill = (id) => getComputedStyle($(id)).backgroundColor;
  /** The menu marks its trigger at the popover's toggle event, a task after it opened. */
  await until(() => fill('File') !== fill('Edit'), () => `${ON}: filled (${fill('File')})`, 2000);
  expect(getComputedStyle(host).display, 'CONTROL').to.equal('flex');
  host.setAttribute('data-vera-look', 'none');
  expect(getComputedStyle(host).display).to.not.equal('flex');
});

it('axe finds nothing, closed and open (CONTROL: it reports a bar item with no name)', async () => {
  const violations = async () => (await globalThis.axe.run(box, { resultTypes: ['violations'], rules: { region: { enabled: false } } })).violations.map((found) => found.id);
  await place();
  expect(await violations(), ON).to.deep.equal([]);
  $('File').click();
  await until(() => open().join() === 'File', 'the menu', 4000);
  /** Its fade ended: axe computes contrast through the opacity, which is part way during the fade (BROWSER-LEDGER). */
  const menu = box.querySelector('[slot="menu"]:popover-open');
  await until(() => menu.getAnimations().length === 0, `${ON}: the menu faded in`, 2000);
  expect(await violations(), `${ON}: open`).to.deep.equal([]);
  $('Help').textContent = '';
  expect((await violations()).length > 0, `${ON}: CONTROL`).to.equal(true);
});

it('development warns of a bar that holds links only, and not of one with a button too', async () => {
  const { warn } = console;
  const heard = [];
  console.warn = (...args) => heard.push(String(args[0]));
  try {
    box.innerHTML = `<vera-menubar aria-label="Bar"><a href="#a">A</a><button type="button">B</button></vera-menubar>`;
    box.append(document.createRange().createContextualFragment(`<vera-menubar aria-label="Bar"><a href="#a">A</a><a href="#b">B</a></vera-menubar>`));
    await until(() => heard.some((line) => line.includes('menubar-navigation')), 'the warning', 3000);
    expect(heard.filter((line) => line.includes('menubar-navigation')).length, 'CONTROL: not for the first').to.equal(1);
  } finally {
    console.warn = warn;
  }
});

it('in a bar kept on one line each item is as wide as its words (CONTROL: with a least width of 24 px the row squeezes them)', async () => {
  await place('style="flex-wrap:nowrap;inline-size:60px"');
  const items = ['File', 'Edit', 'View', 'Help'].map($);
  expect(new Set(items.map((item) => item.getBoundingClientRect().top)).size, `${ON}: CONTROL, one line`).to.equal(1);
  expect(items.map(squeezed), ON).to.deep.equal([false, false, false, false]);
  for (const item of items) expect(item.getBoundingClientRect().width, `${ON}: ${item.id}`).to.be.at.least(24);
  for (const item of items) item.style.minInlineSize = '24px';
  expect(items.some(squeezed), `${ON}: CONTROL`).to.equal(true);
});
