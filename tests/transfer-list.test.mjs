/**
 * **<vera-transfer-list> over the author's two lists**, through its built bundle in jsdom, both builds: an entry for each ticked
 * row, what the form has and in which order, reset, a refused choice, the remove button and focus, the author's template,
 * a disabled row, rows that come and go, what is said, and what is given back. `<vera-listbox>` and
 * `<vera-sortable-list>` around the lists are the browser's rows (`tests/browser/transfer-list.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const warned = [];
console.warn = (...args) => warned.push(String(args[0]));
console.error = (...args) => warned.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

const { flush } = await load('core');
await load('vera-components/transfer-list');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = async () => {
  flush();
  await wait(5);
  flush();
};
const row = (value, name, more = '') => `<li><label><input type="checkbox" name="cols" value="${value}"${more}> ${name}</label></li>`;
const ROWS = row('name', 'Name', ' checked') + row('size', 'Size') + row('date', 'Date');
let host;
let form;
const mount = async (rows = ROWS, { attributes = '', more = '', chosen = '<ol data-vera-part="chosen"></ol>' } = {}) => {
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  document.body.innerHTML = `<form><vera-transfer-list ${attributes}>${more}<ul>${rows}</ul>${chosen}</vera-transfer-list></form>`;
  form = document.querySelector('form');
  host = document.querySelector('vera-transfer-list');
  await settle();
};
const box = (value) => [...host.querySelectorAll('input[type="checkbox"]')].find((each) => each.value === value);
const entries = () => [...host.querySelectorAll('[data-vera-part="chosen"] > li')];
/** An engine fires `formdata` as it makes a form's data; jsdom does not, so it is sent here where it was not heard. */
const dataOf = () => {
  let heard = false;
  const hear = () => {
    heard = true;
  };
  form.addEventListener('formdata', hear, { once: true });
  const made = new win.FormData(form);
  form.removeEventListener('formdata', hear);
  if (!heard) form.dispatchEvent(Object.assign(new win.Event('formdata', { bubbles: true }), { formData: made }));
  return made;
};
const data = () => dataOf().getAll('cols');
const labels = () => entries().map((entry) => entry.querySelector('[data-vera-part="label"]')?.textContent);

test('a ticked row has an entry at the end, an unticked one has none, and the form has each value once, in their order', async () => {
  await mount();
  assert.deepEqual([labels(), data()], [['Name'], ['name']]);
  box('date').click();
  box('size').click();
  assert.deepEqual([labels(), data()], [['Name', 'Date', 'Size'], ['name', 'date', 'size']]);
  /** As a sortable list moves one. */
  entries()[0].parentElement.append(entries()[0]);
  await settle();
  assert.deepEqual(data(), ['date', 'size', 'name']);
  box('size').click();
  assert.deepEqual(data(), ['date', 'name'], 'the others keep their place');
  assert.deepEqual(warned, []);
});

test('it starts in data-place order, those with none after, and a reset goes back to it (CONTROL: a canceled reset does not)', async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B', ' checked data-place="2"') + row('c', 'C', ' checked data-place="1"') + row('d', 'D'));
  assert.deepEqual(data(), ['c', 'b', 'a']);
  entries()[0].parentElement.append(entries()[0]);
  box('d').click();
  const changed = ['b', 'a', 'c', 'd'];
  assert.deepEqual(data(), changed);
  /** On the window, after every listener of the element. */
  const cancel = (event) => event.preventDefault();
  win.addEventListener('reset', cancel);
  form.reset();
  await settle();
  win.removeEventListener('reset', cancel);
  assert.deepEqual(data(), changed, 'CONTROL');
  form.reset();
  await settle();
  assert.deepEqual(data(), ['c', 'b', 'a']);
});

