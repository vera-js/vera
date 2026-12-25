/**
 * **The plain menu's script in jsdom, both builds**: nothing written before the first opening, the items read at each one, many targets and which was pressed, a target in a target, `show()`,
 * a mark taken off, a shadow root and the development lines. jsdom has no popover, so one is stood in here: it opens, closes, and sends its two events. Focus, the keys, the place and light
 * dismiss are `tests/browser/menu-plain.test.js`'s. What it shares with the tag (`serve.ts`, `context.ts`) has its cases in `menu.test.mjs`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt, show } = await load('vera-components/menu/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
/** The platform's part. `:popover-open` is no selector jsdom knows. */
const popovers = ({ Element, Event, HTMLElement }) => {
  const open = new WeakSet();
  const { matches } = Element.prototype;
  Element.prototype.matches = function (selector) {
    return selector === ':popover-open' ? open.has(this) : matches.call(this, selector);
  };
  const send = (node, type, newState, source) => node.dispatchEvent(Object.assign(new Event(type, { cancelable: type === 'beforetoggle' && newState === 'open' }), { newState, source }));
  HTMLElement.prototype.showPopover = function (options) {
    if (!send(this, 'beforetoggle', 'open', options?.source ?? null)) return;
    open.add(this);
    setTimeout(() => send(this, 'toggle', 'open'), 0);
  };
  HTMLElement.prototype.hidePopover = function () {
    if (!open.has(this)) return;
    send(this, 'beforetoggle', 'closed', null);
    open.delete(this);
    setTimeout(() => send(this, 'toggle', 'closed'), 0);
  };
};
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  globalThis.MutationObserver = window.MutationObserver;
  popovers(window);
  adopt(window.document);
  return window.document;
};
const isOpen = (node) => node.matches(':popover-open');
const heard = (document) => {
  const log = [];
  for (const type of ['beforemenuopen', 'menuaction']) document.addEventListener(type, ({ detail }) => log.push([type, detail.target?.id ?? null, ...(type === 'menuaction' ? [detail.value] : [])]));
  return log;
};
const ask = (node) => {
  const event = new (node.ownerDocument.defaultView.MouseEvent)('contextmenu', { bubbles: true, cancelable: true, composed: true, button: 2, clientX: 5, clientY: 5 });
  node.dispatchEvent(event);
  return event.defaultPrevented;
};
const MENU = '<div id="m" popover data-vera-menu aria-label="M"><button type="button" value="one">One <kbd data-vera-keys="Mod+K">K</kbd></button><hr><a href="#x">Two</a></div>';
const BUTTON = '<button type="button" id="b" popovertarget="m" aria-haspopup="menu">Go</button>';

test('nothing is written before the first opening; then the items have their roles, one put in while it is open too, and a choice says so and closes it', async () => {
  const document = page(BUTTON + MENU);
  const menu = document.getElementById('m'), button = document.getElementById('b');
  const written = document.body.innerHTML;
  await task();
  assert.equal(document.body.innerHTML, written);
  const log = heard(document);
  button.click();
  menu.showPopover({ source: button });
  await task();
  const [one, two] = menu.querySelectorAll('button,a');
  assert.deepEqual([menu.getAttribute('role'), one.getAttribute('role'), one.getAttribute('aria-keyshortcuts'), two.getAttribute('role')], ['menu', 'menuitem', 'Control+K', 'menuitem']);
  menu.insertAdjacentHTML('beforeend', '<button type="button" value="late">Late</button>');
  await task();
  assert.equal(menu.lastChild.getAttribute('role'), 'menuitem');
  menu.lastChild.click();
  assert.deepEqual([log, isOpen(menu)], [[['beforemenuopen', null], ['menuaction', null, 'late']], false]);
});

test('its items are read at each opening: what the page put in for this one, in beforemenuopen, is served, and what it took out is as it was written', async () => {
  const document = page(BUTTON + MENU);
  const menu = document.getElementById('m');
  menu.showPopover();
  await task();
  const old = menu.firstChild;
  menu.hidePopover();
  menu.addEventListener('beforemenuopen', () => { menu.innerHTML = '<button type="button" value="new">New</button>'; });
  menu.showPopover();
  await task();
  assert.deepEqual([menu.firstChild.getAttribute('role'), old.hasAttribute('role')], ['menuitem', false]);
  menu.hidePopover();
  menu.addEventListener('beforemenuopen', (event) => event.preventDefault());
  menu.showPopover();
  assert.equal(isOpen(menu), false, 'canceled');
});

test('one menu for many targets says which was pressed, and pressed on another while open it closes, asks again and opens there', async () => {
  const document = page(`<p id="x" data-vera-context-menu="m">x</p><p id="y" data-vera-context-menu="m">y</p><p id="z">z</p>${BUTTON}${MENU}`);
  const [x, y, z, menu] = ['x', 'y', 'z', 'm'].map((id) => document.getElementById(id));
  const log = heard(document);
  const closes = [];
  menu.addEventListener('beforetoggle', (event) => closes.push(event.newState));
  assert.deepEqual([ask(x), isOpen(menu)], [true, true]);
  await task();
  assert.deepEqual([ask(y), isOpen(menu)], [true, true]);
  await task();
  menu.querySelector('button').click();
  assert.deepEqual(log.splice(0), [['beforemenuopen', 'x'], ['beforemenuopen', 'y'], ['menuaction', 'y', 'one']]);
  assert.deepEqual(closes, ['open', 'closed', 'open', 'closed']);
  assert.equal(ask(z), false, 'CONTROL: no mark');
  document.getElementById('b').click();
  menu.showPopover({ source: document.getElementById('b') });
  assert.deepEqual(log, [['beforemenuopen', null]], 'by its button');
});

