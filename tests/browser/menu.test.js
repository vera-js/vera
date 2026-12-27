/**
 * **<vera-menu> in real engines**: the platform's popover opening it (with no script at all, too), focus by how it
 * opened, the keys a user presses, typeahead, which items close it, Tab leaving it, its CSS placement under the
 * trigger, and context mode at the pointer. jsdom has no popover, anchor positioning or real focus, so these are the
 * engines' rows.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/menu';
import { until } from './until.js';
import { readCrossedPlaces } from './crossed-places.js';
import { ENGINE, ON } from './engine.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const ITEMS =
  '<button value="rename">Rename</button><button value="copy" disabled>Copy</button><button value="edit">Edit</button><hr>' +
  '<button role="menuitemcheckbox" aria-checked="false" value="wrap">Word wrap</button>' +
  '<button value="keep" data-keep-open>Zoom in</button><button value="delete" aria-disabled="true">Delete</button>';
const MARKUP = `<button slot="trigger">Actions</button><div slot="menu">${ITEMS}</div>`;
const ANCHORS = CSS.supports('position-anchor', '--a');

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const mount = async (inner = MARKUP, attributes = '', tag = 'vera-menu') => {
  const holder = document.createElement('div');
  holder.style.padding = '40px';
  holder.innerHTML = `<button class="before">before</button><${tag} ${attributes}>${inner}</${tag}><button class="after">after</button>`;
  document.body.append(holder);
  made.push(holder);
  await frame();
  return holder.querySelector(tag);
};
const menuOf = (el) => el.querySelector(':scope > [slot="menu"]');
const triggerOf = (el) => el.querySelector(':scope > [slot="trigger"]');
const isOpen = (el) => menuOf(el).matches(':popover-open');
const focused = () => document.activeElement?.getAttribute('value') ?? document.activeElement?.getAttribute('slot') ?? document.activeElement?.className;
const center = (node) => {
  const rect = node.getBoundingClientRect();
  return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
};

it('with no script: served popover and popovertarget open, light-dismiss and Escape-close the menu (CONTROL: closed at first)', async () => {
  const el = await mount(`<button slot="trigger" popovertarget="ns-menu">Actions</button><div slot="menu" id="ns-menu" popover="auto">${ITEMS}</div>`, '', 'x-menu-unscripted');
  expect(customElements.get('x-menu-unscripted'), 'no element is defined').to.equal(undefined);
  expect(isOpen(el), 'CONTROL: closed').to.equal(false);
  await sendMouse({ type: 'click', position: center(triggerOf(el)) });
  await until(() => isOpen(el), `${ON}: the trigger opened it`, 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !isOpen(el), `${ON}: Escape closed it`, 2000);
});

it('the trigger is marked while its menu is open: Escape, a click outside and removal take the mark away, and a menu opened before the script gets it', async () => {
  const marked = (trigger) => trigger.hasAttribute('data-vera-expanded');
  const el = await mount();
  const trigger = triggerOf(el);
  expect(marked(trigger), 'CONTROL: no mark on a closed menu').to.equal(false);
  await sendMouse({ type: 'click', position: center(trigger) });
  await until(() => isOpen(el) && marked(trigger), `${ON}: marked when open`, 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !isOpen(el) && !marked(trigger), `${ON}: no mark after Escape`, 2000);
  await sendMouse({ type: 'click', position: center(trigger) });
  await until(() => isOpen(el) && marked(trigger), `${ON}: marked again`, 2000);
  await sendMouse({ type: 'click', position: [innerWidth - 5, innerHeight - 5] });
  await until(() => !isOpen(el) && !marked(trigger), `${ON}: no mark after a click outside`, 2000);
  await sendMouse({ type: 'click', position: center(trigger) });
  await until(() => isOpen(el) && marked(trigger), `${ON}: marked a third time`, 2000);
  el.remove();
  await until(() => !marked(trigger), `${ON}: no mark on a menu taken out while open`, 2000);

  const served = await mount(`<button slot="trigger" popovertarget="early-menu">Actions</button><div slot="menu" id="early-menu" popover="auto">${ITEMS}</div>`, '', 'x-menu-early');
  menuOf(served).showPopover();
  expect(marked(triggerOf(served)), 'CONTROL: nothing marks it without the element').to.equal(false);
  customElements.define('x-menu-early', class extends customElements.get('vera-menu') {});
  await until(() => isOpen(served) && marked(triggerOf(served)), `${ON}: open before the script, marked by it`, 2000);
});

it('an item whose submenu is open is filled as the focused item in the submenu is, and marked; another item is not', async () => {
  const el = await mount('<button slot="trigger">File</button><div slot="menu"><vera-menu><button slot="trigger">Share</button><div slot="menu"><button value="mail">Mail</button></div></vera-menu><button value="print">Print</button></div>');
  const sub = el.querySelector('vera-menu');
  const share = triggerOf(sub);
  const fill = (node) => getComputedStyle(node).backgroundColor;
  triggerOf(el).focus();
  await sendKeys({ press: 'Enter' });
  await until(() => isOpen(el) && document.activeElement === share, `${ON}: open, on the item with a submenu`, 2000);
  await sendKeys({ press: 'ArrowRight' });
  await until(() => isOpen(sub) && focused() === 'mail', `${ON}: in the submenu`, 2000);
  expect(share.hasAttribute('data-vera-expanded'), `${ON}: the item is marked`).to.equal(true);
  const other = fill(el.querySelector('[value="print"]'));
  await until(() => fill(share) === fill(document.activeElement) && fill(share) !== other, () => `${ON}: filled (${fill(share)}; focused ${fill(document.activeElement)}, another ${other})`, 2000);
  await sendKeys({ press: 'ArrowLeft' });
  await until(() => !isOpen(sub) && !share.hasAttribute('data-vera-expanded'), `${ON}: closed, no mark`, 2000);
});

it('keyboard: Enter on the trigger opens with the first item focused, the arrows skip a disabled item, Escape returns to the trigger', async () => {
  const el = await mount();
  triggerOf(el).focus();
  await sendKeys({ press: 'Enter' });
  await until(() => isOpen(el) && focused() === 'rename', () => `${ON}: open, first item focused (focus: ${focused()})`, 2000);
  await sendKeys({ press: 'ArrowDown' });
  expect(focused(), `${ON}: natively disabled Copy is skipped`).to.equal('edit');
  await sendKeys({ press: 'End' });
  expect(focused(), `${ON}: End reaches the aria-disabled item`).to.equal('delete');
  await sendKeys({ press: 'ArrowDown' });
  expect(focused(), `${ON}: ArrowDown wraps`).to.equal('rename');
  await sendKeys({ press: 'Escape' });
  await until(() => !isOpen(el), 'Escape closed it', 2000);
  expect(focused(), `${ON}: focus is back on the trigger`).to.equal('trigger');
});

it('keyboard: ArrowUp on the trigger opens with the last item focused; ArrowDown with the first', async () => {
  const el = await mount();
  triggerOf(el).focus();
  await sendKeys({ press: 'ArrowUp' });
  await until(() => isOpen(el) && focused() === 'delete', () => `${ON}: last item (focus: ${focused()})`, 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !isOpen(el), 'closed', 2000);
  await sendKeys({ press: 'ArrowDown' });
  await until(() => isOpen(el) && focused() === 'rename', () => `${ON}: first item (focus: ${focused()})`, 2000);
});

/** A key as the page hears it, in this task: what `sendKeys` sends comes tasks later, after the menu's `toggle`. */
const keyNow = (key) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const toggled = (menu) => new Promise((resolve) => menu.addEventListener('toggle', () => setTimeout(resolve, 0), { once: true }));