test('what a page enables or ticks and sends at once is in the form (CONTROL: so it is when nothing was off)', async () => {
  for (const off of [false, true]) {
    document.body.innerHTML = '';
    document.body.innerHTML = `<form><fieldset ${off ? 'disabled' : ''}><vera-transfer-list><ul>${row('a', 'A', ' checked data-place="2"')}${row('b', 'B', ' checked data-place="1"')}${row('c', 'C')}</ul><ol data-vera-part="chosen"></ol></vera-transfer-list></fieldset></form>`;
    form = document.querySelector('form');
    host = document.querySelector('vera-transfer-list');
    await settle();
    if (off) assert.deepEqual(data(), [], 'CONTROL: nothing while it is off');
    form.querySelector('fieldset').disabled = false;
    assert.deepEqual(data(), ['b', 'a'], String(off));
    /** "Select all", with no event, and the form is read in the same task. */
    box('c').checked = true;
    assert.deepEqual(data(), ['b', 'a', 'c']);
  }
});

test('the order changes our values alone: other fields, one of the same name too, keep their places, and a file is kept', async () => {
  await mount(row('a', 'A', ' checked data-place="2"') + row('b', 'B', ' checked data-place="1"'));
  form.insertAdjacentHTML('afterbegin', '<input name="cols" value="first"><input name="x" value="1">');
  form.insertAdjacentHTML('beforeend', '<input name="cols" value="last"><input type="file" name="f"><input name="x" value="2">');
  const all = [...dataOf()];
  assert.deepEqual(all.map(([name, value]) => (typeof value === 'string' ? `${name}=${value}` : name)), ['cols=first', 'x=1', 'cols=b', 'cols=a', 'cols=last', 'f', 'x=2']);
});

test('rows that stream in take their data-place until the first choice of the user; after one they come at the end', async () => {
  await mount(row('a', 'A', ' checked data-place="2"'));
  const list = host.querySelector('ul');
  list.insertAdjacentHTML('beforeend', row('b', 'B', ' checked data-place="1"') + row('c', 'C'));
  await settle();
  assert.deepEqual([labels(), data()], [['B', 'A'], ['b', 'a']]);
  box('c').click();
  list.insertAdjacentHTML('beforeend', row('d', 'D', ' checked data-place="0"'));
  await settle();
  assert.deepEqual(data(), ['b', 'a', 'c', 'd']);
});

test('a page that draws its list again, all of it or one entry, keeps the order of the user (CONTROL: it was moved before)', async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B', ' checked') + row('c', 'C', ' checked'));
  const list = entries()[0].parentElement;
  list.append(entries()[0]);
  await settle();
  assert.deepEqual(labels(), ['B', 'C', 'A'], 'CONTROL');
  list.replaceChildren();
  await settle();
  assert.deepEqual([labels(), data()], [['B', 'C', 'A'], ['b', 'c', 'a']]);
  entries()[1].remove();
  await settle();
  assert.deepEqual(labels(), ['B', 'C', 'A'], 'one alone goes back to its place');
});

test('a move and a removal in one task: the move stays', async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B', ' checked') + row('c', 'C', ' checked'));
  const list = entries()[0].parentElement;
  list.prepend(entries()[2]);
  box('b').closest('li').remove();
  await settle();
  assert.deepEqual([labels(), data()], [['C', 'A'], ['c', 'a']]);
});

test('a reset keeps focus in an entry that stays', async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B', ' checked'));
  entries()[0].parentElement.append(entries()[0]);
  const button = entries()[1].querySelector('[data-vera-part="remove"]');
  button.focus();
  form.reset();
  await settle();
  assert.deepEqual([labels(), document.activeElement === button], [['A', 'B'], true]);
});

test('a choice the page refuses changes nothing, by the row and by the remove button (CONTROL: both do it without)', async () => {
  await mount();
  const refuse = (event) => {
    if (event.target.type === 'checkbox') event.preventDefault();
  };
  host.addEventListener('click', refuse);
  box('size').click();
  entries()[0].querySelector('[data-vera-part="remove"]').click();
  await settle();
  assert.deepEqual(data(), ['name']);
  host.removeEventListener('click', refuse);
  box('size').click();
  assert.deepEqual(data(), ['name', 'size'], 'CONTROL');
  entries()[0].querySelector('[data-vera-part="remove"]').click();
  assert.deepEqual([data(), box('name').checked], [['size'], false], 'CONTROL');
});