test('of a target in a target the nearest has the menu; an empty mark, "false", a field, the menu itself and a page that took it leave the browser\'s', () => {
  const document = page(`<div id="folder" data-vera-context-menu="m"><p id="file" data-vera-context-menu="n"><b>f</b></p><p id="none" data-vera-context-menu>n</p><p id="off" data-vera-context-menu="false">o</p><input id="field" aria-label="F"><i id="took">t</i>${MENU}</div><div id="n" popover data-vera-menu aria-label="N"><button>N</button></div>`);
  const log = heard(document);
  assert.equal(ask(document.querySelector('b')), true);
  assert.deepEqual([log.splice(0), isOpen(document.getElementById('n')), isOpen(document.getElementById('m'))], [[['beforemenuopen', 'file']], true, false]);
  assert.deepEqual(['none', 'off', 'field'].map((id) => ask(document.getElementById(id))), [false, false, false]);
  assert.equal(ask(document.querySelector('#m button')), false);
  document.getElementById('took').addEventListener('contextmenu', (event) => event.preventDefault());
  ask(document.getElementById('took'));
  assert.deepEqual(log, []);
  assert.equal(ask(document.getElementById('folder')), true, 'CONTROL');
});

test('show() opens it for its first button, for the target or the button it is given, and a submenu in the menu around it', async () => {
  const SUB = '<button type="button" id="s" popovertarget="sub" aria-haspopup="menu">More</button><div id="sub" popover data-vera-menu><button type="button" value="deep">Deep</button></div>';
  const document = page(`<p id="x" data-vera-context-menu="m">x</p>${BUTTON}${MENU.replace('<hr>', SUB)}`);
  const [x, menu, sub] = ['x', 'm', 'sub'].map((id) => document.getElementById(id));
  const log = heard(document);
  show(menu);
  await task();
  assert.deepEqual([isOpen(menu), document.activeElement.value], [true, 'one']);
  menu.hidePopover();
  await task();
  show(menu, 'none', x);
  assert.deepEqual(log.splice(0), [['beforemenuopen', null], ['beforemenuopen', 'x']]);
  menu.hidePopover();
  await task();
  show(sub);
  await task();
  assert.deepEqual([isOpen(menu), isOpen(sub), document.activeElement.value], [true, true, 'deep']);
  assert.equal(document.getElementById('s').getAttribute('role'), 'menuitem');
  log.length = 0;
  document.getElementById('s').click();
  assert.deepEqual(log, [], 'no choice');
  document.activeElement.click();
  assert.deepEqual([log, isOpen(menu)], [[['menuaction', null, 'deep']], false], 'every menu closes');
});

test('its mark taken off, it closes and is as the page wrote it; put back, it is a menu again', async () => {
  const document = page(BUTTON + MENU);
  const menu = document.getElementById('m');
  const written = document.body.innerHTML;
  menu.showPopover();
  await task();
  menu.removeAttribute('data-vera-menu');
  await task();
  assert.deepEqual([isOpen(menu), document.body.innerHTML], [false, written.replace(' data-vera-menu=""', '')]);
  menu.showPopover();
  await task();
  assert.equal(menu.hasAttribute('role'), false);
  menu.hidePopover();
  menu.setAttribute('data-vera-menu', '');
  menu.showPopover();
  assert.equal(menu.getAttribute('role'), 'menu');
});

test('a shadow root is served by adopt(root), and an id is looked for in the target\'s own root (CONTROL: with no adopt, not)', () => {
  const document = page(`<p></p><p></p>${MENU}`);
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = `<i data-vera-context-menu="own">x</i><b data-vera-context-menu="m">y</b><div id="own" popover data-vera-menu aria-label="O"><button>O</button></div>`;
  adopt(adopted);
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => ask(root.querySelector('i'))), [false, true]);
  assert.equal(isOpen(adopted.getElementById('own')), true);
  assert.equal(ask(adopted.querySelector('b')), false, 'the document\'s menu');
});

test('development names what is wrong, once; production says nothing', async () => {
  /** What the pages of the rows before are told. */
  await task();
  codes();
  const document = page(`<button popovertarget="m">No popup</button>${MENU.replace(' aria-label="M"', '').replace('href="#x"', '')}<div data-vera-menu></div><p data-vera-context-menu="gone">p</p><p id="x" data-vera-context-menu="m">x</p><p id="y" data-vera-context-menu="m">y</p><p data-vera-context-menu="false">q</p>`);
  await task();
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['menu-no-haspopup', 'menu-no-popover', 'menu-context-nothing']);
  ask(document.getElementById('x'));
  await task();
  ask(document.getElementById('y'));
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['menu-no-label', 'menu-link-no-href'], 'at its first opening');
});
