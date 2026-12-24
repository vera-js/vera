/**
 * **<vera-command-palette> over the author's own dialog, input, links and buttons, in jsdom, through the built bundle, both
 * builds**: what it writes at the first opening and takes off again, what a text finds and which command is active, the keys,
 * the order of a run, the shortcut, groups, what is said, and the development warnings. jsdom has no modal dialogs, layout or
 * navigation, so a stand-in here keeps which dialog is modal; real focus, the top layer, scrolling, new pages and the
 * search field's own Escape are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { parseShortcut } from '../packages/components/command-palette/src/command-palette/shortcut.ts';

const said = [];
const virtualConsole = new VirtualConsole();
/** The net's named limit: jsdom cannot parse some CSS an engine accepts (@starting-style). */
virtualConsole.on('jsdomError', (error) => {
  if (!/^Could not parse CSS stylesheet/.test(error.message)) said.push(String(error.stack ?? error));
});
const dom = new JSDOM('<!doctype html><html lang="en-US"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
console.warn = console.error = (...args) => said.push(String(args[0]));

const modal = new Set();
const popped = new Set();
const { matches } = win.Element.prototype;
win.Element.prototype.matches = function (selector) {
  return selector === ':modal' ? modal.has(this) : selector === ':popover-open' ? popped.has(this) : matches.call(this, selector);
};
win.Element.prototype.scrollIntoView = function () {};
win.HTMLDialogElement.prototype.showModal = function () {
  this._back = document.activeElement;
  this.setAttribute('open', '');
  modal.add(this);
};
win.HTMLDialogElement.prototype.close = function () {
  if (!this.hasAttribute('open')) return;
  this.removeAttribute('open');
  modal.delete(this);
  this._back?.focus();
};
/** jsdom has no popovers: `beforetoggle`, then open or closed, and focus goes back. */
const toggle = (node, newState) => {
  const before = Object.assign(new win.Event('beforetoggle', { cancelable: newState === 'open' }), { newState });
  if (!node.dispatchEvent(before)) return;
  if (newState === 'open') {
    node._back = document.activeElement;
    popped.add(node);
  } else {
    popped.delete(node);
    node._back?.focus();
  }
};
win.HTMLElement.prototype.showPopover = function () {
  if (popped.has(this)) throw new Error('already open');
  toggle(this, 'open');
};
win.HTMLElement.prototype.hidePopover = function () {
  if (popped.has(this)) toggle(this, 'closed');
};
/** And its buttons, as the platform reads them. */
win.document.addEventListener('click', (event) => {
  const button = event.target.closest?.('[popovertarget], [commandfor]');
  const node = button && document.getElementById(button.getAttribute('commandfor') ?? button.getAttribute('popovertarget'));
  if (!node?.hasAttribute('popover')) return;
  const asked = button.getAttribute('command')?.replace('-popover', '') ?? button.getAttribute('popovertargetaction') ?? 'toggle';
  if (popped.has(node) ? asked !== 'show' : asked !== 'hide') toggle(node, popped.has(node) ? 'closed' : 'open');
});
globalThis.CSS = { escape: (text) => text.replace(/[^\w-]/g, '\\$&') };
const opened = [];
win.open = (...args) => {
  opened.push(args);
  return null;
};

const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/command-palette');

const wait = (ms) => new Promise((resolve) => win.setTimeout(resolve, ms));
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await wait(0);
  }
  flush();
};
/** The frame a popover is painted in, and the one after. */
const frames = async () => {
  for (let i = 0; i < 2; i++) await new Promise((resolve) => win.requestAnimationFrame(resolve));
  await settle();
};
const $ = (selector) => document.querySelector(selector);
const input = () => $('vera-command-palette input');
const dialog = () => $('vera-command-palette > dialog');
/** The command the input points at, by its id, and only if it is the one marked selected. */
const active = () => {
  const node = document.getElementById(input().getAttribute('aria-activedescendant') ?? '');
  const selected = [...document.querySelectorAll('[aria-selected="true"]')];
  return selected.length === (node === null ? 0 : 1) && (node === null || selected[0] === node) ? (node?.textContent ?? null) : 'two ideas of what is active';
};
/** The commands shown. */
const shown = () => [...document.querySelectorAll('vera-command-palette [role="option"]')].filter((node) => node.closest('[hidden]') === null).map((node) => node.textContent);
const fresh = async (markup) => {
  document.body.innerHTML = '';
  await settle();
  modal.clear();
  popped.clear();
  opened.length = said.length = 0;
  document.body.innerHTML = markup;
  await settle();
  return $('vera-command-palette');
};
const press = async (key, more = {}, at = input()) => {
  const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...more });
  at.dispatchEvent(event);
  await settle();
  return event;
};
const type = async (value) => {
  input().value = value;
  input().dispatchEvent(new win.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText' }));
  await settle();
};
const click = async (node, more = {}) => {
  const event = new win.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1, ...more });
  node.dispatchEvent(event);
  await settle();
  return event;
};
/** The node is what `markup` says, whatever the order of its attributes: an attribute put back comes last. */
const same = (node, markup) => {
  const template = document.createElement('template');
  template.innerHTML = markup;
  return node.isEqualNode(template.content.firstElementChild);
};
const codes = () => said.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);
const spoken = () => $('[data-vera-announce]')?.textContent ?? '';
const apple = /Mac|iPhone|iPad/.test(win.navigator.platform);
const MOD = apple ? { metaKey: true } : { ctrlKey: true };

const ITEMS = '<li><button type="button">Reset</button></li><li><a href="#settings" data-keywords="preferences">Settings</a></li><li><button type="button" value="new">New file <kbd>Ctrl+N</kbd></button></li>';
const PALETTE = (attributes = '', items = ITEMS, after = '') =>
  `<vera-command-palette${attributes}><dialog aria-label="Commands"><input type="search" placeholder="Type a command"><ul>${items}</ul>${after}</dialog></vera-command-palette>`;