test('the remove button hands focus to the next entry, to the one before at the end, and to a row when none is left', async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B', ' checked') + row('c', 'C', ' checked'));
  const remove = (at) => entries()[at].querySelector('[data-vera-part="remove"]');
  const press = (at) => {
    remove(at).focus();
    remove(at).click();
  };
  press(0);
  assert.equal(document.activeElement === remove(0) && labels()[0] === 'B', true, 'the next');
  press(1);
  assert.equal(document.activeElement === remove(0) && labels()[0] === 'B', true, 'the one before');
  press(0);
  assert.equal(document.activeElement === box('a'), true, 'a row');
});

test("the author's template makes the entries; one that holds no <li> is warned about and not used", async () => {
  const own = (inner) => `<template data-vera-part="entry">${inner}</template>`;
  await mount(ROWS, { more: own('<li class="mine"><b data-vera-part="label"></b><button type="button" data-vera-part="remove" aria-label="Drop {item}">x</button></li>') });
  assert.deepEqual([entries()[0].className, labels(), entries()[0].querySelector('button').getAttribute('aria-label')], ['mine', ['Name'], 'Drop Name']);
  assert.deepEqual(warned, []);
  await mount(ROWS, { more: own('<p>no</p>') });
  assert.equal(labels()[0], 'Name');
  assert.equal(warned.filter((text) => text.includes('transfer-list-entry')).length, isProduction ? 0 : 1);
});

test("an entry's name is the row's label without its description, or its data-vera-label", async () => {
  await mount(
    '<li id="size"><label><input type="checkbox" name="cols" value="a" checked> Size <small data-vera-part="description">in bytes</small></label></li>' +
      '<li data-vera-label="Short"><label><input type="checkbox" name="cols" value="b" checked> A long one</label></li>',
    { chosen: '<x-sort><ol data-vera-part="chosen"></ol></x-sort>' },
  );
  assert.deepEqual(labels(), ['Size', 'Short']);
  const buttons = () => [...entries()[0].querySelectorAll('button')].map((button) => button.getAttribute('aria-label'));
  assert.deepEqual(buttons(), ['Move Size', 'Remove Size']);
  host.querySelector('#size label').childNodes[1].data = ' Tamaño ';
  await settle();
  assert.deepEqual([labels()[0], buttons()], ['Tamaño', ['Move Tamaño', 'Remove Tamaño']], 'a name that changes is followed');
  await mount();
  assert.equal(entries()[0].querySelector('[data-vera-part="handle"]'), null, 'no handle where nothing around the list sorts');
});

test('a ticked row that is disabled keeps its entry, submits nothing and cannot be taken away; enabled again it does both', async () => {
  await mount(row('a', 'A', ' checked disabled') + row('b', 'B', ' checked'));
  assert.deepEqual([labels(), data(), entries()[0].querySelector('[data-vera-part="remove"]').disabled], [['A', 'B'], ['b'], true]);
  box('a').disabled = false;
  await settle();
  assert.deepEqual([data(), entries()[0].querySelector('[data-vera-part="remove"]').disabled], [['a', 'b'], false]);
});

test('rows that come, go and change are followed; a checked a script writes is read when focus enters', async () => {
  await mount();
  const list = host.querySelector('ul');
  list.insertAdjacentHTML('beforeend', row('new', 'New', ' checked'));
  await settle();
  assert.deepEqual(data(), ['name', 'new']);
  box('name').closest('li').remove();
  await settle();
  assert.deepEqual([labels(), data()], [['New'], ['new']]);
  box('new').setAttribute('value', 'newer');
  box('newer').setAttribute('name', 'other');
  await settle();
  assert.deepEqual([data(), dataOf().getAll('other')], [[], ['newer']]);
  box('size').checked = true;
  box('size').dispatchEvent(new win.Event('focusin', { bubbles: true }));
  assert.deepEqual(labels(), ['Size', 'New'], 'by the rows, since the user has chosen nothing yet');
});

