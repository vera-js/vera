/**
 * **<vera-listbox> over the author's checkboxes and radios**, through its real bundle in jsdom: what it writes and gives
 * back, the keys, ranges, presses, canceled clicks, typeahead, `required`, reset, rows that come, go and are disabled, rows
 * with no control, and the warnings. jsdom's ElementInternals has no validity and calls no form callback, so a stand-in keeps
 * what the element sets; real focus on a blocked submit, a fieldset and the look are the browser rows'. Both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver', 'FormData'])
  globalThis[key] = win[key];
const said = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(listbox-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

/** Each element's last `setValidity`, refusing what an engine refuses: a flag with no message, an anchor outside the host. */
const validity = new WeakMap();
const internalsOf = (host) => {
  validity.set(host, { missing: false });
  return {
    labels: [],
    get form() {
      return host.closest('form');
    },
    setValidity(flags, message = '', anchor) {
      assert.ok(!flags.valueMissing || message !== '', 'a message');
      assert.ok(anchor === undefined || host.contains(anchor), 'an anchor inside');
      validity.set(host, { missing: flags.valueMissing === true, message, anchor });
    },
  };
};
win.HTMLElement.prototype.attachInternals = function attachInternals() {
  return internalsOf(this);
};

const { flush } = await load('core');
await load('vera-components/listbox');

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
};
const fresh = async (markup) => {
  document.body.innerHTML = '';
  await settle();
  said.length = 0;
  document.body.innerHTML = markup;
  await settle();
  return $('vera-listbox');
};
const option = (type) => (value, control = '', row = '') => `<li ${row}><label><input type="${type}" name="n" value="${value}" ${control}> ${value}x</label></li>`;
const box = option('checkbox');
const radio = option('radio');
const form = (rows, host = '') => `<form><vera-listbox aria-label="L" ${host}><ul>${rows}</ul></vera-listbox></form><button id="out">Out</button>`;
const bare = (selection) => `<vera-listbox aria-label="L" selection="${selection}"><ul><li aria-selected="true">a</li><li>b</li><li>c</li></ul></vera-listbox>`;
const key = (name, more = {}) => {
  const event = new win.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true, ...more });
  document.activeElement.dispatchEvent(event);
  return event;
};
const press = (node, more = {}) => node.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1, ...more }));
const valueOf = (row) => row?.querySelector?.('input')?.value ?? row?.textContent.trim();
/** What the form holds, and what a screen reader is told: always compared together. */
const checked = () => $$('input').filter((input) => input.checked).map((input) => input.value).join('');
const told = () => $$('[role="option"][aria-selected="true"]').map(valueOf).join('');
const chosen = (expected, message) => assert.deepEqual([checked(), told()], [expected, expected], message);
const focused = () => valueOf(document.activeElement);
const stop = () => $$('li[tabindex="0"]').map(valueOf).join('');
const SHIFT = { shiftKey: true };
const CTRL = { ctrlKey: true };
const quiet = () => assert.deepEqual(said, []);

test('the roles are written, the controls hidden, and everything is given back when the element goes', async () => {
  const markup = form(`${box('a')}${box('b', 'checked required')}<hr><li role="separator"></li><li><span>G</span><ul>${box('c', 'disabled')}</ul></li>`);
  const host = await fresh(markup);
  assert.equal($('ul').getAttribute('role'), 'listbox');
  assert.equal($('ul').getAttribute('aria-label'), 'L');
  assert.equal($('ul').getAttribute('aria-multiselectable'), 'true');
  assert.equal($$('[role="option"]').length, 3);
  assert.equal($('hr').getAttribute('role'), 'presentation');
  assert.equal($$('li')[2].getAttribute('role'), 'presentation');
  assert.equal($('ul ul').getAttribute('role'), 'group');
  assert.equal($('ul ul').parentElement.getAttribute('role'), 'none', 'HTML allows an <li> no role group');
  assert.equal(document.getElementById($('[role="group"]').getAttribute('aria-labelledby')).textContent, 'G');
  assert.ok($$('input').every((input) => input.hidden && !input.required));
  assert.deepEqual($$('[role="option"]').map((row) => row.getAttribute('aria-disabled')), [null, null, 'true']);
  assert.equal(stop(), 'b', 'Tab lands on the first chosen');
  quiet();
  host.remove();
  await settle();
  const clean = new JSDOM(markup).window.document.querySelector('vera-listbox');
  assert.ok(clean.outerHTML.includes('required'), 'CONTROL: the author\'s markup');
  assert.equal(host.outerHTML, clean.outerHTML);
});

