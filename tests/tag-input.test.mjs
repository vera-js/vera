/**
 * **<vera-tag-input> over the author's checkboxes and text input**, through its real bundle in jsdom: what the form holds,
 * adding by Enter, separator and paste, what is refused and why, removing and where focus goes, reset, read-only and
 * disabled, and its listeners gone with the element. Real keys, composition and the accessibility tree are the engines'
 * rows (`tests/browser/tag-input.test.js`). Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => said.push(String(error.stack ?? error)));
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(tag-input-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'InputEvent', 'MutationObserver', 'FormData'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { flush } = await load('core');
await load('vera-components/tag-input');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
};
const box = (value, rest = 'checked') => `<li><label><input type="checkbox" name="t" value="${value}" ${rest}> ${value}</label></li>`;
const mount = async (attributes = '', entry = 'name="t"', inner = box('css') + box('html')) => {
  const form = doc.createElement('form');
  form.innerHTML = `<vera-tag-input ${attributes}><fieldset><legend>T</legend><ul data-vera-part="list">${inner}</ul><label>Add <input id="entry" ${entry}></label></fieldset></vera-tag-input>`;
  doc.body.append(form);
  await settle();
  return form.firstElementChild;
};
const done = (el) => el.closest('form').remove();
const entry = (el) => el.querySelector('#entry');
/** The checked boxes, in order: what the form holds. */
const held = (el) => [...el.querySelectorAll('[type="checkbox"]:checked')].map((node) => node.value);
const buttons = (el) => [...el.querySelectorAll('[data-vera-part="remove"]:not([hidden])')];
const key = (target, name, init = {}) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
const enter = (el, text, init) => {
  entry(el).value = text;
  return key(entry(el), 'Enter', init);
};
const type = (el, text, data, init = {}) => {
  entry(el).value = text;
  entry(el).dispatchEvent(new InputEvent('input', { data, bubbles: true, ...init }));
};
const paste = (el, text) => {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  event.clipboardData = { getData: () => text };
  entry(el).dispatchEvent(event);
  return event;
};
const refusal = (el) => el.querySelector('[data-vera-part="refusal"]:not([hidden])')?.textContent ?? '';
const focused = () => doc.activeElement.getAttribute('aria-label') ?? doc.activeElement.id;
const changes = (el) => {
  const log = [];
  el.addEventListener('taginputchange', ({ detail }) => log.push([detail.reason, detail.added, detail.removed, detail.tags]));
  return log;
};

test('Enter with text adds a checkbox and submits nothing; with none it is the form\'s; during composition it is nobody\'s', async () => {
  const el = await mount();
  const log = changes(el);
  const fired = [];
  el.addEventListener('change', (event) => fired.push(event.target.value));
  assert.equal(enter(el, '  js  ').defaultPrevented, true);
  assert.deepEqual(held(el), ['css', 'html', 'js']);
  assert.deepEqual(new FormData(el.closest('form')).getAll('t').filter((value) => value !== ''), ['css', 'html', 'js']);
  assert.equal(entry(el).value, '');
  assert.deepEqual(log, [['enter', ['js'], [], ['css', 'html', 'js']]]);
  assert.deepEqual(fired, ['js']);
  assert.equal(key(entry(el), 'Enter').defaultPrevented, false, 'empty');
  assert.equal(enter(el, 'x', { isComposing: true }).defaultPrevented, false);
  assert.equal(enter(el, 'x', { keyCode: 229 }).defaultPrevented, false);
  assert.equal(enter(el, 'x', { shiftKey: true }).defaultPrevented, true, 'shift submits too, natively');
  assert.deepEqual(held(el), ['css', 'html', 'js', 'x']);
  assert.deepEqual(said.splice(0), []);
  done(el);
});