test('a choice is one pass, and a focus that finds nothing changed is none (CONTROL: a checked a script wrote is read at focus)', async () => {
  await mount();
  /** `sync` asks for the note once a pass. */
  const own = host.querySelector.bind(host);
  let passes = 0;
  host.querySelector = (selector) => {
    if (selector === '[data-vera-part="empty"]') passes++;
    return own(selector);
  };
  try {
    box('size').click();
    await settle();
    assert.equal(passes, 1, 'a click: its own writes make no second pass');
    passes = 0;
    box('size').dispatchEvent(new win.Event('focusin', { bubbles: true }));
    await settle();
    assert.equal(passes, 0, 'a focus with nothing to read');
    box('date').checked = true;
    box('date').dispatchEvent(new win.Event('focusin', { bubbles: true }));
    await settle();
    assert.equal(passes, 1, 'CONTROL');
    assert.deepEqual(labels(), ['Name', 'Size', 'Date'], 'CONTROL: read');
  } finally {
    delete host.querySelector;
  }
});

test('a checkbox outside a row is the page\'s, and the note is hidden while something is chosen', async () => {
  await mount(ROWS, { more: '<input type="checkbox" name="all" checked>', chosen: '<ol data-vera-part="chosen"></ol><p data-vera-part="empty">None</p>' });
  const note = host.querySelector('p');
  assert.deepEqual([entries().length, host.querySelector('input').name, note.hidden], [1, 'all', true]);
  box('name').click();
  assert.deepEqual([entries().length, note.hidden], [0, false]);
});

test('the count is said when a row is ticked and when it is taken away; a reset and an empty message say nothing', async () => {
  await mount();
  /** The region is made at the first message and filled a moment later. */
  const said = () => [...document.querySelectorAll('[aria-live]')].map((region) => region.textContent).join(' ');
  const heard = async (text) => {
    for (let i = 0; i < 100 && !said().includes(text); i++) await wait(20);
    return said().includes(text);
  };
  box('size').click();
  assert.equal(await heard('Size added, 2 chosen'), true, said());
  box('name').click();
  assert.equal(await heard('Name removed, 1 chosen'), true, said());
  host.setAttribute('added-message', '');
  box('date').click();
  await wait(300);
  assert.equal(said().includes('Date added'), false);
});

test('the count is said in the page\'s numerals (CONTROL: English above)', async () => {
  await mount(ROWS, { attributes: 'lang="ar-EG"' });
  const two = new Intl.NumberFormat('ar-EG').format(2);
  assert.notEqual(two, '2', 'CONTROL: this Node has the numerals');
  const said = () => [...document.querySelectorAll('[aria-live]')].map((region) => region.textContent).join(' ');
  box('size').click();
  for (let i = 0; i < 100 && !said().includes('Size added'); i++) await wait(20);
  assert.ok(said().includes(`Size added, ${two} chosen`), said());
});

test('when the element goes, the names are back, the entries are gone and the form has the checkboxes again', async () => {
  await mount(ROWS, { chosen: '<ol data-vera-part="chosen"></ol><p data-vera-part="empty">None</p>' });
  assert.equal(host.querySelectorAll('ol > li').length, 1, 'CONTROL');
  const inside = host;
  inside.remove();
  await settle();
  assert.equal(inside.hasAttribute('data-vera-transfer-list'), false);
  assert.deepEqual([...inside.querySelectorAll('input')].map((input) => [input.type, input.name]), [['checkbox', 'cols'], ['checkbox', 'cols'], ['checkbox', 'cols']]);
  assert.deepEqual([inside.querySelectorAll('ol > li').length, inside.querySelector('p').hidden], [0, false]);
  form.append(inside);
  await settle();
  assert.deepEqual(data(), ['name'], 'and served again');
});