it('a menu we open has the focus at once: an ArrowDown in the same task is its own, and its toggle takes nothing back', async () => {
  const el = await mount();
  const ways = {
    'show()': () => el.show(),
    'ArrowDown on the trigger': () => (triggerOf(el).focus(), keyNow('ArrowDown')),
  };
  const context = await mount(`<div slot="target" tabindex="0">Row</div><div slot="menu" aria-label="Acts">${ITEMS}</div>`, 'opener="context"');
  const row = context.querySelector('[slot="target"]');
  ways['the context menu key'] = () => (row.focus(), row.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, cancelable: true, button: -1 })));
  for (const [way, open] of Object.entries(ways)) {
    const own = way === 'the context menu key' ? context : el;
    const done = toggled(menuOf(own));
    document.querySelector('.before').focus();
    open();
    expect([isOpen(own), focused()], `${ON}, ${way}: open, on its first item`).to.deep.equal([true, 'rename']);
    keyNow('ArrowDown');
    expect(focused(), `${ON}, ${way}: the second it can reach`).to.equal('edit');
    await done;
    expect(focused(), `${ON}, ${way}: and still, after the toggle`).to.equal('edit');
    const closed = toggled(menuOf(own));
    menuOf(own).hidePopover();
    await closed;
  }
  const kept = toggled(menuOf(el));
  menuOf(el).showPopover();
  expect(focused() === 'rename', `${ON}, CONTROL: an opening that is not ours is not entered yet`).to.equal(false);
  await kept;
  expect(document.activeElement, `${ON}: and is at its toggle`).to.equal(menuOf(el));
});