test('a typed separator ends a tag and what follows stays; composing it does not, its end does', async () => {
  const el = await mount();
  type(el, 'a,', ',', { isComposing: true });
  assert.deepEqual(held(el), ['css', 'html']);
  entry(el).dispatchEvent(Object.assign(new Event('compositionend', { bubbles: true }), { data: ',' }));
  assert.deepEqual(held(el), ['css', 'html', 'a']);
  type(el, 'b,c', ',');
  assert.deepEqual([held(el).at(-1), entry(el).value], ['b', 'c']);
  el.setAttribute('separators', ';');
  type(el, 'd,', ',');
  assert.equal(entry(el).value, 'd,', 'a comma is text when it is not a separator');
  done(el);
});

test('a paste of many adds each, once announced and once told; a paste of one is the platform\'s', async () => {
  /** The rows before this one have been heard, and their messages go. */
  await new Promise((resolve) => setTimeout(resolve, 150));
  for (const live of doc.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
  const el = await mount();
  const log = changes(el);
  assert.equal(paste(el, 'one').defaultPrevented, false);
  assert.equal(paste(el, 'a, b\nc,,CSS').defaultPrevented, true);
  assert.deepEqual(held(el), ['css', 'html', 'a', 'b', 'c']);
  assert.equal(log.length, 1);
  assert.deepEqual([entry(el).value, refusal(el)], ['CSS', 'CSS is already there'], 'what is refused stays to be mended');
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.deepEqual([...doc.querySelectorAll('[data-vera-announce] div')].map((node) => node.textContent), ['3 added. CSS is already there']);
  done(el);
});

test('a tag shorter than the input\'s minlength is refused (CONTROL: one as long is added)', async () => {
  const el = await mount('', 'name="t" minlength="3"');
  enter(el, 'ab');
  assert.deepEqual([held(el), refusal(el)], [['css', 'html'], 'ab is too short']);
  enter(el, 'abc');
  assert.deepEqual([held(el), refusal(el)], [['css', 'html', 'abc'], ''], 'CONTROL');
  done(el);
});

test('refused: a duplicate, one over max, one the input\'s pattern refuses, one a listener refuses in its words; the form is held until it is edited', async () => {
  const el = await mount('max="3"', 'name="t" pattern="[a-z]+"');
  enter(el, 'Css');
  assert.equal(refusal(el), 'Css is already there');
  assert.equal(entry(el).validationMessage, 'Css is already there');
  type(el, 'Cs', null);
  assert.deepEqual([refusal(el), entry(el).validity.customError], ['', false], 'edited');
  enter(el, '123');
  assert.notEqual(refusal(el), '');
  el.addEventListener('beforetaginputadd', (event) => ((event.detail.message = 'not a topic'), event.preventDefault()), { once: true });
  enter(el, 'no');
  assert.equal(refusal(el), 'not a topic');
  enter(el, 'js');
  assert.deepEqual(held(el), ['css', 'html', 'js'], 'CONTROL');
  enter(el, 'more');
  assert.equal(refusal(el), 'No more can be added: the most is 3');
  done(el);
  const twice = await mount('duplicates');
  enter(twice, 'css');
  assert.deepEqual(held(twice), ['css', 'html', 'css']);
  done(twice);
});

test('a message the page set on the input stays through an add, and required is met by one tag', async () => {
  const el = await mount('required', 'name="t"', '');
  assert.equal(entry(el).validationMessage, 'Add at least one');
  enter(el, 'a');
  assert.equal(entry(el).validity.valid, true);
  entry(el).setCustomValidity('mine');
  enter(el, 'b');
  assert.deepEqual([held(el), entry(el).validationMessage], [['a', 'b'], 'mine']);
  done(el);
});

test('a removed button: focus next, then back, then the input; canceled, nothing; a press on the words removes nothing', async () => {
  const el = await mount('', 'name="t"', box('a') + box('b') + box('c'));
  el.querySelector('label').click();
  assert.deepEqual(held(el), ['a', 'b', 'c'], 'the words');
  el.addEventListener('beforetaginputremove', (event) => event.preventDefault(), { once: true });
  buttons(el)[1].click();
  assert.deepEqual(held(el), ['a', 'b', 'c'], 'canceled');
  buttons(el)[1].click();
  assert.deepEqual([held(el), focused()], [['a', 'c'], 'Remove c']);
  buttons(el)[1].click();
  assert.equal(focused(), 'Remove a');
  buttons(el)[0].click();
  assert.deepEqual([held(el), focused()], [[], 'entry']);
  done(el);
});

test('Backspace takes two steps and a held one removes nothing; the arrows go between the tags and the input, right to left too', async () => {
  const el = await mount();
  entry(el).focus();
  key(entry(el), 'Backspace', { repeat: true });
  assert.equal(focused(), 'entry', 'held');
  key(entry(el), 'Backspace');
  assert.deepEqual([focused(), held(el)], ['Remove html', ['css', 'html']], 'the first step');
  key(doc.activeElement, 'Backspace', { repeat: true });
  assert.deepEqual(held(el), ['css', 'html']);
  key(doc.activeElement, 'ArrowLeft');
  assert.equal(focused(), 'Remove css');
  key(doc.activeElement, 'ArrowRight');
  key(doc.activeElement, 'ArrowRight');
  assert.equal(focused(), 'entry', 'past the last');
  key(entry(el), 'ArrowLeft');
  assert.equal(focused(), 'Remove html');
  key(doc.activeElement, 'Backspace');
  assert.deepEqual([focused(), held(el)], ['Remove css', ['css']], 'the second step');
  el.setAttribute('dir', 'rtl');
  key(doc.activeElement, 'ArrowLeft');
  assert.equal(focused(), 'entry', 'right to left');
  entry(el).value = 'x';
  entry(el).setSelectionRange(1, 1);
  assert.equal(key(entry(el), 'Backspace').defaultPrevented, false, 'text is the input\'s');
  done(el);
});

test('one tab stop for the tags, and the input keeps its own', async () => {
  const el = await mount();
  assert.deepEqual(buttons(el).map((node) => node.tabIndex), [0, -1]);
  assert.equal(entry(el).hasAttribute('tabindex'), false);
  done(el);
});

test("the author's list says it is one while its bullets are gone, and is as written after (CONTROL: a role of the author's is kept)", async () => {
  for (const role of [null, 'group']) {
    const form = doc.createElement('form');
    form.innerHTML = `<vera-tag-input><ul data-vera-part="list"${role === null ? '' : ` role="${role}"`}>${box('css')}</ul><label>Add <input name="t"></label></vera-tag-input>`;
    doc.body.append(form);
    await settle();
    const list = form.querySelector('ul');
    assert.equal(list.getAttribute('role'), role ?? 'list');
    form.firstElementChild.remove();
    await settle();
    assert.equal(list.getAttribute('role'), role);
    form.remove();
  }
});

test('a reset and then a disconnect leave the plain list: no button comes back (CONTROL: they were there)', async () => {
  const el = await mount();
  const form = el.closest('form');
  assert.equal(buttons(el).length, 2, 'CONTROL');
  form.reset();
  form.reset();
  el.remove();
  await settle();
  assert.equal(el.querySelectorAll('[data-vera-part="remove"]').length, 0);
  assert.equal(el.querySelectorAll('[type="checkbox"][hidden]').length, 0);
  form.remove();
});

test('two resets, a disconnect and a return before their tasks leave each tag one button (CONTROL: the return alone does)', async () => {
  for (const resets of [0, 2]) {
    const el = await mount();
    const form = el.closest('form');
    for (let i = 0; i < resets; i++) form.reset();
    el.remove();
    for (let i = 0; i < 5; i++) await flush();
    assert.equal(el.querySelectorAll('[data-vera-part="remove"]').length, 0, 'CONTROL: it was taken down');
    form.append(el);
    await settle();
    assert.equal(el.querySelectorAll('[data-vera-part="remove"]').length, 2, resets ? 'after two resets' : 'CONTROL');
    form.remove();
  }
});

test('a reset the page cancels keeps the refusal, on the form or as late as the window (CONTROL: one that goes through clears it)', async () => {
  const el = await mount();
  const form = el.closest('form');
  const refused = () => entry(el).validationMessage !== '';
  enter(el, 'css');
  assert.equal(refused(), true, 'CONTROL: a tag already there is refused');
  for (const at of [form, dom.window]) {
    at.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    form.reset();
    await settle();
    assert.equal(refused(), true, at === form ? 'canceled on the form' : 'canceled on the window');
  }
  form.reset();
  await settle();
  assert.equal(refused(), false, 'CONTROL');
  done(el);
});

test('a reset canceled as late as the window, after one that went through, leaves that one read (CONTROL: canceled alone, the refusal stays)', async () => {
  const el = await mount();
  const form = el.closest('form');
  for (const [first, text] of [[false, 'css is already there'], [true, '']]) {
    enter(el, 'css');
    assert.equal(refusal(el), 'css is already there');
    if (first) form.reset();
    dom.window.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    form.reset();
    await settle();
    assert.equal(refusal(el), text, first ? 'after one that went through' : 'CONTROL');
  }
  done(el);
});

test('reset brings back a served tag and takes out an added one, told once', async () => {
  const el = await mount();
  buttons(el)[0].click();
  enter(el, 'js');
  assert.deepEqual(held(el), ['html', 'js'], 'CONTROL');
  const log = changes(el);
  el.closest('form').reset();
  await settle();
  assert.deepEqual(held(el), ['css', 'html']);
  assert.equal(el.querySelectorAll('li').length, 2);
  assert.equal(buttons(el).length, 2);
  assert.deepEqual(log, [['reset', ['css'], ['js'], ['css', 'html']]]);
  done(el);
});

test('read-only and disabled: no tag is added or removed; a disabled checkbox stays (CONTROL: one beside it goes)', async () => {
  const el = await mount('', 'name="t" readonly');
  assert.equal(buttons(el).length, 0);
  enter(el, 'x');
  assert.deepEqual(held(el), ['css', 'html']);
  entry(el).readOnly = false;
  await settle();
  el.querySelector('fieldset').disabled = true;
  enter(el, 'x');
  buttons(el)[0].click();
  assert.deepEqual(held(el), ['css', 'html']);
  done(el);
  const locked = await mount('', 'name="t"', box('a', 'checked disabled') + box('b'));
  assert.deepEqual(buttons(locked).map((node) => node.disabled), [true, false]);
  buttons(locked)[1].click();
  assert.deepEqual(held(locked), ['a']);
  done(locked);
});

test('an empty input is left out of the form\'s data; a typed one is in it; another checkbox in the host is no tag', async () => {
  const el = await mount();
  el.querySelector('fieldset').insertAdjacentHTML('beforeend', '<label><input type="checkbox" id="other" checked> Notify me</label>');
  await settle();
  assert.equal(doc.getElementById('other').hidden, false);
  /** The event itself: jsdom's FormData constructor fires none. */
  const data = new FormData(el.closest('form'));
  const tell = () => el.closest('form').dispatchEvent(Object.assign(new Event('formdata', { bubbles: true }), { formData: data }));
  assert.deepEqual(data.getAll('t'), ['css', 'html', ''], 'CONTROL');
  tell();
  assert.deepEqual(data.getAll('t'), ['css', 'html']);
  done(el);
});

test('another control of the same name keeps its empty value and its place in the data (CONTROL: the field\'s own goes)', async () => {
  const el = await mount();
  el.closest('form').insertAdjacentHTML('afterbegin', '<input name="t" value=""><input name="u" value="1">');
  const data = new FormData(el.closest('form'));
  assert.deepEqual(data.getAll('t'), ['', 'css', 'html', ''], 'CONTROL');
  el.closest('form').dispatchEvent(Object.assign(new Event('formdata', { bubbles: true }), { formData: data }));
  assert.deepEqual([...data], [['t', ''], ['u', '1'], ['t', 'css'], ['t', 'html']]);
  done(el);
});

test('a tag that goes, or a served one that comes back, is a click on its checkbox, which React hears; a page that prevents it keeps the tag', async () => {
  const el = await mount();
  const clicked = [];
  el.addEventListener('click', (event) => event.target.type === 'checkbox' && clicked.push([event.target.value, event.target.checked]));
  buttons(el)[0].click();
  assert.deepEqual([held(el), clicked], [['html'], [['css', false]]]);
  enter(el, 'css');
  assert.deepEqual([held(el), clicked.at(-1)], [['css', 'html'], ['css', true]]);
  const keep = (event) => event.target.type === 'checkbox' && event.preventDefault();
  el.addEventListener('click', keep);
  buttons(el)[0].click();
  assert.deepEqual(held(el), ['css', 'html'], 'prevented');
  el.removeEventListener('click', keep);
  buttons(el)[0].click();
  assert.deepEqual(held(el), ['html'], 'CONTROL');
  done(el);
});

test('a page that takes the element out inside our own events leaves a plain list and no error (CONTROL: the listener ran)', async () => {
  const errors = [];
  dom.window.addEventListener('error', (event) => errors.push(event.message));
  for (const type of ['beforetaginputadd', 'taginputchange', 'change', 'beforetaginputremove']) {
    const el = await mount();
    const form = el.closest('form');
    let ran = 0;
    el.addEventListener(type, () => {
      ran++;
      el.remove();
      flush();
    });
    if (type === 'beforetaginputremove') buttons(el)[0].click();
    else enter(el, 'new, more');
    await settle();
    assert.equal(ran, 1, `${type}, CONTROL`);
    assert.equal(el.querySelectorAll('[data-vera-part="remove"]').length, 0, `${type}: no button comes back`);
    assert.deepEqual(errors, [], type);
    form.remove();
  }
});

test('a new tag goes at the end; a served one removed and typed again comes back in its own place, as the README says', async () => {
  const el = await mount();
  buttons(el)[0].click();
  assert.deepEqual(held(el), ['html'], 'CONTROL: css removed');
  enter(el, 'js');
  assert.deepEqual(held(el), ['html', 'js'], 'a new tag at the end');
  enter(el, 'css');
  assert.deepEqual(held(el), ['css', 'html', 'js'], 'the served one in its own place');
  done(el);
});

test('development says what is missing; production says nothing', async () => {
  for (const [markup, code] of [
    ['<vera-tag-input></vera-tag-input>', 'tag-input-no-input'],
    ['<vera-tag-input><input name="t"></vera-tag-input>', 'tag-input-unnamed'],
    ['<vera-tag-input><label>T <input></label></vera-tag-input>', 'tag-input-no-name'],
  ]) {
    said.length = 0;
    const holder = doc.createElement('div');
    holder.innerHTML = markup;
    doc.body.append(holder);
    await settle();
    assert.equal(said.length, isProduction ? 0 : 1, said.join(' | '));
    if (!isProduction) assert.ok(said[0].startsWith('[vera] ') && said[0].includes(code), said[0]);
    holder.remove();
  }
  said.length = 0;
});

test('gone with the element: the listeners, the buttons and the marks; the checkboxes are a list again, the added one in it', async () => {
  const el = await mount();
  assert.equal(enter(el, 'js').defaultPrevented, true, 'CONTROL');
  el.remove();
  await settle();
  assert.equal(enter(el, 'x').defaultPrevented, false);
  assert.equal(el.querySelector('[data-vera-tag-input-part]'), null);
  assert.deepEqual([...el.querySelectorAll('[type="checkbox"]')].map((node) => [node.value, node.hidden]), [['css', false], ['html', false], ['js', false]]);
  dom.window.close();
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<fieldset data-vera-tag-input>/);
});