test('development says what is missing (production is silent)', async () => {
  await mount(ROWS, { chosen: '' });
  assert.equal(warned.filter((text) => text.includes('transfer-list-no-list')).length, isProduction ? 0 : 1);
  await mount('<li>None</li>');
  assert.equal(warned.filter((text) => text.includes('transfer-list-no-rows')).length, isProduction ? 0 : 1);
});

const SEARCHED = row('name', 'Name', ' checked') + row('size', 'Size') + row('date', 'Fécha') + '<li hidden><label><input type="checkbox" name="cols" value="gone"> Gone</label></li>';
const ALL = '<input type="search" data-vera-part="search"><button type="button" data-vera-part="choose-all" hidden>All</button><button type="button" data-vera-part="remove-all" hidden>None</button>';
const said = () => [...document.querySelectorAll('[aria-live]')].map((region) => region.textContent).join(' ');
const heard = async (text) => {
  for (let i = 0; i < 100 && !said().includes(text); i++) await wait(20);
  return said().includes(text);
};
const shown = () => [...host.querySelectorAll('ul > li')].filter((each) => !each.hidden).map((each) => each.querySelector('input').value);
const search = (text) => {
  const field = host.querySelector('[data-vera-part="search"]');
  field.value = text;
  field.dispatchEvent(new win.Event('input', { bubbles: true }));
};

test('a search hides the rows whose name does not hold it, case and accents aside, says how many show, and keeps a row the page hid (CONTROL: cleared, all show)', async () => {
  await mount(SEARCHED, { more: ALL });
  assert.deepEqual(shown(), ['name', 'size', 'date'], 'CONTROL: the page hid one');
  search('FECH');
  assert.deepEqual(shown(), ['date']);
  search('ha fé');
  assert.deepEqual(shown(), ['date'], 'each word, in any order');
  assert.equal(await heard('1 found'), true, said());
  search('');
  assert.deepEqual(shown(), ['name', 'size', 'date'], 'cleared');
  const enter = new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  host.querySelector('[data-vera-part="search"]').dispatchEvent(enter);
  assert.equal(enter.defaultPrevented, true, 'Enter in it sends nothing');
});

test('choose-all ticks what shows and is not disabled, each by its own click, in one message; remove-all unticks the rest; each is off with nothing to do', async () => {
  await mount(SEARCHED + row('off', 'Off', ' disabled'), { more: ALL });
  const [all, none] = ['choose-all', 'remove-all'].map((name) => host.querySelector(`[data-vera-part="${name}"]`));
  assert.deepEqual([all.hidden, none.hidden], [false, false], 'the script shows them');
  const changes = [];
  host.addEventListener('change', (event) => changes.push(event.target.value));
  /** The page refuses one. */
  const refuse = (event) => {
    if (event.target.value === 'date') event.preventDefault();
  };
  host.addEventListener('click', refuse);
  all.click();
  host.removeEventListener('click', refuse);
  await settle();
  assert.deepEqual(data(), ['name', 'size'], 'the hidden, the disabled and the refused are not ticked');
  assert.deepEqual(changes, ['size']);
  assert.equal(await heard('All added, 2 chosen'), true, said());
  search('size');
  assert.equal(all.getAttribute('aria-disabled'), 'true', 'nothing that shows is left to tick');
  none.click();
  await settle();
  assert.deepEqual([data(), entries().length], [[], 0], 'remove-all takes the hidden one too');
  assert.equal(none.getAttribute('aria-disabled'), 'true');
  assert.equal(await heard('All removed'), true, said());
  document.body.innerHTML = '';
  await settle();
  assert.deepEqual([all.hidden, all.hasAttribute('aria-disabled')], [true, false], 'the buttons given back');
  assert.deepEqual(shown(), ['name', 'size', 'date', 'off'], "the rows the search hid are shown, the page's own stays hidden");
});