test('nothing is written before the first opening but the mark on the host; then roles and ids, and all of it comes off again', async () => {
  const markup = PALETTE('', ITEMS, '<p data-vera-part="empty" hidden="">None</p>');
  const host = await fresh(markup);
  assert.equal(host.innerHTML, markup.replace(/^<vera-command-palette>|<\/vera-command-palette>$/g, ''));
  host.show();
  await settle();
  assert.equal($('ul').getAttribute('role'), 'listbox');
  assert.equal($('ul').getAttribute('aria-label'), 'Commands');
  assert.deepEqual([...document.querySelectorAll('li')].map((row) => row.getAttribute('role')), ['none', 'none', 'none']);
  assert.deepEqual([$('a').getAttribute('role'), $('a').getAttribute('tabindex')], ['option', '-1']);
  assert.deepEqual([input().getAttribute('role'), input().getAttribute('aria-expanded'), input().getAttribute('aria-controls') === $('ul').id], ['combobox', 'true', true]);
  await type('zzz');
  assert.equal(shown().length, 0, 'CONTROL: there is a hidden to take off');
  assert.deepEqual(said, []);
  host.remove();
  await settle();
  assert.equal(same(host, markup), true, host.outerHTML);
  assert.equal(same(host, markup.replace('Reset', 'Other')), false, 'CONTROL: the comparison tells');
});

test('what the page wrote over ours since is the page\'s (CONTROL: ours comes off)', async () => {
  const host = await fresh(PALETTE());
  host.show();
  await settle();
  const link = $('a');
  link.setAttribute('tabindex', '0');
  host.remove();
  await settle();
  assert.deepEqual([link.getAttribute('tabindex'), link.hasAttribute('role')], ['0', false]);
});

test('show() opens a modal with focus in the input and the first command active, and does nothing while it is open', async () => {
  const host = await fresh(PALETTE());
  assert.equal(dialog().open, false, 'CONTROL');
  host.show();
  assert.deepEqual([dialog().open, modal.has(dialog()), document.activeElement === input(), active()], [true, true, true, 'Reset'], 'at once');
  await press('ArrowDown');
  host.show();
  assert.equal(active(), 'Settings');
});

test('opened by anything else, it is served too; the text is cleared at each opening, with an input event', async () => {
  await fresh(PALETTE());
  dialog().showModal();
  await settle();
  assert.equal(active(), 'Reset');
  await type('sett');
  assert.deepEqual(shown(), ['Settings'], 'CONTROL');
  dialog().close();
  await settle();
  let inputs = 0;
  input().addEventListener('input', () => inputs++);
  dialog().showModal();
  await settle();
  assert.deepEqual([input().value, inputs, shown().length, active()], ['', 1, 3, 'Reset']);
  dialog().close();
  $('vera-command-palette').show();
  await settle();
  assert.equal(inputs, 1, 'CONTROL: nothing to clear, and no event');
});

test('closed and opened again by show() in one task, the text is cleared', async () => {
  const host = await fresh(PALETTE());
  host.show();
  await type('sett');
  dialog().close();
  host.show();
  assert.deepEqual([input().value, shown().length], ['', 3]);
});

test('what a text finds: the name and the keywords, marks and case aside, in the author\'s order; a word that begins with it is active', async () => {
  const host = await fresh(PALETTE('', `${ITEMS}<li><button type="button" aria-label="Émigré">x</button></li>`));
  host.show();
  for (const [text, found, first] of [
    ['set', ['Reset', 'Settings'], 'Settings'],
    ['ese', ['Reset'], 'Reset'],
    ['PREF', ['Settings'], 'Settings'],
    ['emig', ['x'], 'x'],
    [' new ', ['New file Ctrl+N'], 'New file Ctrl+N'],
    ['file new', ['New file Ctrl+N'], 'New file Ctrl+N'],
    ['ctrl', [], null],
  ]) {
    await type(text);
    assert.deepEqual([shown(), active()], [found, first], text);
  }
  assert.equal(input().getAttribute('aria-expanded'), 'false');
  await type('');
  assert.deepEqual([shown().length, active(), input().getAttribute('aria-expanded')], [4, 'Reset', 'true']);
});

test('the arrows wrap; a disabled button is passed over; an aria-disabled one is reached and does nothing, by Enter or a press', async () => {
  const host = await fresh(PALETTE('', '<li><button type="button" aria-disabled="true">A</button></li><li><button type="button" disabled>B</button></li><li><button type="button">C</button></li>'));
  const ran = [];
  host.addEventListener('beforecommand', (event) => ran.push(`before ${event.detail.value}`));
  for (const button of document.querySelectorAll('button')) button.addEventListener('click', () => ran.push(button.textContent));
  host.show();
  assert.equal(active(), 'C', 'the first that does something');
  assert.equal((await press('ArrowDown')).defaultPrevented, true);
  assert.equal(active(), 'A', 'wrapped');
  await press('Enter');
  await click($('button'));
  assert.deepEqual([ran, dialog().open], [[], true]);
  await press('ArrowUp');
  assert.equal(active(), 'C', 'wrapped back');
  await press('ArrowUp');
  assert.equal(active(), 'A', 'B is passed over');
  await press('ArrowDown');
  await press('Enter');
  assert.deepEqual(ran, ['before C', 'C'], 'CONTROL');
});

test('Left, Right, Home and End stay the caret\'s, and the active command stays', async () => {
  const host = await fresh(PALETTE());
  host.show();
  for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) assert.deepEqual([(await press(key)).defaultPrevented, active()], [false, 'Reset'], key);
  assert.equal((await press('ArrowDown')).defaultPrevented, true, 'CONTROL');
});

test('Enter: beforecommand, then the dialog closes, then the click; so a field the command focuses keeps focus', async () => {
  const host = await fresh(`<input id="field"><button id="opener">open</button>${PALETTE()}`);
  $('#opener').focus();
  const log = [];
  host.addEventListener('beforecommand', (event) => log.push(`before, open ${dialog().open}`, event.detail));
  const command = $('vera-command-palette button[value]');
  command.addEventListener('click', () => {
    log.push(`click, open ${dialog().open}, opener ${document.activeElement === $('#opener')}`);
    $('#field').focus();
  });
  host.show();
  await type('new');
  assert.equal((await press('Enter')).defaultPrevented, true);
  const detail = log.splice(1, 1)[0];
  assert.deepEqual(log, ['before, open true', 'click, open false, opener true']);
  assert.deepEqual([Object.keys(detail).sort(), detail.value, detail.item === command], [['item', 'value'], 'new', true]);
  assert.equal(document.activeElement === $('#field'), true);
});

test('a press on a command takes the same road, from inside it too; one elsewhere in the dialog is nothing', async () => {
  const host = await fresh(PALETTE());
  const log = [];
  host.addEventListener('beforecommand', (event) => log.push(event.detail.value));
  $('button[value]').addEventListener('click', () => log.push(dialog().open));
  host.show();
  await click($('li'));
  assert.deepEqual([log, dialog().open], [[], true]);
  const down = new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true });
  $('kbd').dispatchEvent(down);
  assert.equal(down.defaultPrevented, true, 'focus stays in the input');
  const outside = new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true });
  input().dispatchEvent(outside);
  assert.equal(outside.defaultPrevented, false, 'CONTROL: the caret is placed by a press');
  await click($('kbd'));
  assert.deepEqual(log, ['new', false]);
});