it('a page that opens the menu from its own keydown: the press that opened it chooses nothing, and the next one does', async () => {
  for (const shadow of [false, true])
    for (const press of ['Enter', 'Space'])
      for (const row of ['<div tabindex="0">Row</div>', '<button type="button">Row</button>']) {
        const what = `${ON}, ${press} on ${row.slice(0, 7)}${shadow ? ' in a shadow root' : ''}`;
        const el = await mount();
        const holder = el.parentNode;
        if (shadow) {
          const host = document.createElement('div');
          host.attachShadow({ mode: 'open' }).append(el);
          holder.append(host);
          await frame();
        }
        const root = el.getRootNode();
        el.insertAdjacentHTML('beforebegin', row);
        const opener = el.previousElementSibling;
        opener.addEventListener('keydown', (event) => event.key === (press === 'Space' ? ' ' : press) && el.show());
        const chosen = [];
        el.addEventListener('menuaction', (event) => chosen.push(event.detail.value));
        opener.focus();
        const done = toggled(menuOf(el));
        await sendKeys({ press });
        await done;
        await frame();
        expect([isOpen(el), root.activeElement?.getAttribute('value'), ...chosen], `${what}: open, on its first item, nothing chosen`).to.deep.equal([true, 'rename']);
        await sendKeys({ press });
        await until(() => chosen.length > 0, `${what}: CONTROL: the next press chooses`, 2000);
        await until(() => !isOpen(el), `${what}: and closes`, 2000);
        expect(chosen, what).to.deep.equal(['rename']);
      }
});

it('a key held down that opened the menu chooses nothing in it, however long, and a new press does', async () => {
  for (const key of ['Enter', 'Space']) {
    const el = await mount();
    const row = el.parentNode.querySelector('.before');
    row.addEventListener('keydown', (event) => !event.repeat && event.key === (key === 'Space' ? ' ' : key) && el.show());
    const chosen = [];
    el.addEventListener('menuaction', (event) => chosen.push(event.detail.value));
    let repeats = 0;
    menuOf(el).addEventListener('keydown', (event) => (repeats += event.repeat ? 1 : 0));
    row.focus();
    const done = toggled(menuOf(el));
    await sendKeys({ down: key });
    await done;
    for (let i = 0; i < 3; i++) await sendKeys({ down: key });
    await sendKeys({ up: key });
    await frame();
    expect(repeats, `${ON}, ${key}: CONTROL: the repeats came to the menu`).to.equal(3);
    expect([isOpen(el), focused(), ...chosen], `${ON}, ${key}: nothing chosen`).to.deep.equal([true, 'rename']);
    await sendKeys({ press: key });
    await until(() => chosen.length === 1, `${ON}, ${key}: the next press chooses`, 2000);
    el.parentNode.remove();
  }
});

it('a field of the page\'s own in a menu keeps its keys: Enter submits its form, and a held Space writes on', async () => {
  const el = await mount(`<button slot="trigger">Go</button><div slot="menu"><form><input aria-label="Filter"></form>${ITEMS}</div>`);
  let submits = 0;
  el.addEventListener('submit', (event) => (event.preventDefault(), submits++));
  el.show('first');
  const field = el.querySelector('input');
  field.focus();
  expect([isOpen(el), document.activeElement === field], `${ON}: CONTROL`).to.deep.equal([true, true]);
  await sendKeys({ press: 'Enter' });
  expect(submits, `${ON}: submitted`).to.equal(1);
  for (let i = 0; i < 3; i++) await sendKeys({ down: 'Space' });
  await sendKeys({ up: 'Space' });
  expect([field.value, isOpen(el)], `${ON}: three blanks`).to.deep.equal(['   ', true]);
});

