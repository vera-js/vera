/**
 * **<vera-otp-input> over the author's input**, through its real bundle in jsdom: what a paste or a drop leaves, when the
 * code is complete and what autosubmit sends, which box is lit, reset, an input that comes late or is swapped, and
 * everything gone with the element. jsdom has no `execCommand`, so a cleaned paste here is the fallback unless a row
 * plants one. Real keys, undo, composition and the boxes themselves are the engines' rows
 * (`tests/browser/otp-input.test.js`). Runs against both builds.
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
console.warn = (...args) => (String(args[0]).trim().endsWith('(otp-input-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'InputEvent', 'MutationObserver'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { flush } = await load('core');
await load('vera-components/otp-input');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
};
const CODE = 'aria-label="Code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6"';
const mount = async (attributes = '', input = CODE, rest = '') => {
  const form = doc.createElement('form');
  form.innerHTML = `<vera-otp-input ${attributes}><input ${input}></vera-otp-input>${rest}`;
  form.submits = 0;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    form.submits++;
  });
  doc.body.append(form);
  await settle();
  const el = form.firstElementChild;
  return { form, el, input: el.querySelector('input') };
};
const codes = (el) => {
  const log = [];
  el.addEventListener('otpcomplete', (event) => log.push(event.detail.value));
  return log;
};
/** An edit as an engine makes one: announced, then made, then told. */
const edit = (input, value, inputType = 'insertText') => {
  input.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, composed: true, cancelable: true, inputType }));
  input.value = value;
  input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType }));
};
/** What a paste announces. True when the element took it over. */
const paste = (input, data, inputType = 'insertFromPaste', init = {}) => {
  const event = new InputEvent('beforeinput', { bubbles: true, composed: true, cancelable: true, inputType, data, ...init });
  input.dispatchEvent(event);
  return event.defaultPrevented;
};
const lit = (el) => (el.getAttribute('data-vera-otp-input-host') === 'lit' ? el.style.getPropertyValue('--_vera-otp-lit') : null);

test('complete once, not again while full, and again after it was shorter; a script write tells nothing (CONTROL: the next edit does)', async () => {
  const { form, el, input } = await mount();
  const log = codes(el);
  edit(input, '12345');
  assert.deepEqual(log, [], 'five of six');
  edit(input, '123456');
  edit(input, '123457');
  assert.deepEqual(log, ['123456'], 'a character of a full code changed');
  edit(input, '12345', 'deleteContentBackward');
  edit(input, '123459');
  assert.deepEqual(log, ['123456', '123459']);
  input.value = '';
  input.value = '111111';
  assert.deepEqual(log, ['123456', '123459'], 'written by a script');
  input.value = '';
  edit(input, '222222', 'insertFromPaste');
  assert.deepEqual(log.at(-1), '222222', 'CONTROL: after the page emptied it unheard');
  assert.deepEqual(said.splice(0), []);
  form.remove();
});