test('canceled, nothing runs and the dialog stays, by Enter and by a press; a link is not followed', async () => {
  const host = await fresh(PALETTE());
  let refuse = true;
  let clicks = 0;
  host.addEventListener('beforecommand', (event) => refuse && event.preventDefault());
  $('a').addEventListener('click', () => clicks++);
  host.show();
  await type('sett');
  await press('Enter');
  assert.equal((await click($('a'))).defaultPrevented, true);
  assert.deepEqual([clicks, dialog().open, win.location.hash], [0, true, '']);
  refuse = false;
  await press('Enter');
  assert.deepEqual([clicks, dialog().open, win.location.hash], [1, false, '#settings'], 'CONTROL');
  win.location.hash = '';
});

test('data-stay keeps the dialog open, and its click may write the list and the text', async () => {
  const host = await fresh(PALETTE('', '<li><button type="button" data-stay>Theme…</button></li><li><button type="button">Other</button></li>'));
  $('button').addEventListener('click', () => {
    input().value = '';
    $('ul').innerHTML = '<li><button type="button">Dark</button></li><li><button type="button">Light</button></li>';
  });
  host.show();
  await type('the');
  await press('Enter');
  assert.deepEqual([dialog().open, shown(), active()], [true, ['Dark', 'Light'], 'Dark']);
  await press('Enter', { repeat: true });
  assert.equal(dialog().open, true, 'the same press, held');
  await press('Enter');
  assert.equal(dialog().open, false, 'CONTROL: a new press, and no data-stay');
});

test('a press or an Enter right after the page wrote the list, in the same task, is on what stands there now', async () => {
  const host = await fresh(PALETTE(' filter="none"', '<li><button type="button">Ana</button></li>'));
  const ran = [];
  host.addEventListener('click', ({ target }) => ran.push([target.textContent, dialog().open]));
  const write = (name) => ($('ul').innerHTML = `<li><button type="button">${name}</button></li>`);
  host.show();
  await type('kit');
  write('Kit');
  await click($('ul button'));
  assert.deepEqual(ran, [['Kit', false]], 'the dialog was closed before the click');
  host.show();
  await settle();
  write('Ana again');
  await press('Enter');
  assert.deepEqual(ran.slice(1), [['Ana again', false]]);
});

test('a command the page clicks while the dialog is closed is the page\'s own click', async () => {
  const host = await fresh(PALETTE());
  let before = 0;
  let clicks = 0;
  host.addEventListener('beforecommand', () => before++);
  $('button').addEventListener('click', () => clicks++);
  host.show();
  dialog().close();
  await settle();
  $('button').click();
  assert.deepEqual([before, clicks], [0, 1]);
  host.show();
  $('button').click();
  assert.deepEqual([before, clicks], [1, 2], 'CONTROL: while it is open');
});

test('an Enter held after it ran a command does nothing under the closed dialog, until it is let go', async () => {
  const host = await fresh(`<button id="opener">open</button>${PALETTE()}`);
  const opener = $('#opener');
  opener.focus();
  let heard = 0;
  opener.addEventListener('keydown', () => heard++);
  host.show();
  await press('Enter', { repeat: true });
  assert.equal(dialog().open, true, 'held since before the opening, it runs nothing');
  await press('Enter');
  assert.equal(dialog().open, false);
  assert.deepEqual([(await press('Enter', { repeat: true }, opener)).defaultPrevented, heard], [true, 0]);
  assert.equal((await press('a', { repeat: true }, opener)).defaultPrevented, false, 'another key is let through');
  heard = 0;
  opener.dispatchEvent(new win.KeyboardEvent('keyup', { key: 'Enter', bubbles: true, composed: true }));
  assert.deepEqual([(await press('Enter', { repeat: true }, opener)).defaultPrevented, heard], [false, 1], 'CONTROL: let go');
});

test('an Enter still held when the command took the element out does nothing either (CONTROL: pressed anew it does)', async () => {
  const host = await fresh(`<button id="opener">open</button>${PALETTE()}`);
  const opener = $('#opener');
  opener.focus();
  $('button[value]').addEventListener('click', () => host.remove());
  host.show();
  await type('new');
  await press('Enter');
  assert.equal(host.isConnected, false, 'CONTROL: it is gone');
  assert.equal((await press('Enter', { repeat: true }, opener)).defaultPrevented, true);
  assert.equal((await press('Enter', {}, opener)).defaultPrevented, false, 'CONTROL');
  assert.equal((await press('Enter', { repeat: true }, opener)).defaultPrevented, false, 'and the two listeners are gone');
});

test('Ctrl or Command with Enter: window.open for a web or same-page link alone; a script, another scheme, a download and a button are clicked', async () => {
  const items = ['#here', 'https://other.example/x', 'javascript:void(0)', 'mailto:a@example.com', '/file" download="'].map((href) => `<li><a href="${href}">${href.slice(0, 4)}</a></li>`).join('');
  const host = await fresh(PALETTE('', `${items}<li><button type="button">last</button></li>`));
  const clicked = [];
  for (const node of document.querySelectorAll('li > *'))
    node.addEventListener('click', (event) => {
      event.preventDefault();
      clicked.push(node.textContent);
    });
  const row = [];
  for (let at = 0; at < 6; at++) {
    host.show();
    for (let step = 0; step < at; step++) await press('ArrowDown');
    clicked.length = opened.length = 0;
    await press('Enter', at % 2 === 0 ? { ctrlKey: true } : { metaKey: true });
    row.push([clicked[0] ?? null, opened[0] ?? null]);
    assert.equal(dialog().open, false);
  }
  assert.deepEqual(row, [
    [null, ['https://app.example/#here', '_blank', 'noopener']],
    [null, ['https://other.example/x', '_blank', 'noopener']],
    ['java', null],
    ['mail', null],
    ['/fil', null],
    ['last', null],
  ]);
  host.show();
  await press('Enter');
  assert.deepEqual([clicked.at(-1), opened.length], ['#her', 0], 'CONTROL: without it, a click');
});