it('and so with a link as its first item: the press that opened the menu goes nowhere, and the next one follows the link', async () => {
  const el = await mount(`<button slot="trigger">Go</button><div slot="menu"><a href="#menu-link-followed">Away</a>${ITEMS}</div>`);
  const row = document.querySelector('.before');
  row.addEventListener('keydown', (event) => event.key === 'Enter' && el.show());
  let clicks = 0;
  const link = menuOf(el).firstElementChild;
  link.addEventListener('click', () => clicks++);
  row.focus();
  const done = toggled(menuOf(el));
  await sendKeys({ press: 'Enter' });
  await done;
  await frame();
  expect([isOpen(el), document.activeElement === link, clicks, location.hash], `${ON}: open, on the link, not followed`).to.deep.equal([true, true, 0, '']);
  await sendKeys({ press: 'Enter' });
  await until(() => location.hash === '#menu-link-followed', `${ON}: CONTROL: the next press follows it`, 2000);
  history.replaceState(null, '', location.pathname + location.search);
});

it('a real right click on an element that takes the focus itself: after the release and the toggle the menu has it, and ArrowDown goes to its first item', async () => {
  for (const row of ['<div slot="target" tabindex="0" style="block-size:80px;inline-size:200px">Row</div>', '<button type="button" slot="target">Row</button>']) {
    const el = await mount(`${row}<div slot="menu" aria-label="Acts">${ITEMS}</div>`, 'opener="context"');
    const done = toggled(menuOf(el));
    await sendMouse({ type: 'move', position: center(el.querySelector('[slot="target"]')) });
    await sendMouse({ type: 'down', button: 'right' });
    await sendMouse({ type: 'up', button: 'right' });
    await done;
    await frame();
    expect([isOpen(el), document.activeElement === menuOf(el)], `${ON}, ${row.slice(0, 7)}: open and focused (focus: ${focused()})`).to.deep.equal([true, true]);
    await sendKeys({ press: 'ArrowDown' });
    expect(focused(), `${ON}, ${row.slice(0, 7)}: the first item`).to.equal('rename');
    el.parentNode.remove();
  }
});

it('pointer: a click opens with the menu itself focused, and the first ArrowDown reaches the first item, ArrowUp the last', async () => {
  const el = await mount();
  await sendMouse({ type: 'click', position: center(triggerOf(el)) });
  await until(() => isOpen(el) && document.activeElement === menuOf(el), () => `${ON}: open, the menu itself focused, no item (focus: ${focused()})`, 2000);
  await sendKeys({ press: 'ArrowDown' });
  expect(focused(), `${ON}: the first ArrowDown`).to.equal('rename');
  await sendKeys({ press: 'Escape' });
  await until(() => !isOpen(el), 'closed', 2000);
  await sendMouse({ type: 'click', position: center(triggerOf(el)) });
  await until(() => isOpen(el) && document.activeElement === menuOf(el), () => `${ON}: open again, the menu focused (focus: ${focused()})`, 2000);
  await sendKeys({ press: 'ArrowUp' });
  expect(focused(), `${ON}: the first ArrowUp`).to.equal('delete');
});

it('typing jumps to the next item starting with the letters, passing a disabled one', async () => {
  const el = await mount();
  triggerOf(el).focus();
  await sendKeys({ press: 'Enter' });
  await until(() => focused() === 'rename', 'open', 2000);
  await sendKeys({ press: 'z' });
  expect(focused(), `${ON}: z`).to.equal('keep');
  await sendKeys({ press: 'c' });
  expect(focused(), `${ON}: c finds no enabled Copy, so focus stays`).to.equal('keep');
});

it('a hidden item, and one in a hidden group, is not shown, not reached by a key and not found by typing (CONTROL: shown again, it is)', async () => {
  const el = await mount(
    '<button slot="trigger">Actions</button><div slot="menu"><button value="ban" hidden>Ban</button><button value="rename">Rename</button>' +
      '<div hidden><button value="bar">Bar</button></div><button value="edit">Edit</button></div>',
  );
  const item = (value) => el.querySelector(`[value="${value}"]`);
  triggerOf(el).focus();
  await sendKeys({ press: 'ArrowDown' });
  await until(() => focused() === 'rename', 'the first that shows', 2000);
  expect(getComputedStyle(item('ban')).display, ON).to.equal('none');
  await sendKeys({ press: 'ArrowDown' });
  expect(focused(), `${ON}: past the group`).to.equal('edit');
  await sendKeys({ press: 'b' });
  expect(focused(), `${ON}: typed`).to.equal('edit');
  item('ban').hidden = false;
  await sendKeys({ press: 'Home' });
  expect(focused(), `${ON}: CONTROL`).to.equal('ban');
});