test('what the page wrote since is the page\'s, and is not taken off', async () => {
  const host = await fresh(form(box('a')));
  assert.equal($('ul').getAttribute('aria-label'), 'L', 'CONTROL: ours');
  $('ul').setAttribute('aria-label', 'Mine');
  await settle();
  host.remove();
  await settle();
  assert.equal(host.firstElementChild.getAttribute('aria-label'), 'Mine');
  assert.equal(host.firstElementChild.hasAttribute('role'), false);
});

test('multiple: arrows move only, Space toggles, the ends do not wrap, Enter and Alt are left alone', async () => {
  await fresh(form(box('a') + box('b', 'disabled') + box('c')));
  assert.equal(stop(), 'a');
  $('li').focus();
  key('ArrowDown');
  assert.equal(focused(), 'c', 'a disabled row is passed over');
  chosen('');
  key('ArrowDown');
  assert.equal(focused(), 'c');
  assert.equal(key(' ').defaultPrevented, true);
  chosen('c');
  key(' ', { repeat: true });
  chosen('c', 'a held Space');
  key(' ');
  chosen('');
  assert.equal(key('Enter').defaultPrevented, false);
  key('ArrowUp', { altKey: true });
  assert.equal(focused(), 'c');
  quiet();
});

test('a range grows, shrinks, keeps what was chosen before it, and passes over the disabled', async () => {
  await fresh(form(box('a') + box('b') + box('c', 'checked') + box('d') + box('e', 'disabled') + box('f', 'checked')));
  $('li').focus();
  key('ArrowDown', SHIFT);
  key('ArrowDown', SHIFT);
  key('ArrowDown', SHIFT);
  chosen('abcdf');
  key('ArrowUp', SHIFT);
  chosen('abcf', 'one shorter');
  key('ArrowUp', SHIFT);
  chosen('abcf', 'c was chosen before the range');
  key('ArrowUp', SHIFT);
  chosen('acf');
  key('End', { ...CTRL, ...SHIFT });
  chosen('abcdf');
  assert.equal(focused(), 'f');
});

test('Shift+Space and Shift+press take the range from the last one toggled; an anchor that was removed is dropped', async () => {
  await fresh(form(box('a') + box('b') + box('c') + box('d')));
  $('li').focus();
  key(' ');
  key('ArrowDown');
  key('ArrowDown');
  chosen('a', 'CONTROL: arrows choose nothing');
  key(' ', SHIFT);
  chosen('abc');
  press($$('label')[1], SHIFT);
  chosen('ab', 'shorter, from the same anchor');
  $('li').remove();
  await settle();
  press($$('label')[2], SHIFT);
  chosen('bd', 'no stale range');
  quiet();
});

test('Ctrl+A chooses all that can be chosen, then none; a alone is typing; a single list leaves the key alone', async () => {
  await fresh(form(box('a') + box('b', 'disabled') + box('c', '', 'aria-disabled="true"') + box('d')));
  $$('li')[3].focus();
  key('a');
  chosen('');
  assert.equal(focused(), 'a');
  assert.equal(key('a', CTRL).defaultPrevented, true);
  chosen('ad');
  key('a', CTRL);
  chosen('');
  key('a', { metaKey: true });
  chosen('ad');
  await fresh(form(radio('a') + radio('b')));
  $('li').focus();
  assert.equal(key('a', CTRL).defaultPrevented, false);
  chosen('');
});