test('groups: named by what stands before the list, hidden when nothing in them is found', async () => {
  const host = await fresh(
    PALETTE('', '<li><h3>Pages</h3><ul><li><a href="#a">Settings</a></li><li><a href="#b">Billing</a></li></ul></li><li><b>Files</b><ol aria-label="My files"><li><button type="button">New</button></li></ol></li>'),
  );
  host.show();
  const [pages, files] = document.querySelectorAll('[role="group"]');
  assert.deepEqual([pages.getAttribute('aria-labelledby') === $('h3').id && $('h3').id !== '', $('h3').getAttribute('role')], [true, 'presentation']);
  assert.deepEqual([files.getAttribute('aria-label'), files.hasAttribute('aria-labelledby')], ['My files', false]);
  assert.deepEqual([...document.querySelectorAll('li')].map((row) => row.getAttribute('role')), Array(5).fill('none'));
  await type('bill');
  assert.deepEqual([shown(), pages.closest('[hidden]') === null, files.closest('[hidden]') !== null, $('b').closest('[hidden]') !== null], [['Billing'], true, true, true]);
  await type('');
  assert.equal(files.closest('[hidden]'), null, 'CONTROL: and shown again');
});

test('a list with a role of the author\'s, and a hidden row, hold no commands', async () => {
  const host = await fresh(
    PALETTE(
      '',
      '<li hidden><button type="button">Secret</button></li><li><ul role="menu"><li><button type="button">Menu</button></li></ul></li><li><button type="button" role="switch">Switch</button></li><li><button type="button">Plain</button></li>',
    ).replace('<ul>', '<ul role="tablist"><li><button type="button">Tab</button></li></ul><ul>'),
  );
  host.show();
  assert.deepEqual([active(), shown()], ['Plain', ['Plain']]);
  await press('ArrowDown');
  assert.equal(active(), 'Plain', 'there is no other');
  await type('e');
  assert.equal($('li[hidden] button').textContent, 'Secret');
  assert.deepEqual([shown(), $('[role="menu"]').closest('[hidden]')], [[], null], 'nor are they shown or hidden by us');
  await type('');
  $('li[hidden]').removeAttribute('hidden');
  await settle();
  assert.deepEqual(shown(), ['Secret', 'Plain'], 'CONTROL: the author shows it');
});

test('nothing found: the empty part shows, and "No results" is said once typing rests, as the count is', async () => {
  const host = await fresh(PALETTE(' count-label="{total} found"', ITEMS, '<p data-vera-part="empty" hidden>None</p>'));
  host.show();
  await wait(1300);
  assert.equal(spoken(), '', 'the count at the opening is not said');
  await type('zzz');
  assert.deepEqual([$('p').hidden, active()], [false, null]);
  assert.equal((await press('Enter')).defaultPrevented, true);
  assert.equal(dialog().open, true);
  assert.equal(spoken(), '', 'CONTROL: not while typing');
  await wait(1300);
  assert.ok(spoken().includes('No results'), spoken());
  await type('set');
  assert.equal($('p').hidden, true);
  await wait(1300);
  assert.ok(spoken().includes('2 found'), spoken());
});

test('nothing is said of nothing found while nothing is typed: a page that fills the list has not been asked yet', async () => {
  for (const attributes of ['', ' filter="none"']) {
    const host = await fresh(PALETTE(attributes, ''));
    host.show();
    await wait(1300);
    assert.equal(spoken(), '', `at the opening,${attributes}`);
    await type(' ');
    await wait(1300);
    assert.equal(spoken(), '', `a space is no text,${attributes}`);
    await type('zzz');
    await wait(1300);
    assert.ok(spoken().includes('No results'), `CONTROL: a text with no hit,${attributes}: ${spoken()}`);
    /** Taken out and typed again, it is news again. */
    $('[data-vera-announce]').textContent = '';
    await type('');
    await wait(1300);
    assert.equal(spoken(), '', `the text is gone,${attributes}`);
    await type('zz');
    await wait(1300);
    assert.ok(spoken().includes('No results'), `said anew,${attributes}: ${spoken()}`);
  }
});

test('filter="none" and aria-busy: every row is shown, the page\'s first is active, and one the user moved to is followed by its value', async () => {
  const host = await fresh(PALETTE(' filter="none"', ITEMS, '<p data-vera-part="empty">None</p>'));
  host.show();
  await type('set');
  assert.deepEqual([shown().length, active()], [3, 'Reset']);
  await press('ArrowDown');
  await press('ArrowDown');
  $('ul').innerHTML = '<li><button type="button">First</button></li><li><button type="button" value="new">New, again</button></li>';
  await settle();
  assert.equal(active(), 'New, again');
  $('ul').innerHTML = '<li><button type="button">First</button></li><li><button type="button">Second</button></li>';
  await settle();
  assert.equal(active(), 'First', 'it is gone');
  $('ul').setAttribute('aria-busy', 'true');
  $('ul').innerHTML = '';
  await settle();
  assert.equal($('p').hidden, true, 'it is not known yet that there is none');
  await wait(1300);
  assert.ok(spoken().includes('Loading'), spoken());
  $('ul').removeAttribute('aria-busy');
  await settle();
  assert.equal($('p').hidden, false, 'CONTROL');
});

test('Enter on a busy list waits for the new one and runs its first; more typing, another key, or closing forgets it', async () => {
  const host = await fresh(PALETTE(' filter="none"', '<li><button type="button">Ana</button></li><li><button type="button">Anabel</button></li>'));
  const ran = [];
  host.addEventListener('click', ({ target }) => ran.push(target.textContent));
  const write = (...names) => ($('ul').innerHTML = names.map((name) => `<li><button type="button">${name}</button></li>`).join(''));
  const busy = (is) => (is ? $('ul').setAttribute('aria-busy', 'true') : $('ul').removeAttribute('aria-busy'));
  const answer = async (...names) => {
    write(...names);
    busy(false);
    await settle();
  };
  const ask = async (text) => {
    if (!dialog().open) host.show();
    await type(text);
    busy(true);
    await settle();
  };

  await ask('kit');
  assert.equal((await press('Enter')).defaultPrevented, true);
  assert.deepEqual([ran, dialog().open], [[], true], 'the old first is not run');
  write('Kit');
  await settle();
  assert.deepEqual(ran, [], 'still busy');
  await answer('Kit', 'Kitty');
  assert.deepEqual([ran.splice(0), dialog().open], [['Kit'], false]);

  for (const [how, forget] of [
    ['more typing', () => type('kitt')],
    ['an arrow', () => press('ArrowDown')],
    ['closing', async () => (await press('Escape'), host.show(), settle())],
  ]) {
    await ask('kit');
    await press('Enter');
    await forget();
    await answer('Kit', 'Kitty');
    assert.deepEqual([ran.splice(0), dialog().open], [[], true], how);
  }

  await ask('nobody');
  await press('Enter');
  await answer();
  assert.deepEqual([ran.splice(0), dialog().open], [[], true], 'nothing found, nothing run');
  await answer('Late');
  assert.deepEqual(ran.splice(0), [], 'and the Enter is spent');

  await answer('Ana', 'Anabel');
  await ask('ana');
  await press('ArrowDown');
  await press('Enter');
  assert.deepEqual(ran.splice(0), ['Anabel'], 'one the user moved to is run at once, busy or not');
});