const held = (value) => box(value).getAttribute('aria-disabled');
const press = (value) => {
  box(value).click();
  return box(value).checked;
};
const NOTE = '<p data-vera-part="limit" hidden>No more</p>';

test('at max the other rows cannot be ticked, are aria-disabled and say why; one taken away frees them (CONTROL: without max all are ticked)', async () => {
  await mount();
  assert.deepEqual([press('size'), press('date'), held('name')], [true, true, null], 'CONTROL');
  await mount(ROWS, { attributes: 'max="2"', more: NOTE });
  const note = host.querySelector('[data-vera-part="limit"]');
  assert.deepEqual([held('size'), held('date'), note.hidden], [null, null, true], 'below it');
  const changes = [];
  host.addEventListener('change', (event) => changes.push(event.target.value));
  assert.equal(press('size'), true, 'the last one there is room for');
  assert.equal(await heard('No more than 2 can be chosen'), true, said());
  assert.deepEqual([held('name'), held('size'), held('date'), note.hidden], [null, null, 'true', false]);
  document.querySelectorAll('[aria-live]').forEach((region) => region.replaceChildren());
  assert.equal(press('date'), false);
  assert.equal(box('date').disabled, false, 'it stays reachable');
  assert.deepEqual([data(), labels(), changes], [['name', 'size'], ['Name', 'Size'], ['size']], 'nothing came of it');
  assert.equal(await heard('No more than 2 can be chosen'), true, said());
  entries()[0].querySelector('[data-vera-part="remove"]').click();
  assert.deepEqual([held('date'), note.hidden], [null, true]);
  assert.equal(press('date'), true);
  assert.deepEqual(data(), ['size', 'date']);
});

test('what is served or set by a script past max is not cut, and nothing more is ticked until there is room', async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B', ' checked') + row('c', 'C') + row('d', 'D'), { attributes: 'max="1"' });
  assert.deepEqual([data(), held('c')], [['a', 'b'], 'true']);
  box('c').checked = true;
  assert.deepEqual(data(), ['a', 'b', 'c'], 'a script');
  assert.equal(press('d'), false);
  assert.equal(press('a'), false, 'one can be taken away');
  assert.equal(press('a'), false, 'and there is still no room to put it back');
  press('b');
  press('c');
  assert.deepEqual([press('d'), data()], [true, ['d']]);
});

test("a checked a script wrote counts before it has an entry, and the page's own disabled and aria-disabled come back as they were", async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B') + row('c', 'C', ' disabled') + row('d', 'D', ' aria-disabled="true"') + row('e', 'E'), { attributes: 'max="2"' });
  box('b').checked = true;
  assert.equal(press('e'), false, 'counted from the checkboxes');
  assert.deepEqual(data(), ['a', 'b']);
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map(held), [null, null, 'true', 'true', 'true'], 'CONTROL: held back');
  host.removeAttribute('max');
  await settle();
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map(held), [null, null, null, 'true', null], 'max gone');
  assert.deepEqual([box('c').disabled, box('e').disabled], [true, false]);
  host.setAttribute('max', '2');
  await settle();
  assert.equal(held('e'), 'true', 'max set later');
  const inside = host;
  const freed = box('e');
  inside.remove();
  await settle();
  assert.equal(freed.hasAttribute('aria-disabled'), false, 'the element gone');
});