it('Enter on an item fires menuaction and closes; Space on a checkbox item toggles it and stays; data-keep-open stays; aria-disabled does nothing', async () => {
  const el = await mount();
  const heard = [];
  el.addEventListener('menuaction', (event) => heard.push([event.detail.value, event.detail.checked, event.detail.reason]));
  triggerOf(el).focus();
  await sendKeys({ press: 'Enter' });
  await until(() => focused() === 'rename', 'open', 2000);
  await sendKeys({ press: 'End' });
  await sendKeys({ press: 'Enter' });
  expect(isOpen(el), `${ON}: aria-disabled: still open`).to.equal(true);
  expect(heard, 'aria-disabled: no menuaction').to.deep.equal([]);
  menuOf(el).querySelector('[value="wrap"]').focus();
  await sendKeys({ press: ' ' });
  expect(isOpen(el), `${ON}: Space on a checkbox item stays open`).to.equal(true);
  expect(menuOf(el).querySelector('[value="wrap"]').getAttribute('aria-checked')).to.equal('true');
  menuOf(el).querySelector('[value="keep"]').focus();
  await sendKeys({ press: 'Enter' });
  expect(isOpen(el), `${ON}: data-keep-open stays open`).to.equal(true);
  menuOf(el).querySelector('[value="edit"]').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => !isOpen(el), `${ON}: Enter on an item closed it`, 2000);
  expect(focused(), `${ON}: focus back on the trigger`).to.equal('trigger');
  expect(heard).to.deep.equal([['wrap', true, 'keyboard'], ['keep', null, 'keyboard'], ['edit', null, 'keyboard']]);
});

it('a pointer click on an item closes, reason "pointer"; a canceled menuaction keeps it open', async () => {
  const el = await mount();
  const heard = [];
  el.addEventListener('menuaction', (event) => {
    heard.push(event.detail.reason);
    if (event.detail.value === 'rename') event.preventDefault();
  });
  await sendMouse({ type: 'click', position: center(triggerOf(el)) });
  await until(() => isOpen(el), 'open', 2000);
  await sendMouse({ type: 'click', position: center(menuOf(el).querySelector('[value="rename"]')) });
  expect(isOpen(el), `${ON}: canceled: still open`).to.equal(true);
  await sendMouse({ type: 'click', position: center(menuOf(el).querySelector('[value="edit"]')) });
  await until(() => !isOpen(el), `${ON}: closed`, 2000);
  expect(heard).to.deep.equal(['pointer', 'pointer']);
});

it('Tab closes the menu and moves on past the trigger', async () => {
  const el = await mount();
  triggerOf(el).focus();
  await sendKeys({ press: 'Enter' });
  await until(() => focused() === 'rename', 'open', 2000);
  await sendKeys({ press: 'Tab' });
  await until(() => !isOpen(el), `${ON}: Tab closed it`, 2000);
  expect(focused(), `${ON}: focus moved on from the trigger`).to.equal('after');
});

it('placement: where anchor positioning exists, the menu opens under the trigger at its inline start', async () => {
  const el = await mount();
  await sendMouse({ type: 'click', position: center(triggerOf(el)) });
  await until(() => isOpen(el), 'open', 2000);
  const [t, m] = [triggerOf(el).getBoundingClientRect(), menuOf(el).getBoundingClientRect()];
  if (!ANCHORS) return expect(m.width > 0, `${ON}: no anchor positioning: shown where the platform puts it`).to.equal(true);
  expect(Math.abs(m.left - t.left) < 2, `${ON}: inline start ${m.left} vs ${t.left}`).to.equal(true);
  expect(m.top >= t.bottom && m.top - t.bottom < 12, `${ON}: under the trigger ${m.top} vs ${t.bottom}`).to.equal(true);
});

it('context mode: a right click on the target opens the menu at the pointer with the menu focused (CONTROL: no native menu, default prevented)', async () => {
  const el = await mount(`<div slot="target" style="block-size:120px;inline-size:240px;background:#eee">Area</div><div slot="menu" aria-label="Area actions">${ITEMS}</div>`, 'opener="context"');
  const target = el.querySelector('[slot="target"]');
  let prevented = null;
  document.addEventListener('contextmenu', (event) => (prevented = event.defaultPrevented), { once: true });
  const rect = target.getBoundingClientRect();
  const [x, y] = [Math.round(rect.left + 60), Math.round(rect.top + 30)];
  await sendMouse({ type: 'click', button: 'right', position: [x, y] });
  await until(() => isOpen(el) && document.activeElement === menuOf(el), () => `${ON}: open, the menu focused (focus: ${focused()})`, 2000);
  expect(prevented, 'CONTROL: the native menu was prevented').to.equal(true);
  if (ANCHORS) {
    const m = menuOf(el).getBoundingClientRect();
    expect(Math.abs(m.left - x) < 2 && m.top >= y && m.top - y < 12, `${ON}: at the pointer ${m.left},${m.top} vs ${x},${y}`).to.equal(true);
  }
});