test('Escape closes by a cancelable cancel, with a text typed too; during a composition no key is ours', async () => {
  const host = await fresh(PALETTE());
  host.show();
  await type('set');
  for (const more of [{ isComposing: true }, { keyCode: 229 }])
    for (const key of ['ArrowDown', 'ArrowUp', 'Enter', 'Escape']) {
      assert.equal((await press(key, more)).defaultPrevented, false, key);
      assert.deepEqual([active(), dialog().open], ['Settings', true], key);
    }
  dialog().addEventListener('cancel', (event) => event.preventDefault(), { once: true });
  assert.equal((await press('Escape')).defaultPrevented, true);
  assert.equal(dialog().open, true, 'the page refused');
  await press('Escape');
  assert.equal(dialog().open, false, 'CONTROL');
});

test('the shortcut opens and closes; repeated, canceled by the page, composing or with another modifier it does nothing', async () => {
  await fresh(PALETTE(' shortcut="mod+k"'));
  for (const more of [{ isComposing: true }, { keyCode: 229 }, { shiftKey: true }, { altKey: true }]) {
    assert.equal((await press('k', { ...MOD, ...more }, document.body)).defaultPrevented, false, JSON.stringify(more));
    assert.equal(dialog().open, false);
  }
  document.body.addEventListener('keydown', (event) => event.preventDefault(), { once: true });
  await press('k', MOD, document.body);
  assert.equal(dialog().open, false, 'the page has it');
  assert.equal((await press('K', MOD, document.body)).defaultPrevented, true, 'Caps Lock');
  assert.equal(dialog().open, true, 'CONTROL');
  await press('k', { ...MOD, repeat: true });
  assert.equal(dialog().open, true, 'held');
  await press('k', MOD);
  assert.equal(dialog().open, false, 'pressed again');
});

test('the count takes the plural form its language asks (CONTROL: the other form)', async () => {
  await fresh(PALETTE(' count-label="{total} found" count-label-one="One found"'));
  $('vera-command-palette').show();
  await type('reset');
  await wait(1300);
  assert.ok(spoken().includes('One found'), spoken());
  await type('set');
  await wait(1300);
  assert.ok(spoken().includes('2 found'), `CONTROL: ${spoken()}`);
});

test('mod is Command where the client hints say Apple, whatever the older platform name says (CONTROL: Control is not)', async () => {
  Object.defineProperty(win.navigator, 'userAgentData', { value: { platform: 'macOS' }, configurable: true });
  try {
    await fresh(PALETTE(' shortcut="mod+k"'));
    await press('k', { ctrlKey: true }, document.body);
    assert.equal(dialog().open, false, 'CONTROL: Control is not mod on Apple');
    await press('k', { metaKey: true }, document.body);
    assert.equal(dialog().open, true);
  } finally {
    delete win.navigator.userAgentData;
  }
});

test('the shortcut is refused under another modal, in a shadow root too, and goes with its attribute and with the element', async () => {
  const host = await fresh(`${PALETTE(' shortcut="mod+k"')}<dialog id="other"></dialog><div id="shadow"></div>`);
  $('#other').showModal();
  assert.deepEqual([(await press('k', MOD, document.body)).defaultPrevented, dialog().open], [false, false]);
  $('#other').close();
  const root = $('#shadow').attachShadow({ mode: 'open' });
  root.innerHTML = '<dialog><button>x</button></dialog>';
  root.firstElementChild.showModal();
  assert.deepEqual([(await press('k', MOD, root.querySelector('button'))).defaultPrevented, dialog().open], [false, false]);
  root.firstElementChild.close();
  host.removeAttribute('shortcut');
  await settle();
  await press('k', MOD, document.body);
  assert.equal(dialog().open, false, 'no attribute');
  host.setAttribute('shortcut', 'mod+j');
  await settle();
  await press('j', MOD, document.body);
  assert.equal(dialog().open, true, 'CONTROL: a new one');
  host.remove();
  await settle();
  assert.equal(host.querySelector('dialog').open, false, 'taken out while open, it is closed');
  assert.equal((await press('j', MOD, document.body)).defaultPrevented, false);
});

test('two palettes: one shortcut opens the first alone, and each is served by itself', async () => {
  await fresh(`${PALETTE(' shortcut="mod+k"')}${PALETTE(' shortcut="mod+k"').replaceAll('Reset', 'Second')}`);
  const [first, second] = document.querySelectorAll('vera-command-palette');
  await press('k', MOD, document.body);
  assert.deepEqual([first, second].map((host) => host.firstElementChild.open), [true, false]);
  await press('k', MOD, first.querySelector('input'));
  assert.deepEqual([first, second].map((host) => host.firstElementChild.open), [false, false]);
  second.show();
  assert.equal(document.getElementById(second.querySelector('input').getAttribute('aria-activedescendant')).textContent, 'Second', 'no id is made twice');
});