test('choose-all ticks until max and says so, a row the page refuses taking no room; at max the button is off (CONTROL: with room for all, all are added)', async () => {
  const rows = row('a', 'A') + row('b', 'B') + row('c', 'C') + row('d', 'D');
  await mount(rows, { attributes: 'max="4"', more: ALL });
  const all = () => host.querySelector('[data-vera-part="choose-all"]');
  all().click();
  assert.deepEqual(data(), ['a', 'b', 'c', 'd'], 'CONTROL');
  assert.equal(await heard('All added, 4 chosen'), true, said());
  await mount(rows, { attributes: 'max="2"', more: ALL });
  document.querySelectorAll('[aria-live]').forEach((region) => region.replaceChildren());
  host.addEventListener('click', (event) => {
    if (event.target.value === 'a') event.preventDefault();
  });
  assert.equal(all().getAttribute('aria-disabled'), null, 'CONTROL');
  all().click();
  assert.deepEqual([data(), all().getAttribute('aria-disabled')], [['b', 'c'], 'true']);
  assert.equal(await heard('No more than 2 can be chosen'), true, said());
  assert.equal(said().includes('All added'), false);
});

const find = (text) => {
  const field = host.querySelector('[data-vera-part="search-chosen"]');
  field.value = text;
  field.dispatchEvent(new win.Event('input', { bubbles: true }));
  return field;
};
const showing = () => entries().filter((each) => !each.hidden).map((each) => each.querySelector('[data-vera-part="label"]').textContent);
const CHOSEN = row('name', 'Name', ' checked') + row('size', 'Size', ' checked') + row('date', 'Fécha', ' checked') + row('kind', 'Kind');
const FIND = '<input type="search" data-vera-part="search-chosen">';

test('a search of the chosen hides entries and leaves their order, the form and the rows alone; one ticked meanwhile is searched too (CONTROL: cleared, all show)', async () => {
  await mount(CHOSEN, { more: ALL + FIND });
  const field = find('FECH');
  assert.deepEqual([showing(), data(), shown()], [['Fécha'], ['name', 'size', 'date'], ['name', 'size', 'date', 'kind']]);
  assert.equal(await heard('1 found'), true, said());
  box('kind').click();
  assert.deepEqual([showing(), data()], [['Fécha'], ['name', 'size', 'date', 'kind']]);
  search('size');
  assert.deepEqual([showing(), shown()], [['Fécha'], ['size']], 'the two are apart');
  const enter = new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  field.dispatchEvent(enter);
  assert.equal(enter.defaultPrevented, true, 'Enter in it sends nothing');
  find('');
  assert.deepEqual(showing(), ['Name', 'Size', 'Fécha', 'Kind'], 'CONTROL');
});

test('an entry moved while others are hidden keeps them in place, and one taken away hands focus past them, then to the search', async () => {
  await mount(row('a', 'Red one', ' checked') + row('b', 'Blue', ' checked') + row('c', 'Red two', ' checked') + row('d', 'Green', ' checked'), { more: FIND });
  const field = find('red');
  const [a, , c] = entries();
  /** As a sortable list moves one: right after the shown entry it passes. */
  c.after(a);
  await settle();
  assert.deepEqual([data(), showing()], [['b', 'c', 'a', 'd'], ['Red two', 'Red one']]);
  const remove = (entry) => entry.querySelector('[data-vera-part="remove"]');
  remove(a).focus();
  remove(a).click();
  assert.equal(document.activeElement === remove(c), true, 'not the hidden one after it');
  remove(c).click();
  assert.equal(document.activeElement === field, true, 'none that shows is left');
  assert.deepEqual(data(), ['b', 'd']);
});

test('a reset that empties a search, or its field taken away, shows everything again (CONTROL: it was hidden)', async () => {
  for (const act of [() => form.reset(), () => host.querySelectorAll('input[type="search"]').forEach((each) => each.remove())]) {
    await mount(CHOSEN, { more: ALL + FIND });
    find('size');
    search('size');
    assert.deepEqual([showing(), shown()], [['Size'], ['size']], 'CONTROL');
    act();
    await settle();
    assert.deepEqual([showing(), shown()], [['Name', 'Size', 'Fécha'], ['name', 'size', 'date', 'kind']]);
  }
});