test('single: arrows and typing choose, the last choice stays, and each is one input and one change', async () => {
  const host = await fresh(form(radio('a') + radio('b') + radio('c', 'disabled') + radio('d')));
  const log = [];
  for (const type of ['click', 'input', 'change']) host.addEventListener(type, (event) => log.push(`${type} ${event.target.value}`));
  $('li').focus();
  chosen('', 'focus alone chooses nothing');
  key('ArrowDown');
  assert.deepEqual(log, ['click b', 'input b', 'change b']);
  key(' ');
  chosen('b');
  assert.equal(log.length, 3, 'nothing changed, nothing is said');
  key('ArrowDown');
  key('ArrowDown');
  chosen('d');
  key('a');
  chosen('a');
  assert.equal($('ul').hasAttribute('aria-multiselectable'), false);
  quiet();
});

test('a press on the label, on the padding and Space are one change each; a disabled row and an aria-disabled one none', async () => {
  const host = await fresh(form(box('a') + box('b') + box('c') + box('d', '', 'aria-disabled="true"') + box('e', 'disabled')));
  const log = [];
  host.addEventListener('change', (event) => log.push(event.target.value));
  press($$('label')[0]);
  chosen('a');
  assert.equal(focused(), 'a');
  press($$('li')[1]);
  key('ArrowDown');
  key(' ');
  assert.deepEqual(log, ['a', 'b', 'c']);
  press($$('label')[3]);
  assert.equal(focused(), 'd', 'it can be reached');
  press($$('li')[3]);
  press($$('label')[4]);
  press($$('li')[4]);
  assert.deepEqual(log, ['a', 'b', 'c']);
  press($$('label')[0], CTRL);
  assert.deepEqual(log, ['a', 'b', 'c', 'a'], 'with a key held it is one change too');
  chosen('bc');
});

test('a click the page cancels leaves checked, aria-selected and the validity as they were', async () => {
  const host = await fresh(form(box('a', 'required') + box('b')));
  const refuse = (event) => event.preventDefault();
  /** Above the element, so it is canceled after the element heard it. */
  document.body.addEventListener('click', refuse);
  $('li').focus();
  key(' ');
  press($$('label')[1]);
  document.body.removeEventListener('click', refuse);
  await settle();
  chosen('');
  assert.equal(validity.get(host).missing, true);
  key('ArrowUp');
  key(' ');
  chosen('a', 'CONTROL');
  assert.equal(validity.get(host).missing, false);
});

test('typing crosses groups, a space mid-word is a character, and a description is no part of the name', async () => {
  await fresh(
    '<vera-listbox aria-label="L"><ul><li><label><input type="checkbox" value="1">New York</label></li>' +
      '<li><span>G</span><ul><li><label><input type="checkbox" value="2">New Zealand <i data-vera-part="description">Far</i></label></li></ul></li></ul></vera-listbox>',
  );
  $('li').focus();
  for (const letter of 'new z') key(letter);
  assert.equal(focused(), '2');
  chosen('', 'the space chose nothing');
  const row = document.activeElement;
  assert.equal(row.getAttribute('aria-label'), 'New Zealand');
  assert.equal(document.getElementById(row.getAttribute('aria-describedby')).textContent, 'Far');
  await new Promise((resolve) => setTimeout(resolve, 600));
  key(' ');
  chosen('2', 'CONTROL: once the word is over, it chooses');
});

test('typing reads the rows\' words once until they change, and a renamed row is found by its new words (CONTROL: read once)', async () => {
  await fresh('<vera-listbox aria-label="L"><ul><li><label><input type="checkbox" value="1">Apple</label></li><li><label><input type="checkbox" value="2">Banana</label></li></ul></vera-listbox>');
  const second = document.querySelectorAll('li')[1];
  const { get } = Object.getOwnPropertyDescriptor(win.Node.prototype, 'childNodes');
  let reads = 0;
  Object.defineProperty(second, 'childNodes', { configurable: true, get() {
    reads++;
    return get.call(this);
  } });
  try {
    $('li').focus();
    for (const letter of 'bana') key(letter);
    assert.equal(focused(), '2', 'CONTROL: found');
    assert.equal(reads, 1, 'four letters, one reading');
  } finally {
    delete second.childNodes;
  }
  second.querySelector('label').lastChild.textContent = 'Cherry';
  await settle();
  await new Promise((resolve) => setTimeout(resolve, 600));
  $('li').focus();
  key('c');
  assert.equal(focused(), '2', 'the new words');
});

