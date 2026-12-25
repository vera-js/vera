/**
 * **<vera-menu> over the author's trigger and items**, through its real bundle in jsdom: the wiring it sets at connect
 * (roles, ids, `popovertarget`, labels, separators, `aria-keyshortcuts` from a shown shortcut), what choosing an item does
 * (the item's own click first, then a cancelable `menuaction`; a checkbox or radio item's `aria-checked`; an
 * `aria-disabled` item doing nothing), what it warns (once, with a code), two instances' ids, a menu that comes after
 * connect served, nothing written twice, and its listeners and everything it wrote gone with the element. jsdom has no popover, so opening, focus by modality, the keys and placement are an engine's to answer:
 * `tests/browser/menu.test.js`. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

/** The net's named limit: jsdom cannot parse some CSS an engine accepts (anchor positioning, @starting-style). */
const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('error', (...args) => said.push(String(args[0])));
virtualConsole.on('warn', (...args) => said.push(String(args[0])));
virtualConsole.on('jsdomError', (error) => {
  if (!/^Could not parse CSS stylesheet/.test(error.message)) said.push(String(error.stack ?? error));
});
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(menu-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;

const { flush } = await load('core');
await load('vera-components/menu');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const ITEMS =
  '<div slot="menu"><button value="rename">Rename <kbd>F2</kbd></button><a href="#export">Export…</a><hr>' +
  '<button role="menuitemcheckbox" aria-checked="true" value="wrap">Word wrap</button>' +
  '<div role="group" aria-label="Sort"><button role="menuitemradio" aria-checked="true" value="name">Name</button><button role="menuitemradio" aria-checked="false" value="date">Date</button></div>' +
  '<button aria-disabled="true" value="delete">Delete</button><button>Copy <vera-kbd keys="Mod+Shift+C"></vera-kbd></button><button>Find <kbd>⌘F</kbd></button></div>';
const mount = async (inner = `<button slot="trigger">Actions</button>${ITEMS}`, attributes = '') => {
  const holder = doc.createElement('div');
  holder.innerHTML = `<vera-menu ${attributes}>${inner}</vera-menu>`;
  doc.body.append(holder);
  await settle();
  return holder.firstElementChild;
};
const drop = (el) => el.parentElement.remove();
const menuOf = (el) => el.querySelector(':scope > [slot="menu"]');
const item = (el, value) => el.querySelector(`[value="${value}"]`);
const heard = (el) => {
  const log = [];
  el.addEventListener('menuaction', (event) => log.push([event.detail.value, event.detail.checked, event.detail.reason, event.detail.item.getAttribute('value')]));
  return log;
};
/** A development warning said exactly once, naming its code; production says nothing. */
const saidOnce = (code) => {
  const lines = said.splice(0);
  if (isProduction) return assert.deepEqual(lines, [], 'production: nothing said');
  assert.equal(lines.length, 1, lines.join(' | '));
  assert.match(lines[0], code);
  assert.match(lines[0], /^\[vera\] /);
};

test('at connect: the menu, trigger and items are wired in place, and nothing is said', async () => {
  const el = await mount();
  const menu = menuOf(el);
  const trigger = el.querySelector('[slot="trigger"]');
  assert.equal(menu.getAttribute('role'), 'menu');
  assert.equal(menu.getAttribute('popover'), 'auto');
  assert.equal(menu.getAttribute('tabindex'), '-1');
  assert.equal(menu.getAttribute('data-vera-part'), 'menu');
  assert.ok(menu.id !== '' && trigger.id !== '', 'ids minted');
  assert.equal(trigger.getAttribute('popovertarget'), menu.id);
  assert.equal(trigger.getAttribute('aria-controls'), menu.id);
  assert.equal(trigger.getAttribute('aria-haspopup'), 'menu');
  assert.equal(menu.getAttribute('aria-labelledby'), trigger.id);
  assert.deepEqual(
    [...menu.querySelectorAll('[role^="menuitem"]')].map((node) => node.getAttribute('role')),
    ['menuitem', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'menuitemradio', 'menuitem', 'menuitem', 'menuitem'],
    'an author\'s checkable role is kept; every other item, links included, is a menuitem',
  );
  assert.equal(menu.querySelector('hr').getAttribute('role'), 'separator');
  assert.deepEqual(said.splice(0), []);
  drop(el);
});

test('an author\'s own ids, label and popover value are kept (CONTROL: the minted ones differ)', async () => {
  const el = await mount('<button slot="trigger" id="t1">Go</button><div slot="menu" id="m1" popover="manual" aria-label="Go menu"><button>One</button></div>');
  const menu = menuOf(el);
  assert.equal(menu.id, 'm1');
  assert.equal(el.querySelector('[slot="trigger"]').getAttribute('popovertarget'), 'm1');
  assert.equal(menu.getAttribute('popover'), 'manual');
  assert.equal(menu.hasAttribute('aria-labelledby'), false, 'an aria-label stands');
  const other = await mount();
  assert.notEqual(menuOf(other).id, 'm1', 'CONTROL: a minted id');
  drop(el);
  drop(other);
});

test('a shown shortcut is hidden from the item\'s name and said by aria-keyshortcuts where it parses as words; a glyph is not guessed', async () => {
  const el = await mount();
  const [rename, copy, find] = [item(el, 'rename'), [...el.querySelectorAll('button')].find((b) => b.textContent.startsWith('Copy')), [...el.querySelectorAll('button')].find((b) => b.textContent.startsWith('Find'))];
  assert.equal(rename.querySelector('kbd').getAttribute('aria-hidden'), 'true');
  assert.equal(rename.getAttribute('aria-keyshortcuts'), 'F2');
  assert.equal(copy.getAttribute('aria-keyshortcuts'), 'Control+Shift+C', 'Mod is Control off Apple platforms (jsdom reports none)');
  assert.equal(find.hasAttribute('aria-keyshortcuts'), false, 'a glyph is left unset');
  assert.equal(find.querySelector('kbd').getAttribute('aria-hidden'), 'true', 'CONTROL: still hidden from the name');
  drop(el);
});

test('Mod is Meta where the client hints say "macOS", lower case as Chromium writes it (CONTROL: the row above, Control with none)', async () => {
  Object.defineProperty(dom.window.navigator, 'userAgentData', { value: { platform: 'macOS' }, configurable: true });
  try {
    const el = await mount();
    const copy = [...el.querySelectorAll('button')].find((b) => b.textContent.startsWith('Copy'));
    assert.equal(copy.getAttribute('aria-keyshortcuts'), 'Meta+Shift+C');
    drop(el);
  } finally {
    delete dom.window.navigator.userAgentData;
  }
});

test('choosing an item: its own click runs first, then menuaction with its value, reason and no checked', async () => {
  const el = await mount();
  const order = [];
  item(el, 'rename').addEventListener('click', () => order.push('click'));
  el.addEventListener('menuaction', () => order.push('menuaction'));
  const log = heard(el);
  item(el, 'rename').click();
  assert.deepEqual(order, ['click', 'menuaction']);
  assert.deepEqual(log, [['rename', null, 'keyboard', 'rename']], 'click() has detail 0, as a screen reader\'s and a key\'s click do');
  item(el, 'rename').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  assert.equal(log[1][2], 'pointer');
  const link = el.querySelector('a');
  link.addEventListener('click', (event) => event.preventDefault());
  link.click();
  assert.equal(log[2][0], 'Export…', 'no value: the item\'s text');
  drop(el);
});

test('a checkbox item toggles; a radio item checks itself and unchecks its group, not the checkbox', async () => {
  const el = await mount();
  const log = heard(el);
  item(el, 'wrap').click();
  assert.equal(item(el, 'wrap').getAttribute('aria-checked'), 'false');
  item(el, 'date').click();
  assert.equal(item(el, 'date').getAttribute('aria-checked'), 'true');
  assert.equal(item(el, 'name').getAttribute('aria-checked'), 'false');
  assert.equal(item(el, 'wrap').getAttribute('aria-checked'), 'false', 'outside the group: untouched');
  assert.deepEqual(log.map(([value, checked]) => [value, checked]), [['wrap', false], ['date', true]]);
  drop(el);
});

test('an aria-disabled item does nothing: no menuaction, its default prevented (CONTROL: an enabled item fires)', async () => {
  const el = await mount();
  const log = heard(el);
  const event = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
  item(el, 'delete').dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(log, []);
  item(el, 'rename').click();
  assert.equal(log.length, 1, 'CONTROL');
  drop(el);
});

test('a click outside any item, or on the menu itself, fires nothing', async () => {
  const el = await mount();
  const log = heard(el);
  menuOf(el).click();
  el.querySelector('hr').click();
  assert.deepEqual(log, []);
  drop(el);
});

test('context mode: the target is wired with no trigger, and one point node is made at the first open, not before (CONTROL: it opened)', async () => {
  const el = await mount('<div slot="target">Area</div><div slot="menu" aria-label="Area"><button>One</button></div>', 'opener="context"');
  const points = () => el.querySelectorAll('[data-vera-part="point"]');
  assert.equal(points().length, 0, 'nothing before an open');
  let opened = 0;
  menuOf(el).showPopover = () => opened++;
  for (let i = 0; i < 2; i++)
    el.querySelector('[slot="target"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 10, clientY: 20 }));
  assert.equal(opened, 2, 'CONTROL: it opened');
  assert.equal(points().length, 1, 'one node, used again');
  assert.equal(points()[0].getAttribute('aria-hidden'), 'true');
  assert.equal(menuOf(el).getAttribute('role'), 'menu');
  assert.deepEqual(said.splice(0), []);
  drop(el);
});

test('it warns once, with a code: no menu, no trigger, no target, an unnamed context menu, a link without href', async () => {
  for (const [inner, attributes, code] of [
    ['<button slot="trigger">Go</button>', '', /menu-no-list/],
    ['<div slot="menu"><button>One</button></div>', '', /menu-no-trigger/],
    ['<button slot="trigger">Go</button><div slot="menu"><button>One</button></div>', 'opener="context"', /menu-no-target/],
    ['<div slot="target">Area</div><div slot="menu"><button>One</button></div>', 'opener="context"', /menu-no-label/],
    ['<button slot="trigger">Go</button><div slot="menu"><a>Nowhere</a><button>One</button></div>', '', /menu-link-no-href/],
  ]) {
    const el = await mount(inner, attributes);
    saidOnce(code);
    drop(el);
  }
});

test('two instances mint distinct ids', async () => {
  const [a, b] = [await mount(), await mount()];
  assert.notEqual(menuOf(a).id, menuOf(b).id);
  assert.notEqual(a.querySelector('[slot="trigger"]').id, b.querySelector('[slot="trigger"]').id);
  drop(a);
  drop(b);
});

const CONTEXT = '<div slot="target">Area <input type="text"><input type="checkbox"><p contenteditable="true">Text</p></div><div slot="menu" aria-label="Area"><button>One</button></div>';
const ask = (node) => {
  const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 10, clientY: 20 });
  node.dispatchEvent(event);
  return event.defaultPrevented;
};