it('context mode from the keyboard: Shift+F10 and the ContextMenu key open the menu once, at the target, first item focused', async () => {
  for (const press of ['Shift+F10', 'ContextMenu']) {
    const el = await mount(`<div slot="target" tabindex="0" style="block-size:80px;inline-size:200px;background:#eee">Area</div><div slot="menu" aria-label="Area actions">${ITEMS}</div>`, 'opener="context"');
    const target = el.querySelector('[slot="target"]');
    /** `beforetoggle` is heard at each opening; the `toggle`s of two in a row may come as one, in a task of its own. */
    const opens = { beforetoggle: 0, toggle: 0 };
    for (const type of Object.keys(opens)) menuOf(el).addEventListener(type, (event) => (opens[type] += event.newState === 'open' ? 1 : 0));
    target.focus();
    await sendKeys({ press });
    await until(() => isOpen(el) && focused() === 'rename', () => `${ON}: ${press} opened it with the first item focused (focus: ${focused()})`, 2000);
    await until(() => opens.toggle > 0, `${ON}: ${press}: its toggle`, 2000);
    /**
     * A sentinel: another key, and a task from its release. Input comes in order, so the platform's own contextmenu for the first
     * key is before it, and so is the task that the menu sets at that key's release: a second opening would be counted by now.
     */
    let passed = false;
    document.addEventListener('keyup', () => setTimeout(() => (passed = true), 0), { once: true });
    await sendKeys({ press: 'Shift' });
    await until(() => passed, `${ON}: ${press}: the sentinel key`, 2000);
    expect(opens, `${ON}: ${press} opened it once, never twice (the platform's contextmenu and ours)`).to.deep.equal({ beforetoggle: 1, toggle: 1 });
    if (ANCHORS) {
      const [t, m] = [target.getBoundingClientRect(), menuOf(el).getBoundingClientRect()];
      expect(Math.abs(m.left - t.left) < 2 && m.top >= t.bottom && m.top - t.bottom < 12, `${ON}: ${press} placed it at the target's block end ${m.left},${m.top} vs ${t.left},${t.bottom}`).to.equal(true);
    }
    await sendKeys({ press: 'Escape' });
    await until(() => !isOpen(el), 'closed', 2000);
  }
});

it('show(focus) opens it from a script with focus on the first item, the last, the menu, or where it was (CONTROL: closed at first)', async () => {
  for (const [focus, at] of [[undefined, 'rename'], ['first', 'rename'], ['last', 'delete'], ['menu', 'menu'], ['none', 'before']]) {
    const el = await mount();
    el.parentElement.querySelector('.before').focus();
    expect([isOpen(el), focused()], `${ON}: CONTROL`).to.deep.equal([false, 'before']);
    el.show(focus);
    await until(() => isOpen(el) && focused() === at, `${ON}: ${focus}: open, focus on ${at}`, 2000);
    await frame();
    expect(focused(), `${ON}: ${focus}: and it stays`).to.equal(at);
    el.parentElement.remove();
  }
});

it('show(focus) on an open menu moves focus only, and Down on the trigger goes into one opened with "none"', async () => {
  const el = await mount();
  triggerOf(el).focus();
  el.show('none');
  await until(() => isOpen(el), `${ON}: open`, 2000);
  await frame();
  expect(focused(), `${ON}: CONTROL, still on the trigger`).to.equal('trigger');
  await sendKeys({ press: 'ArrowDown' });
  expect(focused(), ON).to.equal('rename');
  let toggles = 0;
  menuOf(el).addEventListener('toggle', () => toggles++);
  el.show('last');
  await frame();
  expect([isOpen(el), focused(), toggles], ON).to.deep.equal([true, 'delete', 0]);
});