test('required: off the controls and on the element, in step when the page hears input', async () => {
  let host = await fresh(form(radio('a', 'required') + radio('b')));
  let held = validity.get(host);
  assert.equal(held.missing, true);
  assert.ok(held.message.length > 0, 'the browser\'s own words');
  assert.equal(held.anchor === $('li'), true);
  assert.equal($('ul').getAttribute('aria-required'), 'true');
  let seen;
  document.addEventListener('input', () => (seen = validity.get(host).missing), { capture: true, once: true });
  $('li').focus();
  key('ArrowDown');
  assert.equal(seen, false);

  host = await fresh(form(box('a', 'required') + box('b'), 'required-message="Mine"'));
  assert.equal(validity.get(host).message, 'Mine');
  press($$('label')[1]);
  assert.equal(validity.get(host).missing, true, 'that box, not any');
  press($$('label')[0]);
  assert.equal(validity.get(host).missing, false);

  host = await fresh(form(box('a') + box('b'), 'required'));
  assert.equal(validity.get(host).missing, true);
  press($$('label')[1]);
  assert.equal(validity.get(host).missing, false, 'any');
  press($$('label')[1]);
  host.focus();
  assert.equal(focused(), 'b', 'focus on the element goes to the option focus was in');
  $('#out').focus();
  host.focus();
  assert.equal(focused(), 'a', 'from outside, to the first one while none is chosen');

  host = await fresh(form(box('a') + box('b')));
  assert.equal(validity.get(host).missing, false, 'CONTROL');
});

test('a group named on its <li>: the name is on the nested list while served, and back on the <li> after', async () => {
  const host = await fresh(form(`<li aria-label="Mine"><ul>${box('a')}</ul></li>`));
  const inner = $('ul ul');
  const outer = inner.parentElement;
  assert.deepEqual([inner.getAttribute('aria-label'), outer.hasAttribute('aria-label')], ['Mine', false]);
  outer.setAttribute('aria-label', 'Other');
  await settle();
  assert.deepEqual([inner.getAttribute('aria-label'), outer.hasAttribute('aria-label')], ['Other', false], 'the page writes it again');
  quiet();
  host.remove();
  await settle();
  assert.deepEqual([inner.hasAttribute('aria-label'), outer.getAttribute('aria-label')], [false, 'Other']);
});

test('a group whose list has a name of its own keeps that one alone (CONTROL: the <li> names it without)', async () => {
  for (const own of ['', 'aria-label="Own"']) {
    await fresh(form(`<li aria-labelledby="out"><ul ${own}>${box('a')}</ul></li>`));
    const inner = $('ul ul');
    assert.deepEqual([inner.getAttribute('aria-label'), inner.getAttribute('aria-labelledby')], own === '' ? [null, 'out'] : ['Own', null]);
  }
});

test('checkValidity() and reportValidity() read a value a script wrote to checked (CONTROL: the write alone is not heard)', async () => {
  for (const method of ['checkValidity', 'reportValidity']) {
    const host = await fresh(form(`${box('a')}${box('b')}`, 'required'));
    const read = () => [validity.get(host).missing, told()];
    assert.deepEqual(read(), [true, ''], 'CONTROL: nothing chosen');
    $('input[value="b"]').checked = true;
    assert.deepEqual(read(), [true, ''], 'CONTROL: the write alone');
    host[method]();
    assert.deepEqual(read(), [false, 'b'], method);
  }
  quiet();
});

test('a reset is read, in a shadow root too; a canceled one changes nothing', async () => {
  await fresh(form(box('a', 'checked') + box('b')));
  press($$('label')[1]);
  chosen('ab');
  $('form').addEventListener('reset', (event) => event.preventDefault(), { once: true });
  $('form').reset();
  await settle();
  chosen('ab');
  $('form').reset();
  await settle();
  chosen('a');
  await fresh('<div></div>');
  const root = $('div').attachShadow({ mode: 'open' });
  root.innerHTML = form(box('a') + box('b'));
  await settle();
  const first = () => root.querySelector('li').getAttribute('aria-selected');
  press(root.querySelector('label'));
  assert.equal(first(), 'true', 'CONTROL');
  root.querySelector('form').reset();
  await settle();
  assert.equal(first(), 'false');
});