test('parseShortcut: modifiers by any name, the place of the key where its letter is not Latin, Shift for a sign', () => {
  const event = (key, more = {}) => ({ key, code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });
  const ctrl = { ctrlKey: true };
  const meta = { metaKey: true };
  assert.equal(parseShortcut('mod+k', false)(event('k', ctrl)), true);
  assert.equal(parseShortcut('mod+k', false)(event('k', meta)), false);
  assert.equal(parseShortcut('mod+k', true)(event('k', meta)), true);
  assert.equal(parseShortcut('Ctrl + Shift + P', true)(event('P', { ...ctrl, shiftKey: true })), true);
  assert.equal(parseShortcut('ctrl+shift+p', true)(event('p', ctrl)), false);
  assert.equal(parseShortcut('ctrl+k', false)(event('л', { ...ctrl, code: 'KeyK' })), true);
  assert.equal(parseShortcut('ctrl+k', false)(event('л', { ...ctrl, code: 'KeyL' })), false, 'CONTROL');
  assert.equal(parseShortcut('mod+space', false)(event(' ', { ...ctrl, code: 'Space' })), true);
  assert.equal(parseShortcut('mod+space', false)(event(' ', { ...ctrl, shiftKey: true, code: 'Space' })), false, 'CONTROL: Shift makes it another');
  assert.equal(parseShortcut('alt+n', true)(event('Dead', { altKey: true, code: 'KeyN' })), true);
  /** The words kbd and menu read: Win is Meta, and an unknown word, or a name on Object's prototype, is no modifier. */
  assert.equal(parseShortcut('win+k', false)(event('k', meta)), true, 'Win is Meta');
  assert.equal(parseShortcut('option+n', true)(event('n', { altKey: true })), true);
  assert.equal(parseShortcut('hyper+k', false), null, 'CONTROL: an unknown word is refused');
  assert.equal(parseShortcut('constructor+k', false), null, 'a prototype name is no modifier');
  assert.equal(parseShortcut('ctrl+/', false)(event('/', { ...ctrl, shiftKey: true })), true, 'a German keyboard');
  assert.equal(parseShortcut('ctrl+/', false)(event('7', ctrl)), false, 'CONTROL');
  assert.deepEqual(['k', 'shift+k', 'mod+', '', 'hyper+k', 'constructor+k'].map((text) => parseShortcut(text, false)), Array(6).fill(null));
});

test('in a dialog that is the page\'s: it is served when that opens, a command closes it, and it gets no look of ours', async () => {
  const host = await fresh('<dialog aria-label="Commands"><vera-command-palette><input aria-label="Find"><ul><li><button type="button">Go</button></li></ul></vera-command-palette></dialog>');
  const outer = $('dialog');
  let clicks = 0;
  $('button').addEventListener('click', () => clicks++);
  assert.equal($('button').hasAttribute('role'), false, 'CONTROL');
  outer.showModal();
  await settle();
  assert.deepEqual([active(), outer.hasAttribute('data-vera-command-palette'), $('ul').getAttribute('aria-label')], ['Go', false, 'Find']);
  await press('Enter');
  assert.deepEqual([outer.open, clicks], [false, 1]);
  host.show();
  assert.equal(outer.open, true);
});

/** A palette in a popover, its button before it. */
const POPOVER = (items = ITEMS, host = '', kind = 'auto', id = 'menu') =>
  `<button type="button" id="outside">Elsewhere</button><button type="button" id="opener" popovertarget="${id}">Insert</button><div id="${id}" popover="${kind}" role="dialog" aria-label="Insert"><vera-command-palette${host}><input type="search" placeholder="Find"><ul>${items}</ul></vera-command-palette><button type="button" id="done" popovertarget="${id}" popovertargetaction="hide">Done</button></div>`;
const popover = () => $('[popover]');

test('in a popover: its button, a script, show() and the shortcut open it alike, with the last text gone and focus in the input', async () => {
  const WAYS = {
    button: () => $('#opener').click(),
    script: () => popover().showPopover(),
    show: (host) => host.show(),
    shortcut: () => press('k', MOD, document.body),
  };
  for (const [way, open] of Object.entries(WAYS)) {
    const host = await fresh(POPOVER(ITEMS, ' shortcut="mod+k"'));
    assert.equal($('ul').hasAttribute('role'), false, `${way}: CONTROL, nothing is written before`);
    input().value = 'zzz';
    let told = 0;
    input().addEventListener('input', () => told++);
    $('#outside').focus();
    open(host);
    await settle();
    await frames();
    assert.deepEqual([popped.has(popover()), input().value, told, document.activeElement === input(), active(), $('ul').getAttribute('aria-label')], [true, '', 1, true, 'Reset', 'Insert'], way);
    assert.equal(popover().hasAttribute('data-vera-command-palette'), false, `${way}: no look of ours on it`);
    host.show();
    await settle();
    assert.deepEqual([popped.has(popover()), told], [true, 1], `${way}: show() does nothing while it is open`);
    popover().hidePopover();
    await settle();
    assert.equal(document.activeElement.id, 'outside', `${way}: focus goes back`);
  }
});

test('show() and the shortcut press the button that opens the popover, once, and never one that hides it; with no button it opens all the same', async () => {
  const presses = [];
  const heard = (event) => presses.push(event.target.id);
  document.addEventListener('click', heard);
  for (const [markup, expected] of [
    [POPOVER(), ['opener']],
    [POPOVER(ITEMS, '', 'auto', ':r1:'), ['opener']],
    [POPOVER(ITEMS, '', 'auto', 'a&quot;b'), ['opener']],
    [POPOVER().replace('popovertarget="menu">Insert', 'commandfor="menu" command="toggle-popover">Insert'), ['opener']],
    [POPOVER().replace('popovertarget="menu">Insert', 'commandfor="menu" command="hide-popover">Insert'), []],
    [POPOVER().replace(' popovertarget="menu">Insert', ' disabled popovertarget="menu">Insert'), []],
    [POPOVER().replace(' popovertarget="menu">Insert', '>Insert'), []],
    [POPOVER().replace(' id="menu"', ''), []],
  ]) {
    const host = await fresh(markup);
    presses.length = 0;
    host.show();
    assert.deepEqual([presses, popped.has(popover())], [expected, true], markup);
  }
  document.removeEventListener('click', heard);
});

test('in a popover, Enter and a press: beforecommand, then it closes, then the click; canceled or with data-stay it stays open', async () => {
  for (const kind of ['auto', 'manual'])
    for (const how of ['Enter', 'press']) {
      const host = await fresh(POPOVER('<li><button type="button" id="go">Go</button></li>', '', kind));
      const steps = [];
      host.addEventListener('beforecommand', () => steps.push(`asked ${popped.has(popover())}`));
      $('#go').addEventListener('click', () => steps.push(`clicked ${popped.has(popover())}`));
      $('#opener').focus();
      host.show();
      await settle();
      await (how === 'Enter' ? press('Enter') : click($('#go')));
      assert.deepEqual([steps, document.activeElement.id], [['asked true', 'clicked false'], 'opener'], `${kind}, ${how}`);
      steps.length = 0;
      await press('Enter');
      assert.deepEqual(steps, [], 'closed, no key is ours');
    }
  let host = await fresh(POPOVER('<li><button type="button" id="go" data-stay>Go</button></li>'));
  host.show();
  await settle();
  await press('Enter');
  assert.equal(popped.has(popover()), true, 'data-stay');
  host = await fresh(POPOVER());
  host.addEventListener('beforecommand', (event) => event.preventDefault());
  host.show();
  await settle();
  await press('Enter');
  assert.equal(popped.has(popover()), true, 'canceled');
});