it('an aria-disabled trigger takes focus and opens nothing, by a press, a click from a key or the arrows (CONTROL: enabled, it opens)', async () => {
  const el = await mount();
  const trigger = triggerOf(el);
  trigger.setAttribute('aria-disabled', 'true');
  trigger.focus();
  /** Where a press leaves focus is the engine's: WebKit gives a pressed button none. The page's own plain button says which. */
  const plain = el.parentElement.querySelector('.before');
  plain.focus();
  await sendMouse({ type: 'click', position: center(plain) });
  const keeps = document.activeElement === plain;
  trigger.focus();
  await sendMouse({ type: 'click', position: center(trigger) });
  await frame();
  expect([isOpen(el), document.activeElement === trigger], `${ON}: a press`).to.deep.equal([false, keeps]);
  trigger.focus();
  for (const press of ['Enter', 'ArrowDown', 'ArrowUp']) {
    await sendKeys({ press });
    await frame();
    expect([isOpen(el), focused()], `${ON}: ${press}`).to.deep.equal([false, 'trigger']);
  }
  el.show('none');
  await until(() => isOpen(el), `${ON}: a script opens it`, 2000);
  await sendKeys({ press: 'ArrowDown' });
  expect(focused(), `${ON}: and Down goes in`).to.equal('rename');
  await sendKeys({ press: 'Escape' });
  await until(() => !isOpen(el), `${ON}: closed`, 2000);
  trigger.focus();
  trigger.removeAttribute('aria-disabled');
  await sendKeys({ press: 'ArrowDown' });
  await until(() => isOpen(el), `${ON}: CONTROL`, 2000);
});

it('a press on an aria-disabled trigger closes a menu a script opened, and opens none (CONTROL: a script opened it)', async () => {
  const el = await mount();
  const trigger = triggerOf(el);
  trigger.setAttribute('aria-disabled', 'true');
  el.show('none');
  await until(() => isOpen(el), `${ON}: CONTROL`, 2000);
  await sendMouse({ type: 'click', position: center(trigger) });
  await until(() => !isOpen(el), `${ON}: closed`, 2000);
  await sendMouse({ type: 'click', position: center(trigger) });
  await frame();
  expect(isOpen(el), `${ON}: and not opened`).to.equal(false);
});

it('where show() put focus in an open menu says nothing about the next opening: the page\'s own showPopover() focuses the menu (CONTROL: it moved)', async () => {
  const el = await mount();
  el.show('first');
  await until(() => focused() === 'rename', `${ON}: open`, 2000);
  el.show('last');
  expect(focused(), `${ON}: CONTROL`).to.equal('delete');
  menuOf(el).hidePopover();
  await frame();
  menuOf(el).showPopover();
  await until(() => focused() === 'menu', `${ON}: the menu itself`, 2000);
});

it('a menu with look none inside a looked one\'s target has no look (CONTROL: the outer one has)', async () => {
  const el = await mount(`<div slot="target"><vera-menu data-vera-look="none">${MARKUP}</vera-menu></div><div slot="menu" aria-label="Area">${ITEMS}</div>`, 'opener="context"');
  const inner = el.querySelector('vera-menu');
  expect(menuOf(inner).getAttribute('role'), `${ON}: CONTROL, it is served`).to.equal('menu');
  expect(getComputedStyle(menuOf(el)).borderTopLeftRadius, `${ON}: CONTROL`).not.to.equal('0px');
  expect(getComputedStyle(menuOf(inner)).borderTopLeftRadius, ON).to.equal('0px');
  expect(getComputedStyle(menuOf(inner).querySelector('button')).display, ON).not.to.equal('flex');
});

it('two show() calls in one task: the last says where focus goes, the menu opens once and one stand-in at most is showing', async () => {
  const el = await mount();
  el.parentElement.style.transform = 'translate(20px, 10px)';
  let opens = 0;
  menuOf(el).addEventListener('beforetoggle', (event) => (opens += event.newState === 'open' ? 1 : 0));
  el.show('none');
  el.show('first');
  await until(() => isOpen(el) && focused() === 'rename', `${ON}: open, focus on the first`, 2000);
  expect(opens, ON).to.equal(1);
  const other = await mount();
  other.parentElement.querySelector('.before').focus();
  other.show('none');
  other.show('menu');
  await until(() => isOpen(other), `${ON}: the other is open`, 2000);
  await frame();
  expect(document.activeElement === menuOf(other), `${ON}: the last call says (focus: ${focused()})`).to.equal(true);
  /** Each call moves the focus at once, and 'none' moves nothing: it stays where the call before it put it. */
  const third = await mount();
  third.parentElement.querySelector('.before').focus();
  third.show('first');
  third.show('none');
  await frame();
  expect([isOpen(third), focused()], `${ON}: 'none' leaves it there`).to.deep.equal([true, 'rename']);
  expect(el.querySelectorAll('[data-vera-part="point"]').length <= 1, `${ON}: stand-ins`).to.equal(true);
});