test('focus a command moved elsewhere stays there; left in the menu, or lost, it goes to the trigger (CONTROL)', async () => {
  const el = await mount();
  const trigger = el.querySelector('[slot="trigger"]');
  const field = el.parentElement.appendChild(doc.createElement('input'));
  item(el, 'rename').focus();
  item(el, 'rename').click();
  assert.equal(doc.activeElement === trigger, true, 'CONTROL: it was in the menu');
  doc.activeElement.blur();
  item(el, 'rename').click();
  assert.equal(doc.activeElement === trigger, true, 'CONTROL: it was nowhere');
  item(el, 'rename').addEventListener('click', () => field.focus());
  item(el, 'rename').focus();
  item(el, 'rename').click();
  assert.equal(doc.activeElement === field, true);
  drop(el);
});

test('context mode leaves a text field its native menu, and a contextmenu the page took (CONTROL: elsewhere, and on a checkbox, ours opens)', async () => {
  const el = await mount(CONTEXT, 'opener="context"');
  let opened = 0;
  menuOf(el).showPopover = () => opened++;
  const target = el.querySelector('[slot="target"]');
  assert.deepEqual([ask(target), ask(target.querySelector('[type="checkbox"]')), opened], [true, true, 2], 'CONTROL');
  assert.deepEqual([ask(target.querySelector('[type="text"]')), ask(target.querySelector('p')), opened], [false, false, 2], 'fields');
  const p = target.querySelector('[type="checkbox"]');
  p.addEventListener('contextmenu', (event) => event.preventDefault());
  ask(p);
  assert.equal(opened, 2, 'taken');
  drop(el);
});