test('a reset the page cancels, as late as the window, keeps the start of a range (CONTROL: one that goes through ends it)', async () => {
  for (const [canceled, expected] of [[true, 'bcd'], [false, 'd']]) {
    await fresh(form(['a', 'b', 'c', 'd'].map((value) => box(value)).join('')));
    press($$('[role="option"]')[1]);
    chosen('b', 'CONTROL: a start');
    if (canceled) win.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    $('form').reset();
    await settle();
    chosen(canceled ? 'b' : '', 'after the reset');
    press($$('[role="option"]')[3], SHIFT);
    chosen(expected, canceled ? 'canceled' : 'CONTROL');
  }
});

test('a removed row that had focus hands it on; one that had not takes none', async () => {
  await fresh(form(box('a') + box('b') + box('c')));
  $$('li')[1].focus();
  $$('li')[1].remove();
  await settle();
  assert.equal(focused(), 'c');
  $$('li')[1].remove();
  await settle();
  assert.equal(focused(), 'a');
  $('#out').focus();
  $('ul').insertAdjacentHTML('beforeend', box('z'));
  await settle();
  $('li').remove();
  await settle();
  assert.equal(document.activeElement.id, 'out');
  /** Focus went to nothing a while ago: the removal did not take it. */
  $('li').focus();
  $('li').blur();
  await settle();
  $('li').remove();
  await settle();
  assert.equal(document.activeElement === document.body, true);
  quiet();
});

test('rows added, disabled and hidden by the page are followed', async () => {
  await fresh(form(box('a')));
  $('ul').innerHTML = box('x') + box('y', 'checked') + box('z');
  await settle();
  assert.ok($$('input').every((input) => input.hidden));
  assert.equal(stop(), 'y');
  $$('input')[1].disabled = true;
  await settle();
  assert.equal($$('li')[1].getAttribute('aria-disabled'), 'true');
  assert.equal(stop(), 'x');
  $$('input')[1].disabled = false;
  await settle();
  assert.equal($$('li')[1].hasAttribute('aria-disabled'), false);
  $('li').hidden = true;
  await settle();
  $$('li')[1].focus();
  key('Home');
  assert.equal(focused(), 'y', 'a filtered row is passed over');
  key('a', CTRL);
  chosen('yz');
  /** A script's write raises no event: read when focus next enters. */
  $('#out').focus();
  $$('input')[2].checked = false;
  $$('li')[1].focus();
  chosen('y');
});

test('disabled on the element disables its controls and takes the Tab stop, and gives both back', async () => {
  const host = await fresh(form(box('a', 'checked') + box('b', 'disabled'), 'disabled'));
  assert.deepEqual(new FormData($('form')).getAll('n'), []);
  assert.equal(stop(), '');
  assert.equal($('ul').getAttribute('aria-disabled'), 'true');
  host.removeAttribute('disabled');
  await settle();
  assert.deepEqual(new FormData($('form')).getAll('n'), ['a'], 'CONTROL');
  assert.deepEqual($$('input').map((input) => input.disabled), [false, true], 'the author\'s own stays');
  assert.equal(stop(), 'a');
  quiet();
});

test('rows with no control: one cancelable event, then one told; a move in the page keeps the choice', async () => {
  const host = await fresh(bare('multiple'));
  const log = [];
  for (const type of ['beforelistboxselect', 'listboxselect']) host.addEventListener(type, ({ detail }) => log.push([type, detail.reason, detail.items.map(valueOf).join('')]));
  press($$('li')[2]);
  assert.deepEqual(log, [['beforelistboxselect', 'pointer', 'ac'], ['listboxselect', 'pointer', 'ac']]);
  assert.equal(told(), 'ac');
  host.addEventListener('beforelistboxselect', (event) => event.preventDefault(), { once: true });
  key(' ');
  assert.equal(told(), 'ac');
  assert.equal(log.length, 3);
  key('a', CTRL);
  assert.equal(log.length, 5, 'a batch is one pair');
  assert.equal(told(), 'abc');
  press($$('li')[0]);
  document.body.append(host);
  await settle();
  assert.equal(told(), 'bc');
  host.setAttribute('selection', 'single');
  await settle();
  $$('li')[2].focus();
  key('Home');
  assert.equal(told(), 'a');
  quiet();
});