test('a fill that announces no edit: the same code tells nothing, another one is a new code', async () => {
  const { form, el, input } = await mount('', `${CODE} value="123456"`);
  const log = codes(el);
  const fill = (value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  fill('123456');
  assert.deepEqual(log, [], 'the served value');
  fill('654321');
  assert.deepEqual(log, ['654321']);
  form.remove();
});

test('a paste is cleaned before maxlength cuts it: separators out, full-width digits folded, letters kept where the field takes them', async () => {
  const { form, el, input } = await mount();
  const log = codes(el);
  assert.equal(paste(input, '123-456'), true);
  assert.equal(input.value, '123456');
  assert.deepEqual(log, ['123456']);
  input.value = '9';
  input.setSelectionRange(1, 1);
  assert.equal(paste(input, ' １２ ３４５６７'), true);
  assert.equal(input.value, '912345', 'after what is there, cut at maxlength');
  input.setSelectionRange(0, 6);
  assert.equal(paste(input, '65 43', 'insertFromDrop'), true);
  assert.equal(input.value, '6543', 'in the place of the selection');
  form.remove();
  const letters = await mount('', 'aria-label="Pass" autocomplete="one-time-code" maxlength="4"');
  assert.equal(paste(letters.input, 'aB-9 z'), true);
  assert.equal(letters.input.value, 'aB9z');
  letters.form.remove();
});

test("left to the platform: clean text, text with nothing to keep, typing, a composition, a paste the page canceled (CONTROL: the same text as a paste is taken over)", async () => {
  const { form, input } = await mount();
  assert.equal(paste(input, '123456'), false, 'clean');
  assert.equal(paste(input, 'abc'), false, 'nothing to keep');
  assert.equal(paste(input, '1-2', 'insertText'), false, 'typed');
  assert.equal(paste(input, '1-2', 'insertFromPaste', { isComposing: true }), false, 'composing');
  assert.equal(input.value, '');
  input.addEventListener('beforeinput', (event) => event.preventDefault(), { once: true });
  paste(input, '1-2');
  assert.equal(input.value, '', 'canceled');
  assert.equal(paste(input, '1-2'), true, 'CONTROL');
  assert.equal(input.value, '12');
  form.remove();
});

test("a cleaned paste goes through the browser's own editing, into this input, and is written by hand only where that is refused", async () => {
  const { form, input } = await mount();
  const asked = [];
  let answer = true;
  doc.execCommand = (...args) => {
    asked.push([...args, doc.activeElement === input]);
    return answer;
  };
  try {
    paste(input, '1-2');
    assert.deepEqual(asked, [['insertText', false, '12', true]], 'focused first: the command edits what has focus');
    assert.equal(input.value, '', 'nothing written beside it');
    answer = false;
    paste(input, '1-2');
    assert.equal(input.value, '12', 'CONTROL: refused');
  } finally {
    delete doc.execCommand;
  }
  form.remove();
});

test('a composition is left alone, and completes at its end, once', async () => {
  const { form, el, input } = await mount();
  const log = codes(el);
  const composed = (type, init) => input.dispatchEvent(new InputEvent(type, { bubbles: true, isComposing: true, inputType: 'insertCompositionText', ...init }));
  input.dispatchEvent(new Event('compositionstart', { bubbles: true }));
  composed('beforeinput');
  input.value = '１２３４５６';
  composed('input');
  composed('beforeinput');
  composed('input');
  assert.deepEqual(log, []);
  input.dispatchEvent(new Event('compositionend', { bubbles: true }));
  /** WebKit sends one after it. */
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  assert.deepEqual(log, ['１２３４５６'], 'as it was typed');
  form.remove();
});

test('autosubmit: once per completion, a task later, and not when canceled (CONTROL: without autosubmit, none)', async () => {
  const { form, el, input } = await mount('autosubmit');
  edit(input, '123456');
  assert.equal(form.submits, 0, 'not inside the input event');
  await settle();
  assert.equal(form.submits, 1);
  edit(input, '123457');
  await settle();
  assert.equal(form.submits, 1, 'still full');
  edit(input, '1');
  el.addEventListener('otpcomplete', (event) => event.preventDefault(), { once: true });
  edit(input, '123456');
  await settle();
  assert.equal(form.submits, 1, 'canceled');
  edit(input, '1');
  edit(input, '123456');
  edit(input, '12345');
  await settle();
  assert.equal(form.submits, 1, 'shorter again before it went');
  edit(input, '123456');
  await settle();
  assert.equal(form.submits, 2, 'CONTROL: it still submits');
  el.removeAttribute('autosubmit');
  edit(input, '1');
  edit(input, '123456');
  await settle();
  assert.equal(form.submits, 2, 'CONTROL');
  form.remove();
});

test('autosubmit sends the first submit button, as Enter does (CONTROL: with none it still sends)', async () => {
  for (const [rest, name] of [['', null], ['<button type="button">x</button><button name="how" value="code">Send</button><button name="how" value="later">Later</button>', 'code']]) {
    const { form, input } = await mount('autosubmit', CODE, rest);
    const sent = [];
    form.addEventListener('submit', (event) => sent.push(event.submitter?.value ?? null));
    input.value = '123456';
    input.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText' }));
    await settle();
    assert.deepEqual(sent, [name]);
  }
});

test('autosubmit sends nothing while the form is busy (CONTROL: not busy, it sends)', async () => {
  const { form, input } = await mount('autosubmit', CODE, '<button>Verify</button>');
  const button = form.querySelector('button');
  const again = async () => {
    edit(input, '1');
    edit(input, '123456');
    await settle();
    return form.submits;
  };
  button.disabled = true;
  assert.equal(await again(), 0, 'disabled');
  button.disabled = false;
  button.setAttribute('aria-disabled', 'true');
  assert.equal(await again(), 0, 'pending');
  button.removeAttribute('aria-disabled');
  form.setAttribute('aria-busy', 'true');
  assert.equal(await again(), 0, 'busy');
  form.removeAttribute('aria-busy');
  assert.equal(await again(), 1, 'CONTROL');
  form.remove();
});

test('the lit box follows the caret while focused: selectionchange at the document, input and focus; the last one when full; none after', async () => {
  const { form, el, input } = await mount();
  assert.equal(lit(el), null, 'not focused');
  input.focus();
  assert.equal(lit(el), '0', 'focus');
  edit(input, '123');
  assert.equal(lit(el), '3', 'input');
  input.setSelectionRange(1, 1);
  doc.dispatchEvent(new Event('selectionchange'));
  assert.equal(lit(el), '1', 'selectionchange');
  edit(input, '123456');
  assert.equal(lit(el), '5', 'the caret after the last');
  input.blur();
  assert.equal(lit(el), null);
  doc.dispatchEvent(new Event('selectionchange'));
  assert.equal(lit(el), null, 'another field');
  form.remove();
});

test('the document\'s selectionchange is heard only while focus is inside (CONTROL: the lit box still follows it)', async () => {
  const counts = { add: 0, remove: 0 };
  const { addEventListener: add, removeEventListener: remove } = doc;
  doc.addEventListener = function (type, ...rest) {
    if (type === 'selectionchange') counts.add++;
    return add.call(this, type, ...rest);
  };
  doc.removeEventListener = function (type, ...rest) {
    if (type === 'selectionchange') counts.remove++;
    return remove.call(this, type, ...rest);
  };
  try {
    const { form, el, input } = await mount();
    assert.deepEqual(counts, { add: 0, remove: 0 }, 'at rest');
    input.focus();
    edit(input, '123');
    input.setSelectionRange(1, 1);
    doc.dispatchEvent(new Event('selectionchange'));
    assert.equal(lit(el), '1', 'CONTROL');
    assert.equal(counts.add, 1, 'focus');
    input.blur();
    assert.deepEqual(counts, { add: 1, remove: 1 }, 'blur');
    form.remove();
  } finally {
    delete doc.addEventListener;
    delete doc.removeEventListener;
  }
});

test('focus already in the input when the element is set up: the lit box follows the caret (CONTROL: focused after, it does)', async () => {
  const { defineAs } = await load('vera-components/otp-input/element');
  const lits = [];
  for (const [tag, before] of [['otp-after', false], ['otp-before', true]]) {
    const form = doc.createElement('form');
    form.innerHTML = `<${tag}><input ${CODE}></${tag}>`;
    doc.body.append(form);
    const input = form.querySelector('input');
    if (before) input.focus();
    defineAs(tag);
    await settle();
    if (!before) input.focus();
    const el = form.firstElementChild;
    edit(input, '123');
    input.setSelectionRange(1, 1);
    doc.dispatchEvent(new Event('selectionchange'));
    lits.push(lit(el));
    input.blur();
    form.remove();
  }
  assert.deepEqual(lits, ['1', '1'], 'focused after (CONTROL), focused before');
});

test('the lit box moving is not read as the page\'s change (CONTROL: the page\'s own style is)', async () => {
  const { form, el, input } = await mount();
  const own = input.toggleAttribute.bind(input);
  let passes = 0;
  input.toggleAttribute = (...rest) => {
    passes++;
    return own(...rest);
  };
  try {
    input.focus();
    for (const at of [1, 2, 3]) {
      edit(input, '1234');
      input.setSelectionRange(at, at);
      doc.dispatchEvent(new Event('selectionchange'));
    }
    await settle();
    assert.equal(passes, 0, 'the light moved three times');
    el.style.setProperty('margin', '1px');
    await settle();
    assert.equal(passes, 1, 'CONTROL');
  } finally {
    delete input.toggleAttribute;
    form.remove();
  }
});

test("the look's two lengths come back when the page rewrites the host's style (CONTROL: they were gone)", async () => {
  const { form, el } = await mount();
  assert.equal(el.style.getPropertyValue('--_vera-otp-length'), '6');
  el.setAttribute('style', 'margin: 1px');
  assert.equal(el.style.getPropertyValue('--_vera-otp-length'), '', 'CONTROL');
  await settle();
  assert.equal(el.style.getPropertyValue('--_vera-otp-length'), '6');
  assert.equal(el.style.margin, '1px');
  form.remove();
});

test('a reset the page cancels leaves the submit on its way (CONTROL: one that goes through takes it)', async () => {
  const { form, input } = await mount('autosubmit');
  let sent = 0;
  for (const at of [form, dom.window]) {
    at.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    edit(input, '1');
    edit(input, '123456');
    form.reset();
    await settle();
    const where = at === form ? 'canceled on the form' : 'canceled on the window';
    assert.deepEqual([input.value, form.submits], ['123456', ++sent], where);
    at.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    form.reset();
    await settle();
    assert.equal(form.submits, sent, `${where} with none on its way: none is sent`);
  }
  edit(input, '1');
  edit(input, '123456');
  form.reset();
  await settle();
  assert.deepEqual([input.value, form.submits], ['', sent], 'CONTROL');
  form.remove();
});

test('a reset back to a whole code takes the submit on its way (CONTROL: the same edit with no reset is sent)', async () => {
  const { form, input } = await mount('autosubmit', `${CODE} value="654321"`);
  for (const [reset, value, sent] of [[true, '654321', 0], [false, '123456', 1]]) {
    edit(input, '1');
    edit(input, '123456');
    if (reset) form.reset();
    await settle();
    assert.deepEqual([input.value, form.submits], [value, sent], reset ? 'reset' : 'CONTROL');
  }
  form.remove();
});

test('a reset canceled after one that went through leaves that one read (CONTROL: canceled alone, the submit goes)', async () => {
  const { form, input } = await mount('autosubmit', `${CODE} value="654321"`);
  for (const [first, value, sent] of [[true, '654321', 0], [false, '123456', 1]]) {
    edit(input, '1');
    edit(input, '123456');
    if (first) form.reset();
    form.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    form.reset();
    await settle();
    assert.deepEqual([input.value, form.submits], [value, sent], first ? 'after one that went through' : 'CONTROL');
  }
  form.remove();
});

test('a reset is read a task later, and a served full code is not told (CONTROL: the edit after it is)', async () => {
  const { form, el, input } = await mount('autosubmit', `${CODE} value="12"`);
  const log = codes(el);
  input.focus();
  edit(input, '123456');
  assert.equal(lit(el), '5');
  /** An engine's caret is never past the text; jsdom's stays where it was. */
  const { selectionStart } = input;
  Object.defineProperty(input, 'selectionStart', { configurable: true, get: () => Math.min(selectionStart, input.value.length) });
  form.reset();
  form.reset();
  await settle();
  assert.deepEqual([input.value, form.submits], ['12', 0], 'the submit on its way went with it');
  assert.equal(lit(el), '2');
  delete input.selectionStart;
  edit(input, '654321');
  assert.deepEqual(log, ['123456', '654321'], 'CONTROL');
  form.remove();
});

test('an input that comes late is served, a swapped one takes over, and the old one is as written', async () => {
  const { form, el, input } = await mount();
  const log = codes(el);
  const next = input.cloneNode();
  next.removeAttribute('data-vera-otp-input');
  next.setAttribute('maxlength', '4');
  input.replaceWith(next);
  await settle();
  assert.equal(input.hasAttribute('data-vera-otp-input'), false);
  assert.equal(next.hasAttribute('data-vera-otp-input'), true);
  assert.equal(el.style.getPropertyValue('--_vera-otp-length'), '4');
  edit(next, '1234');
  assert.deepEqual(log, ['1234']);
  next.remove();
  await settle();
  assert.equal(el.style.getPropertyValue('--_vera-otp-length'), '', 'none');
  el.append(input);
  await settle();
  assert.equal(input.hasAttribute('data-vera-otp-input'), true, 'late');
  assert.deepEqual(said.splice(0), []);
  form.remove();
});

test('development says what is missing; production says nothing', async () => {
  for (const [markup, code] of [
    ['', 'otp-input-no-input'],
    ['<input type="number" aria-label="C" autocomplete="one-time-code" maxlength="6">', 'otp-input-number'],
    ['<input aria-label="C" autocomplete="one-time-code">', 'otp-input-no-maxlength'],
    ['<input aria-label="C" maxlength="6">', 'otp-input-no-autocomplete'],
    ['<input autocomplete="one-time-code" maxlength="6">', 'otp-input-unnamed'],
  ]) {
    said.length = 0;
    const holder = doc.createElement('div');
    holder.innerHTML = `<vera-otp-input>${markup}</vera-otp-input>`;
    doc.body.append(holder);
    await settle();
    assert.equal(said.length, isProduction ? 0 : 1, said.join(' | '));
    if (!isProduction) assert.ok(said[0].startsWith('[vera] ') && said[0].includes(`(${code})`), said[0]);
    holder.remove();
  }
  said.length = 0;
});

const REVEAL = '<button data-vera-part="reveal" hidden>Show</button>';
test('masked: the button shows the code and hides it, submits nothing, and the input is never touched; without masked it is left as it was written (CONTROL)', async () => {
  const { form, el, input } = await mount();
  el.insertAdjacentHTML('beforeend', REVEAL);
  const button = el.querySelector('button');
  const written = button.outerHTML;
  const before = input.outerHTML;
  await settle();
  assert.equal(button.outerHTML, written, 'CONTROL');
  el.setAttribute('masked', '');
  await settle();
  const state = () => [button.hidden, button.getAttribute('aria-pressed'), el.hasAttribute('data-vera-otp-shown')];
  assert.deepEqual(state(), [false, 'false', false]);
  button.click();
  assert.deepEqual(state(), [false, 'true', true]);
  button.click();
  assert.deepEqual(state(), [false, 'false', false]);
  assert.equal(form.submits, 0, 'a button with no type');
  button.addEventListener('click', (event) => event.preventDefault(), { capture: true, once: true });
  button.click();
  assert.deepEqual(state(), [false, 'false', false], 'canceled by the page');
  button.click();
  assert.equal(input.outerHTML, before);
  button.remove();
  await settle();
  assert.deepEqual([button.outerHTML, el.hasAttribute('data-vera-otp-shown')], [written, false], 'taken away, the code is hidden again');
  el.append(button);
  await settle();
  button.click();
  assert.equal(state()[1], 'true', 'CONTROL: served again');
  el.remove();
  await settle();
  assert.deepEqual([button.outerHTML, el.hasAttribute('data-vera-otp-shown')], [written, false], 'gone with the element');
  form.remove();
});

test('gone with the element: the listeners, the marks, the style and a submit on its way (CONTROL: they were there)', async () => {
  const { form, el, input } = await mount('autosubmit');
  const log = codes(el);
  const before = '<input aria-label="Code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6">';
  assert.notEqual(input.outerHTML, before, 'CONTROL: the mark');
  assert.equal(paste(input, '1-2'), true, 'CONTROL: a listener');
  edit(input, '123456');
  assert.deepEqual(log, ['123456'], 'CONTROL: the event');
  el.remove();
  await settle();
  assert.equal(input.outerHTML, before);
  assert.deepEqual([el.hasAttribute('style'), el.hasAttribute('data-vera-otp-input-host')], [false, false]);
  edit(input, '1');
  edit(input, '123456');
  assert.equal(paste(input, '1-2'), false);
  await settle();
  assert.deepEqual([log, form.submits], [['123456'], 0]);
  form.remove();
  dom.window.close();
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  /** Each entry is a copy of the package, and has its own page. */
  assert.deepEqual(goes.map((line) => /<([a-z-]+)>/.exec(line)[1]), isProduction ? [] : ['vera-otp-input', 'otp-after']);
  if (!isProduction) assert.match(goes[0], /data-vera-otp-input/);
});