test('a context menu held by the press does not open after the element is gone (CONTROL: before, it opens at the release)', async () => {
  for (const gone of [false, true]) {
    const el = await mount(CONTEXT, 'opener="context"');
    let opened = 0;
    menuOf(el).showPopover = () => opened++;
    const target = el.querySelector('[slot="target"]');
    target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
    ask(target);
    assert.equal(opened, 0, 'CONTROL: held');
    if (gone) {
      drop(el);
      await settle();
    }
    doc.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 2 }));
    await settle();
    assert.equal(opened, gone ? 0 : 1);
    if (!gone) drop(el);
  }
});

test('a press with any button holds the menu to its end, a release or a cancel (CONTROL: with no press, it opens at once)', async () => {
  for (const [button, end, expected] of [[null, null, 1], [0, 'pointerup', 1], [0, 'pointercancel', 1], [2, 'pointercancel', 1]]) {
    const el = await mount(CONTEXT, 'opener="context"');
    let opened = 0;
    menuOf(el).showPopover = () => opened++;
    const target = el.querySelector('[slot="target"]');
    if (button !== null) target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button }));
    ask(target);
    assert.equal(opened, button === null ? 1 : 0, button === null ? 'CONTROL: no press' : `held by button ${button}`);
    if (end !== null) {
      doc.dispatchEvent(new MouseEvent(end, { bubbles: true, button }));
      await settle();
    }
    assert.equal(opened, expected, `${button} ended by ${end}`);
    drop(el);
  }
});