test('nothing is heard once the element is gone', async () => {
  const host = await fresh(form(box('a')));
  const row = $('li');
  press(row);
  chosen('a', 'CONTROL: the padding chooses');
  host.remove();
  await settle();
  press(row);
  assert.equal(row.querySelector('input').checked, true);
  assert.equal(row.hasAttribute('aria-selected'), false);
});

test('development says what the markup lacks, once per element, and production nothing', async () => {
  const codes = () => said.map((line) => /\(([a-z-]+)\)$/.exec(line)?.[1] ?? line);
  const expected = [
    ['<vera-listbox></vera-listbox>', ['listbox-no-list']],
    ['<vera-listbox><ul><li>a</li></ul></vera-listbox>', ['listbox-no-label', 'listbox-no-choice']],
    [form(`${box('a')}${radio('b')}<li><ul><li><label><input type="checkbox">c</label><a href="#x">d</a></li></ul></li>`), ['listbox-mixed', 'listbox-interactive', 'listbox-group-no-label']],
    [form(box('a')), []],
  ];
  for (const [markup, wanted] of expected) {
    await fresh(markup);
    assert.deepEqual(codes(), isProduction ? [] : wanted, markup);
  }
});

test('extended: a press alone chooses one, Ctrl toggles, Shift is the range over what Ctrl chose, and the empty space clears; a disabled row keeps its choice', async () => {
  const el = await fresh('<vera-listbox aria-label="L" selection="extended"><ul><li>a</li><li>b</li><li>c</li><li>d</li><li aria-disabled="true" aria-selected="true">e</li></ul></vera-listbox>');
  const said = [];
  el.addEventListener('listboxselect', ({ detail }) => said.push(detail.items.map(valueOf).join('')));
  const row = (index) => $$('li')[index];
  assert.equal($('ul').getAttribute('aria-multiselectable'), 'true');
  press(row(0));
  press(row(1));
  assert.equal(told(), 'be');
  press(row(1));
  assert.deepEqual(said, ['ae', 'be'], 'the one chosen already says nothing');
  press(row(3), CTRL);
  assert.equal(told(), 'bde');
  press(row(2), SHIFT);
  assert.equal(told(), 'bcde');
  press(row(3), SHIFT);
  assert.equal(told(), 'bde', 'shorter');
  press($('ul'), CTRL);
  assert.equal(told(), 'bde', 'CONTROL: with a key held the empty space does nothing');
  press($('ul'));
  assert.equal(told(), 'e');
  row(0).focus();
  key('ArrowDown');
  assert.equal(told(), 'e', 'an arrow chooses nothing');
  key(' ');
  key('ArrowDown');
  key(' ');
  assert.equal(told(), 'bce', 'Space toggles');
  el.addEventListener('beforelistboxselect', (event) => event.preventDefault(), { once: true });
  press(row(0));
  assert.equal(told(), 'bce', 'canceled');
  quiet();
});

test('multiple: a press toggles and the empty space does nothing (CONTROL of extended); with checkboxes extended changes nothing', async () => {
  await fresh(bare('multiple'));
  press($$('li')[1]);
  press($('ul'));
  assert.equal(told(), 'ab');
  await fresh(form(box('a', 'checked') + box('b'), 'selection="extended"'));
  press($$('li')[1]);
  chosen('ab');
  press($('ul'));
  chosen('ab');
});

test('a range with the keys begins at the row focus left, not at the one chosen last', async () => {
  await fresh('<vera-listbox aria-label="L" selection="multiple"><ul><li>a</li><li>b</li><li>c</li><li>d</li></ul></vera-listbox>');
  press($$('li')[0]);
  $$('li')[2].focus();
  key('ArrowDown', SHIFT);
  assert.equal(told(), 'acd', 'b lies between and was not asked for');
  quiet();
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<ul data-vera-listbox>/);
});