it('Tab after show("none") leaves past the trigger and closes the menu, as Tab in a menu does (CONTROL: focus was on the trigger)', async () => {
  const el = await mount();
  triggerOf(el).focus();
  el.show('none');
  await until(() => isOpen(el), `${ON}: open`, 2000);
  expect(focused(), `${ON}: CONTROL`).to.equal('trigger');
  await sendKeys({ press: 'ArrowDown' });
  await sendKeys({ press: 'Tab' });
  await until(() => !isOpen(el), `${ON}: closed`, 2000);
  expect(focused(), ON).to.equal('after');
});

it('the check and the bullet have no words of their own (CONTROL: they are drawn)', async () => {
  const el = await mount('<button slot="trigger">Actions</button><div slot="menu"><button role="menuitemcheckbox" aria-checked="true">A</button><button role="menuitemradio" aria-checked="true">B</button></div>');
  const [check, bullet] = [...menuOf(el).querySelectorAll('button')].map((each) => getComputedStyle(each, '::before'));
  expect([check.content, check.rotate, bullet.content.slice(0, 3)], `${ON}: CONTROL`).to.deep.equal(['""', '45deg', '"\u2022"']);
  if (CSS.supports('content', '"x" / ""')) expect(bullet.content, ON).to.match(/ \/ ""$/);
});

it('show() opens a context menu at its target, and a menu shown with "menu" next opens by a press as before', async () => {
  const el = await mount(`<div slot="target" tabindex="0" style="width:200px;height:60px">Area</div><div slot="menu" aria-label="Area">${ITEMS}</div>`, 'opener="context"');
  el.show();
  await until(() => isOpen(el) && focused() === 'rename', `${ON}: open`, 2000);
  if (ANCHORS) {
    const target = el.querySelector('[slot="target"]').getBoundingClientRect();
    const menu = menuOf(el).getBoundingClientRect();
    expect(Math.abs(menu.left - target.left) < 12 && Math.abs(menu.top - target.bottom) < 12, `${ON}: ${menu.left},${menu.top} at ${target.left},${target.bottom}`).to.equal(true);
  }
});

it('in a part that runs the other way than the page: in the window, beside its trigger', async function () {
  this.timeout(20000);
  await readCrossedPlaces(
    (part) => {
      part.innerHTML = `<vera-menu>${MARKUP}</vera-menu>`;
      const host = part.firstElementChild;
      return { target: triggerOf(host), popup: menuOf(host) };
    },
    async ({ target, popup }) => {
      await until(() => target.hasAttribute('popovertarget'), 'the menu is set up', 2000);
      target.click();
      await until(() => popup.matches(':popover-open'), 'opened', 3000);
    },
  );
});

/** A plate is painted and not computed, so the row reads what keeps the engine from painting one. */
(ENGINE.name === 'WebKit' ? it.skip : it)('in forced colors the item with the focus has no plate behind its text, its shortcut in the color of its text (CONTROL: another item is left to the engine)', async () => {
  const el = await mount('<button slot="trigger">Actions</button><div slot="menu"><button value="a">One <kbd>F2</kbd></button><button value="b">Two <kbd>F3</kbd></button></div>');
  await emulateMedia({ forcedColors: 'active' });
  try {
    expect(matchMedia('(forced-colors: active)').matches, `${ON}: CONTROL, emulated`).to.equal(true);
    el.querySelector('[slot="trigger"]').click();
    const [one, two] = el.querySelectorAll('[slot="menu"] > button');
    await until(() => el.querySelector('[slot="menu"]').matches(':popover-open'), `${ON}: open`, 3000);
    one.focus();
    const probe = one.appendChild(Object.assign(document.createElement('i'), { style: 'color:HighlightText;background:Highlight' }));
    const { color, backgroundColor } = getComputedStyle(probe);
    const read = (node) => [getComputedStyle(node).forcedColorAdjust, getComputedStyle(node).color, getComputedStyle(node.querySelector('kbd')).color];
    expect(read(one), ON).to.deep.equal(['none', color, color]);
    await until(() => getComputedStyle(one).backgroundColor === backgroundColor, () => `${ON}: Highlight, at ${getComputedStyle(one).backgroundColor}`, 2000);
    expect(read(two)[0], `${ON}: CONTROL`).to.equal('auto');
  } finally {
    await emulateMedia({ forcedColors: 'none' });
  }
});