test('the document hears a press\'s end only from the press to its end, and nothing at rest (CONTROL: during a press it does)', async () => {
  const heldOn = new Set();
  const { addEventListener: add, removeEventListener: remove } = doc;
  doc.addEventListener = function (type, listener, options) {
    if (type === 'pointerup' || type === 'pointercancel') heldOn.add(`${type} ${String(listener)}`);
    return add.call(this, type, listener, options);
  };
  doc.removeEventListener = function (type, listener, options) {
    if (type === 'pointerup' || type === 'pointercancel') heldOn.delete(`${type} ${String(listener)}`);
    return remove.call(this, type, listener, options);
  };
  try {
    const el = await mount(CONTEXT, 'opener="context"');
    menuOf(el).showPopover = () => {};
    assert.equal(heldOn.size, 0, 'at rest');
    const target = el.querySelector('[slot="target"]');
    target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    assert.equal(heldOn.size, 2, 'CONTROL: pressed');
    doc.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    assert.equal(heldOn.size, 0, 'released');
    target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
    drop(el);
    await settle();
    assert.equal(heldOn.size, 0, 'gone mid-press');
  } finally {
    doc.addEventListener = add;
    doc.removeEventListener = remove;
  }
});

test('opened by a key, it is placed at the focused element\'s block end, at the line\'s start: its right edge right to left (CONTROL: left to right, its left)', async () => {
  for (const [direction, left] of [['ltr', '10px'], ['rtl', '90px']]) {
    const el = await mount('<div slot="target"><button>Here</button></div><div slot="menu" aria-label="Area"><button>One</button></div>', 'opener="context"');
    /** Read as it opens: jsdom has no popovers, so nothing stays open, and the point is taken out again. */
    let at = null;
    menuOf(el).showPopover = () => {
      const { left, top } = el.querySelector('[data-vera-part="point"]').style;
      at = [left, top];
    };
    const keyed = el.querySelector('[slot="target"] button');
    keyed.style.direction = direction;
    keyed.getBoundingClientRect = () => ({ left: 10, right: 90, top: 20, bottom: 30, width: 80, height: 10, x: 10, y: 20 });
    keyed.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true }));
    keyed.dispatchEvent(new KeyboardEvent('keyup', { key: 'ContextMenu', bubbles: true, cancelable: true }));
    await settle();
    assert.deepEqual(at, [left, '30px'], direction === 'ltr' ? 'CONTROL' : 'rtl');
    drop(el);
  }
});