test('in a popover, Escape closes it with a text typed too, a manual one as well; the shortcut closes it', async () => {
  for (const kind of ['auto', 'manual']) {
    const host = await fresh(POPOVER(ITEMS, ' shortcut="mod+k"', kind));
    let canceled = 0;
    popover().addEventListener('cancel', () => canceled++);
    host.show();
    await settle();
    await type('set');
    assert.deepEqual([(await press('Escape')).defaultPrevented, popped.has(popover())], [true, false], kind);
    assert.equal(canceled, 0, 'a popover has no cancel');
    host.show();
    await settle();
    await press('k', MOD);
    assert.equal(popped.has(popover()), false, `${kind}: the shortcut`);
  }
});

test('a popover closed and opened again in one task starts afresh, and one closed by the page is closed for us', async () => {
  const host = await fresh(POPOVER());
  host.show();
  await settle();
  await type('set');
  assert.equal(active(), 'Settings', 'CONTROL');
  popover().hidePopover();
  popover().showPopover();
  await settle();
  await frames();
  assert.deepEqual([input().value, active()], ['', 'Reset']);
  let asked = 0;
  host.addEventListener('beforecommand', () => asked++);
  popover().hidePopover();
  $('vera-command-palette button').click();
  await settle();
  assert.equal(asked, 0, "a click of the page's on a closed one is the page's own");
});

/** Closed by the engine itself (a press outside), microtasks run after each listener, while it still counts as open. */
test('a list the page writes while the popover closes is no new opening', async () => {
  const host = await fresh(POPOVER());
  popover().addEventListener('beforetoggle', (event) => {
    if (event.newState === 'closed') $('ul li:last-child').remove();
  });
  host.show();
  await settle();
  await type('set');
  let told = 0;
  host.addEventListener('input', () => told++);
  popover().dispatchEvent(Object.assign(new win.Event('beforetoggle'), { newState: 'closed' }));
  $('#outside').focus();
  await Promise.resolve();
  assert.deepEqual([popped.has(popover()), told, input().value, document.activeElement.id], [true, 0, 'set', 'outside']);
  popped.delete(popover());
  await frames();
  assert.deepEqual([told, input().value], [0, 'set']);
  host.show();
  await settle();
  assert.deepEqual([told, input().value, document.activeElement === input(), active()], [1, '', true, 'Reset'], 'CONTROL: the next opening is one');
});

test('an opening the page refuses is none', async () => {
  const host = await fresh(POPOVER());
  popover().addEventListener('beforetoggle', (event) => event.preventDefault());
  $('#opener').click();
  await settle();
  await frames();
  assert.deepEqual([popped.has(popover()), $('ul').hasAttribute('role')], [false, false]);
  assert.ok(host.isConnected);
});

test('the nearest serves: a popover in a dialog, and a dialog in a popover; the shortcut opens the popover in an open modal, and no other', async () => {
  const PLAIN = '<vera-command-palette shortcut="mod+k"><input aria-label="Find"><ul><li><button type="button">Go</button></li></ul></vera-command-palette>';
  await fresh(`<dialog aria-label="Outer"><div popover role="dialog" aria-label="Inner">${PLAIN}</div></dialog>`);
  $('dialog').showModal();
  await settle();
  assert.equal($('ul').hasAttribute('role'), false, 'the dialog around the popover is not what it serves');
  await press('k', MOD, document.body);
  assert.deepEqual([popped.has(popover()), $('ul').getAttribute('role')], [true, 'listbox']);
  await press('Enter');
  assert.deepEqual([popped.has(popover()), $('dialog').open], [false, true]);

  await fresh(`<div popover><dialog aria-label="Inner">${PLAIN}</dialog></div>`);
  popover().showPopover();
  await settle();
  assert.equal($('ul').hasAttribute('role'), false, 'nor the popover around the dialog');
  $('dialog').showModal();
  await settle();
  await press('Enter');
  assert.deepEqual([popped.has(popover()), $('dialog').open], [true, false]);

  await fresh(`<div popover role="dialog" aria-label="Inner">${PLAIN}</div><dialog id="other"></dialog>`);
  $('#other').showModal();
  assert.deepEqual([(await press('k', MOD, document.body)).defaultPrevented, popped.has(popover())], [false, false], 'under a modal it is not in');
  $('#other').close();
  await press('k', MOD, document.body);
  assert.equal(popped.has(popover()), true, 'CONTROL');
});

test('an engine with no popovers: show() and the shortcut do nothing, and throw nothing', async () => {
  const { showPopover } = win.HTMLElement.prototype;
  delete win.HTMLElement.prototype.showPopover;
  try {
    const host = await fresh(POPOVER(ITEMS, ' shortcut="mod+k"').replace(' popovertarget="menu">Insert', '>Insert'));
    said.length = 0;
    host.show();
    await press('k', MOD, document.body);
    assert.deepEqual([said, popped.size], [[], 0]);
  } finally {
    win.HTMLElement.prototype.showPopover = showPopover;
  }
});

test('an element taken out of an open popover leaves it open, and hears it no more', async () => {
  const host = await fresh(POPOVER(ITEMS, ' shortcut="mod+k"'));
  host.show();
  await settle();
  host.remove();
  await settle();
  assert.deepEqual([popped.has(popover()), host.querySelector('ul').hasAttribute('role')], [true, false]);
  /** Heard again, it would listen on the document for good, and be kept by it. */
  let listens = 0;
  const { addEventListener } = document;
  document.addEventListener = function (...args) {
    listens++;
    return addEventListener.apply(this, args);
  };
  popover().hidePopover();
  popover().showPopover();
  await settle();
  await frames();
  assert.equal(host.querySelector('ul').hasAttribute('role'), false);
  assert.equal(listens, 0);
  document.addEventListener('vera-control', () => {});
  assert.equal(listens, 1, 'CONTROL');
  delete document.addEventListener;
});

test('an element taken out with its popover in the task that opened it hears no shortcut afterwards', async () => {
  const host = await fresh(POPOVER(ITEMS, ' shortcut="mod+k"'));
  assert.equal((await press('k', MOD, document.body)).defaultPrevented, true, 'CONTROL');
  popover().hidePopover();
  await frames();
  popover().showPopover();
  popover().remove();
  await frames();
  assert.equal(host.isConnected, false);
  assert.equal((await press('k', MOD, document.body)).defaultPrevented, false);
});

