/**
 * **A <vera-menu> among another's items, in real engines**: the arrows into it and back, a mouse resting on its item, a
 * choice closing the whole stack, Tab leaving it, and where it opens. The platform keeps the outer menu open while a popover
 * inside it is; jsdom has no popover, so these are the engines' rows.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/menu';
/** Its own bundle, with a copy of the setup: the menu under another tag. */
import { defineAs } from '@vera-components/menu/element';
import '../../packages/components/menubar/dist/development/vera-menubar.js';
import { ever, until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const ANCHORS = CSS.supports('position-anchor', '--a');
const MARKUP =
  '<vera-menu id="file"><button slot="trigger" value="file">File</button><div slot="menu"><button value="new">New</button>' +
  '<vera-menu id="share"><button slot="trigger" value="share">Share</button><div slot="menu"><button value="mail">By mail</button>' +
  '<vera-menu id="export"><button slot="trigger" value="export">Export as</button><div slot="menu"><button value="pdf">PDF</button><button value="png">PNG</button></div></vera-menu>' +
  '<button value="link">Copy a link</button></div></vera-menu>' +
  '<button value="close">Close</button></div></vera-menu>';

let holder;
let chosen;
beforeEach(async () => {
  /** Out of the way of every menu, so each row's first move is a move. */
  await sendMouse({ type: 'move', position: [2, 2] });
  holder = document.createElement('div');
  holder.style.cssText = 'padding:40px;width:200px';
  holder.innerHTML = `<button value="before">before</button>${MARKUP}<button value="after">after</button>`;
  document.body.append(holder);
  chosen = [];
  holder.querySelector('#file').addEventListener('menuaction', (event) => chosen.push(`${event.target.id}:${event.detail.value}`));
  await frame();
});
afterEach(() => holder.remove());

const item = (value) => holder.querySelector(`[value="${value}"]`);
const isOpen = (id) => holder.querySelector(`#${id} > [slot="menu"]`)?.matches(':popover-open') === true;
const opened = () => ['file', 'share', 'export'].filter(isOpen).join(' ');
const focused = () => document.activeElement?.getAttribute('value') ?? document.activeElement?.getAttribute('slot') ?? document.activeElement?.localName;
const center = (node) => {
  const rect = node.getBoundingClientRect();
  return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
};
const press = (...keys) => keys.reduce((before, key) => before.then(() => sendKeys({ press: key })), Promise.resolve());
const settles = (menus, focus) => until(() => opened() === menus && focused() === focus, () => `${ON}: open "${menus}", focus on ${focus} (open "${opened()}", focus on ${focused()})`, 3000);
const move = (node) => sendMouse({ type: 'move', position: center(node) });
/** The open menus stay these at every poll of a time longer than the wait to open or to close. */
const stays = async (menus, what) => {
  let seen = menus;
  expect(await ever(() => (seen = opened()) !== menus, 600), `${ON}: ${what} (open "${seen}", not "${menus}")`).to.equal(false);
};

it('ArrowRight goes in to the first item, ArrowLeft and Escape come back out one menu at a time', async () => {
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowRight');
  expect(opened(), `${ON}: CONTROL: on a plain item it opens nothing`).to.equal('file');
  await press('ArrowDown');
  expect(focused(), `${ON}: the submenu's trigger is an item of the outer menu`).to.equal('share');
  await press('ArrowRight');
  await settles('file share', 'mail');
  await press('ArrowDown', 'ArrowRight');
  await settles('file share export', 'pdf');
  await press('ArrowLeft');
  await settles('file share', 'export');
  await press('Escape');
  await settles('file', 'share');
});

it("the outer menu's arrows and typing pass over a submenu's items, and the submenu's over the outer's", async () => {
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowDown', 'ArrowDown');
  expect(focused(), `${ON}: after Share comes Close`).to.equal('close');
  await press('b');
  expect(focused(), `${ON}: "By mail" is not this menu's`).to.equal('close');
  await press('ArrowUp', 'ArrowRight');
  await settles('file share', 'mail');
  await press('ArrowUp');
  expect(focused(), `${ON}: ArrowUp wraps inside the submenu`).to.equal('link');
});

it('a choice in a submenu is heard once on the outer menu, closes every menu, and focus goes back to the first trigger', async () => {
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowDown', 'Enter');
  await settles('file share', 'mail');
  expect(chosen, `${ON}: opening a submenu is no choice`).to.deep.equal([]);
  await press('ArrowDown', 'ArrowRight');
  await settles('file share export', 'pdf');
  await press('Enter');
  await settles('', 'file');
  expect(chosen).to.deep.equal(['export:pdf']);
});

it('a canceled choice keeps every menu open', async () => {
  holder.querySelector('#file').addEventListener('menuaction', (event) => event.preventDefault());
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowDown', 'ArrowRight');
  await settles('file share', 'mail');
  await press('Enter');
  await stays('file share', 'canceled');
  expect(chosen).to.deep.equal(['share:mail']);
});

it('Tab in a submenu closes every menu and goes on from the first trigger', async () => {
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowDown', 'ArrowRight');
  await settles('file share', 'mail');
  await press('Tab');
  await until(() => opened() === '', () => `${ON}: closed (open "${opened()}")`, 3000);
  /** Playwright's WebKit does not Tab to a button (macOS' own setting); focus is out of the menu there all the same. */
  expect(['after', 'body', 'file'], `${ON}: focus on ${focused()}`).to.include(focused());
});

it('a mouse resting on the item opens the submenu, resting on another closes it, and a press on the item keeps it open', async () => {
  await sendMouse({ type: 'click', position: center(item('file')) });
  await until(() => isOpen('file'), `${ON}: the press opened it`, 3000);
  await move(item('share'));
  await until(() => isOpen('share'), `${ON}: the resting mouse opened it`, 3000);
  await sendMouse({ type: 'click', position: center(item('share')) });
  await stays('file share', 'a press on its item does not close it');
  await move(item('mail'));
  await stays('file share', 'the mouse went in');
  await move(item('close'));
  await until(() => opened() === 'file', () => `${ON}: resting on another item closed it (open "${opened()}")`, 3000);
  expect(chosen).to.deep.equal([]);
});

it('an aria-disabled item opens no submenu, by key, press or mouse', async () => {
  item('share').setAttribute('aria-disabled', 'true');
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowDown', 'ArrowRight', 'Enter');
  await move(item('share'));
  await stays('file', 'a resting mouse opens nothing');
  await sendMouse({ type: 'click', position: center(item('share')) });
  await stays('file', 'a press opens nothing');
});

it('show() on a submenu opens the menus around it first', async () => {
  holder.querySelector('#export').show();
  await settles('file share export', 'pdf');
});

it('a submenu set up before the menu around it is one all the same: in, beside, out, and by a resting mouse', async () => {
  holder.innerHTML =
    '<late-menu id="file"><button slot="trigger" value="file">File</button><div slot="menu"><button value="new">New</button>' +
    '<vera-menu id="share"><button slot="trigger" value="share">Share</button><div slot="menu"><button value="mail">By mail</button></div></vera-menu>' +
    '<button value="close">Close</button></div></late-menu>';
  await until(() => item('share').hasAttribute('popovertarget'), `${ON}: the inner menu is set up`, 3000);
  expect(item('file').hasAttribute('popovertarget'), `${ON}: CONTROL: the menu around it is not yet`).to.equal(false);
  defineAs('late-menu');
  await until(() => item('file').hasAttribute('popovertarget'), `${ON}: now it is`, 3000);
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowDown', 'ArrowRight');
  await settles('file share', 'mail');
  expect(holder.querySelector('#share > [slot="menu"]').getAttribute('data-vera-placement'), `${ON}: beside its item`).to.equal('inline-end');
  await press('ArrowLeft');
  await settles('file', 'share');
  await move(item('close'));
  await move(item('share'));
  await until(() => isOpen('share'), `${ON}: the resting mouse opened it`, 3000);
});

it("in a menubar: ArrowRight goes into a submenu and ArrowLeft comes out of it, and on a plain item inside ArrowRight goes on to the bar's next menu", async () => {
  holder.innerHTML = `<vera-menubar aria-label="Document">${MARKUP}<vera-menu id="edit"><button slot="trigger" value="edit">Edit</button><div slot="menu"><button value="undo">Undo</button></div></vera-menu></vera-menubar>`;
  await until(() => item('edit').getAttribute('role') === 'menuitem' && item('edit').hasAttribute('popovertarget'), `${ON}: the bar and its menus`, 3000);
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowDown', 'ArrowRight');
  await settles('file share', 'mail');
  await press('ArrowLeft');
  await settles('file', 'share');
  await press('ArrowRight');
  await settles('file share', 'mail');
  await press('ArrowRight');
  await until(() => opened() === '' && isOpen('edit') && focused() === 'edit', () => `${ON}: the bar's next menu is open (Edit ${isOpen('edit')}, also "${opened()}", focus on ${focused()})`, 3000);
});

(ANCHORS ? it : it.skip)('it opens beside its item with the first items level, and on the other side at the window\'s edge; the arrows swap right to left', async () => {
  const box = (id) => holder.querySelector(`#${id} > [slot="menu"]`).getBoundingClientRect();
  holder.querySelector('#share').show();
  await settles('file share', 'mail');
  expect(box('share').left, `${ON}: beside the outer menu`).to.be.at.least(item('share').getBoundingClientRect().right);
  expect(Math.abs(item('mail').getBoundingClientRect().top - item('share').getBoundingClientRect().top), `${ON}: level`).to.be.below(1.5);
  await press('Escape', 'Escape');
  await until(() => opened() === '', 'closed', 3000);

  holder.style.cssText = `position:absolute;top:40px;right:0;width:200px`;
  holder.querySelector('#share').show();
  await settles('file share', 'mail');
  expect(box('share').right, `${ON}: no room on the right, so on the left`).to.be.at.most(item('share').getBoundingClientRect().left);
  await press('Escape', 'Escape');
  await until(() => opened() === '', 'closed', 3000);

  holder.style.cssText = 'padding:40px;margin-inline-start:300px;width:200px';
  holder.dir = 'rtl';
  item('file').focus();
  await press('Enter');
  await settles('file', 'new');
  await press('ArrowDown', 'ArrowLeft');
  await settles('file share', 'mail');
  await press('ArrowRight');
  await settles('file', 'share');
});