test('a touch held opens it at the finger, though its contextmenu says button -1 as a key\'s does; -1 with no press before it, a key\'s or an assistive technology\'s, is placed at the element (CONTROL: the ContextMenu key)', async () => {
  for (const by of ['key', 'touch', 'none', 'after one the page took']) {
    const el = await mount('<div slot="target"><button>Here</button></div><div slot="menu" aria-label="Area"><button>One</button></div>', 'opener="context"');
    /** Read as it opens: jsdom has no popovers, so nothing stays open, and the point is taken out again. */
    let at = null;
    menuOf(el).showPopover = () => {
      const { left, top } = el.querySelector('[data-vera-part="point"]').style;
      at = [left, top];
    };
    const keyed = el.querySelector('[slot="target"] button');
    keyed.getBoundingClientRect = () => ({ left: 10, right: 90, top: 20, bottom: 30, width: 80, height: 10, x: 10, y: 20 });
    if (by === 'key') keyed.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true }));
    if (by === 'touch') keyed.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    if (by === 'after one the page took') {
      /** A touch held whose contextmenu the page took: it leaves no mark on the next one, which has no press before it. */
      keyed.addEventListener('contextmenu', (event) => event.preventDefault(), { once: true });
      keyed.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
      keyed.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: -1, clientX: 55, clientY: 66 }));
      doc.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    }
    keyed.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: -1, clientX: 55, clientY: 66 }));
    if (by === 'key') keyed.dispatchEvent(new KeyboardEvent('keyup', { key: 'ContextMenu', bubbles: true, cancelable: true }));
    if (by === 'touch') doc.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
    await settle();
    const where = { key: 'CONTROL: the key', touch: 'the finger', none: 'no press: the element', 'after one the page took': 'no mark left by a contextmenu not ours' }[by];
    assert.deepEqual(at, by === 'touch' ? ['55px', '66px'] : ['10px', '30px'], where);
    drop(el);
  }
});

test('a Space whose click never came says nothing about the next press: a pointer on a checkbox item closes (CONTROL: Space keeps it open)', async () => {
  const el = await mount();
  const trigger = el.querySelector('[slot="trigger"]');
  const wrap = item(el, 'wrap');
  const space = () => wrap.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
  wrap.focus();
  space();
  wrap.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
  assert.equal(doc.activeElement === wrap, true, 'CONTROL: kept open');
  space();
  wrap.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  assert.equal(doc.activeElement === trigger, true, 'closed, so focus is on the trigger');
  drop(el);
});

test('a Space whose click never came says nothing once the menu has closed: a screen reader\'s click on a checkbox item closes (CONTROL: before, Space keeps it open)', async () => {
  const el = await mount();
  const trigger = el.querySelector('[slot="trigger"]');
  const wrap = item(el, 'wrap');
  const space = () => wrap.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
  const click = () => wrap.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
  wrap.focus();
  space();
  click();
  assert.equal(doc.activeElement === wrap, true, 'CONTROL');
  space();
  menuOf(el).dispatchEvent(Object.assign(new dom.window.Event('toggle'), { oldState: 'open', newState: 'closed' }));
  click();
  assert.equal(doc.activeElement === trigger, true, 'closed, so focus is on the trigger');
  drop(el);
});