test('a dialog that comes later, and an input that is swapped, are served', async () => {
  const host = await fresh('<vera-command-palette></vera-command-palette>');
  said.length = 0;
  host.show();
  assert.deepEqual(said, [], 'nothing to open, and nothing thrown');
  host.innerHTML = PALETTE().replace(/^<vera-command-palette>|<\/vera-command-palette>$/g, '');
  host.show();
  await settle();
  const old = input();
  const next = document.createElement('input');
  old.replaceWith(next);
  await settle();
  assert.deepEqual([old.hasAttribute('role'), next.getAttribute('role'), active()], [false, 'combobox', 'Reset']);
});

test('an engine with no modal dialogs is left as the author wrote it', async () => {
  const { showModal } = win.HTMLDialogElement.prototype;
  delete win.HTMLDialogElement.prototype.showModal;
  try {
    const host = await fresh(PALETTE(' shortcut="mod+k"'));
    host.show();
    assert.equal((await press('k', MOD, document.body)).defaultPrevented, false);
  } finally {
    win.HTMLDialogElement.prototype.showModal = showModal;
  }
  await fresh(PALETTE(' shortcut="mod+k"'));
  assert.equal((await press('k', MOD, document.body)).defaultPrevented, true, 'CONTROL');
});

test('development says what the markup lacks, and production nothing', async () => {
  const CASES = [
    ['<vera-command-palette></vera-command-palette>', ['command-palette-missing']],
    [PALETTE().replace(/<input[^>]*>/, ''), ['command-palette-missing']],
    [PALETTE().replace('<ul>', '<ul role="menu">'), ['command-palette-missing']],
    [PALETTE().replace(' aria-label="Commands"', ''), ['command-palette-no-name']],
    [PALETTE().replace(' aria-label="Commands"', ' aria-labelledby="nowhere"'), ['command-palette-no-name']],
    [PALETTE().replace(' aria-label="Commands"', ' aria-label=" "'), ['command-palette-no-name']],
    [PALETTE().replace(' placeholder="Type a command"', ''), ['command-palette-no-name']],
    [PALETTE('', '<li>Pages<ul><li><a href="#a">A</a></li></ul></li>'), ['command-palette-no-name']],
    [PALETTE(' shortcut="k"'), ['command-palette-shortcut']],
    [`<div lang="fr">${PALETTE()}</div>`, ['command-palette-english-words']],
    [PALETTE(' shortcut="mod+k"'), []],
    [POPOVER(), []],
    [POPOVER().replace(' aria-label="Insert"', ''), ['command-palette-no-name']],
    [POPOVER().replace(' role="dialog"', ''), ['command-palette-no-name']],
    [POPOVER().replace('<div', '<nav').replace(' role="dialog"', ''), []],
  ];
  for (const [markup, expected] of CASES) {
    await fresh(markup);
    assert.deepEqual(codes(), isProduction ? [] : expected, markup);
  }
});

/** The commands in the order the arrows reach them, from the active one: the order shown, where `order` places the rows. */
const sequence = async () => {
  const seen = [active()];
  for (let i = 1; i < shown().length; i++) {
    await press('ArrowDown');
    seen.push(active());
  }
  return seen;
};
/** Each row's `order`, for the rows shown, in the author's order. */
const orders = () => [...document.querySelectorAll('vera-command-palette li')].filter((row) => row.closest('[hidden]') === null).map((row) => row.style.order);

test('filter="fuzzy": the letters in order find, best first, the name the text is first of all; no text, the author\'s order', async () => {
  const items = '<li><button type="button">Reset</button></li><li><a href="#settings" data-keywords="preferences">Settings</a></li><li><button type="button">Open file</button></li><li><button type="button">Open</button></li>';
  const host = await fresh(PALETTE(' filter="fuzzy"', items));
  host.show();
  await settle();
  for (const [text, order] of [
    ['set', ['Settings', 'Reset']],
    ['stg', ['Settings']],
    ['open', ['Open', 'Open file']],
    ['pref', ['Settings']],
    ['of', ['Open file']],
    ['zq', []],
  ]) {
    await type(text);
    assert.deepEqual(await sequence(), order.length === 0 ? [null] : order, text);
  }
  await type('set');
  assert.deepEqual(orders(), ['1', '0'], 'the rows carry it');
  await type('');
  assert.deepEqual([await sequence(), orders()], [['Reset', 'Settings', 'Open file', 'Open'], ['', '', '', '']]);
  await fresh(PALETTE('', items));
  $('vera-command-palette').show();
  await type('set');
  assert.deepEqual([shown(), orders()], [['Reset', 'Settings'], ['', '']], 'CONTROL: without it, the author\'s order and every word whole');
});

test('filter="fuzzy" in groups: a group goes where its best command goes, and its own follow theirs', async () => {
  const host = await fresh(
    PALETTE(' filter="fuzzy"', '<li><b>A</b><ul><li><button type="button">Reset</button></li><li><button type="button">Settings</button></li></ul></li><li><b>B</b><ul><li><button type="button">Set up</button></li></ul></li>'),
  );
  host.show();
  await type('set');
  assert.deepEqual([await sequence(), orders()], [['Settings', 'Reset', 'Set up'], ['0', '2', '0', '1', '1']]);
  host.remove();
  await settle();
  assert.equal(host.querySelector('[style]'), null, 'every order given back');
});

test('recent="2": with no text, the commands run last come first, by value, kept under recent-key; what is kept and is not a list of strings is nothing', async () => {
  win.localStorage.setItem('palette-test', '{"not":"a list"}');
  const host = await fresh(PALETTE(' recent="2" recent-key="palette-test"'));
  host.show();
  await settle();
  assert.equal(active(), 'Reset', 'nothing kept yet');
  await press('ArrowDown');
  await press('ArrowDown');
  await press('Enter');
  host.show();
  await settle();
  assert.deepEqual(await sequence(), ['New file Ctrl+N', 'Reset', 'Settings']);
  await type('sett');
  await press('Enter');
  host.show();
  await settle();
  assert.deepEqual(await sequence(), ['Settings', 'New file Ctrl+N', 'Reset']);
  assert.equal(win.localStorage.getItem('palette-test'), '["Settings","new"]');
  await type('e');
  assert.deepEqual(await sequence(), ['Reset', 'Settings', 'New file Ctrl+N'], 'a text: the author\'s order');
  await fresh(PALETTE(' recent-key="palette-test"'));
  $('vera-command-palette').show();
  await settle();
  assert.equal(active(), 'Reset', 'CONTROL: no recent, none first');
});