test('an item added later has its role and its shortcut said once the menu opens (CONTROL: before, neither)', async () => {
  const el = await mount();
  const added = menuOf(el).appendChild(doc.createElement('button'));
  added.innerHTML = 'Print <kbd>Ctrl+P</kbd>';
  const read = () => [added.getAttribute('role'), added.getAttribute('aria-keyshortcuts'), added.querySelector('kbd').getAttribute('aria-hidden')];
  assert.deepEqual(read(), [null, null, null], 'CONTROL');
  menuOf(el).dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
  assert.deepEqual(read(), ['menuitem', 'Control+P', 'true']);
  drop(el);
});

test('its listeners go with the element: a click after removal fires no menuaction (CONTROL: before removal it does)', async () => {
  const el = await mount();
  const log = heard(el);
  item(el, 'rename').click();
  assert.equal(log.length, 1, 'CONTROL');
  const holder = el.parentElement;
  el.remove();
  await settle();
  item(el, 'rename').click();
  assert.equal(log.length, 1);
  holder.remove();
});

test('show() on an element with no menu, or removed, does nothing (CONTROL: with one it opens the popover)', async () => {
  const calls = [];
  const { prototype } = dom.window.HTMLElement;
  prototype.showPopover = function () {
    calls.push(this.getAttribute('slot'));
  };
  const empty = await mount('');
  empty.show();
  assert.deepEqual(calls, []);
  drop(empty);
  const el = await mount();
  el.show('none');
  assert.deepEqual(calls, ['menu'], 'CONTROL');
  drop(el);
  await settle();
  el.show();
  assert.deepEqual(calls, ['menu']);
  delete prototype.showPopover;
  said.length = 0;
});

test('a release gives back all it wrote: trigger, menu, items, separator and shortcut as the author had them (CONTROL: wired while connected)', async () => {
  const el = await mount('<button slot="trigger" style="color: red">Go</button><div slot="menu" aria-label="Acts" hidden><button>Save <kbd>Ctrl+S</kbd></button><hr></div>');
  const trigger = el.querySelector('[slot="trigger"]');
  const menu = menuOf(el);
  const [one, rule, key] = ['button', 'hr', 'kbd'].map((name) => menu.querySelector(name));
  const read = () => [
    ['id', 'aria-haspopup', 'aria-controls', 'popovertarget'].map((name) => trigger.getAttribute(name) !== null),
    ['id', 'role', 'data-vera-part', 'data-vera-menu', 'tabindex', 'popover', 'hidden'].map((name) => menu.getAttribute(name) !== null),
    [one.getAttribute('role'), one.getAttribute('aria-keyshortcuts'), rule.getAttribute('role'), key.getAttribute('aria-hidden')],
    [trigger.style.getPropertyValue('anchor-name') !== '', trigger.style.color, menu.style.getPropertyValue('--_vera-menu-anchor') !== ''],
  ];
  assert.deepEqual(read(), [[true, true, true, true], [true, true, true, true, true, true, false], ['menuitem', 'Control+S', 'separator', 'true'], [true, 'red', true]], 'CONTROL: wired');
  const holder = el.parentElement;
  el.remove();
  await settle();
  assert.deepEqual(read(), [[false, false, false, false], [false, false, false, false, false, false, true], [null, null, null, null], [false, 'red', false]]);
  holder.remove();
});

test('a menu that comes after connect is served, and its trigger wired (CONTROL: before it came, the trigger is the author\'s)', async () => {
  const el = await mount('<button slot="trigger">Go</button>');
  saidOnce(/menu-no-list/);
  const trigger = el.querySelector('[slot="trigger"]');
  assert.equal(trigger.getAttribute('aria-haspopup'), null, 'CONTROL');
  const menu = el.appendChild(doc.createElement('div'));
  menu.setAttribute('slot', 'menu');
  menu.innerHTML = '<button>One</button>';
  await settle();
  assert.deepEqual([trigger.getAttribute('aria-haspopup'), trigger.getAttribute('aria-controls') === menu.id, menu.getAttribute('role'), menu.querySelector('button').getAttribute('role')], ['menu', true, 'menu', 'menuitem']);
  assert.deepEqual(said.splice(0), []);
  drop(el);
});

test('an opening writes nothing already there: roles, separators and shortcuts are written once (CONTROL: an item added since is written)', async () => {
  const el = await mount('<button slot="trigger">Go</button><div slot="menu"><button>Save <kbd>Ctrl+S</kbd></button><hr><button>Two</button></div>');
  const menu = menuOf(el);
  const written = [];
  const watch = new MutationObserver((list) => written.push(...list.map((record) => `${record.target.localName} ${record.attributeName}`)));
  watch.observe(menu, { attributes: true, subtree: true, attributeFilter: ['role', 'aria-keyshortcuts', 'aria-hidden'] });
  const opening = () => menu.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }));
  menu.appendChild(doc.createElement('button')).textContent = 'Three';
  opening();
  await settle();
  assert.deepEqual(written.splice(0), ['button role'], 'CONTROL: the new item');
  opening();
  opening();
  await settle();
  watch.disconnect();
  assert.deepEqual(written, []);
  drop(el);
});

test("a menu among the items is a submenu: its trigger is an item, and its items, separators and radio group are its own", async () => {
  const el = await mount(
    '<button slot="trigger">File</button><div slot="menu"><button role="menuitemradio" aria-checked="true" value="small">Small</button>' +
      '<vera-menu><button slot="trigger" value="share">Share</button><div slot="menu"><button value="mail">By mail</button><button role="menuitemradio" aria-checked="true" value="inner">Inner</button></div></vera-menu>' +
      '<button role="menuitemradio" aria-checked="false" value="large">Large</button></div>',
  );
  const log = heard(el);
  const sub = el.querySelector('vera-menu');
  assert.equal(item(el, 'share').getAttribute('role'), 'menuitem', 'the trigger is an item of the outer menu');
  assert.equal(item(el, 'share').getAttribute('aria-haspopup'), 'menu', 'and opens a menu');
  assert.equal(item(el, 'mail').getAttribute('role'), 'menuitem');
  for (const each of [menuOf(sub), menuOf(el)]) each.dispatchEvent(Object.assign(new Event('beforetoggle'), { oldState: 'closed', newState: 'open' }));
  assert.equal(menuOf(sub).getAttribute('data-vera-placement'), 'inline-end', 'the submenu opens beside its item');
  assert.equal(menuOf(el).hasAttribute('data-vera-placement'), false, 'CONTROL: the outer menu under its trigger');
  assert.deepEqual([item(el, 'small'), item(el, 'share'), item(el, 'large')].map((each) => each.getAttribute('tabindex')), ['0', '-1', '-1'], 'one tab stop in the outer menu');
  assert.deepEqual([item(el, 'mail'), item(el, 'inner')].map((each) => each.getAttribute('tabindex')), ['0', '-1'], 'and one of its own in the submenu');
  item(el, 'large').click();
  assert.deepEqual([item(el, 'small'), item(el, 'inner')].map((each) => each.getAttribute('aria-checked')), ['false', 'true'], "a radio item leaves a submenu's alone");
  item(el, 'share').click();
  assert.equal(log.length, 1, 'opening a submenu is no choice');
  item(el, 'mail').click();
  assert.deepEqual(log.map(([value]) => value), ['large', 'mail'], "a submenu's choice is heard once on the outer menu");
  const trigger = item(el, 'share');
  const list = menuOf(sub);
  sub.remove();
  await settle();
  assert.deepEqual([list.hasAttribute('data-vera-placement'), trigger.hasAttribute('aria-haspopup')], [false, false], 'given back when the submenu goes');
  drop(el);
});

test('a menu whose items are all disabled opens with the tab stops it had, in both builds: development only says so', async () => {
  const el = await mount('<button slot="trigger">Actions</button><div slot="menu"><button disabled value="a">A</button><button disabled value="b">B</button></div>');
  const stops = () => ['a', 'b'].map((value) => item(el, value).getAttribute('tabindex'));
  const before = stops();
  assert.equal(before.every((stop) => stop !== null), true, 'CONTROL: the menu wrote them');
  menuOf(el).dispatchEvent(Object.assign(new Event('toggle'), { oldState: 'closed', newState: 'open' }));
  assert.deepEqual(stops(), before);
  said.splice(0);
  drop(el);
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /popovertarget="actions"/);
});
