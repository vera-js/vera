/**
 * **<vera-input> as a page meets it, in jsdom**: the user's input kept where it is, a default input that follows the
 * host's name, type, placeholder and autocomplete, `value` as on a plain input, clear's visibility and its value write, Escape on a search input, a composite's open list
 * keeping both, loading's aria-busy and mark, and development's warnings. jsdom refuses `execCommand('delete')`, so
 * clear runs its setter fallback here; the undo history is the browser suite's. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = dom.window[key];
const said = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(input-tag-goes)') ? goes : said).push(String(args[0]));
const { flush, html, wire } = await load('core');
const { renderer, renderInto } = await load('renderer');
wire([renderer]);
await load('vera-components/input');

const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
};
/** A task later: development's warnings are read then, after a field around the input has wired it. */
const task = () => new Promise((resolve) => dom.window.setTimeout(resolve, 0));
const mount = async (markup) => {
  said.length = 0;
  document.body.innerHTML = markup;
  await settle();
  return document.querySelector('vera-input');
};
const codes = () => said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1] ?? line);
const part = (element, name) => element.querySelector(`[data-vera-part="${name}"]`);
const type = (input, text) => {
  input.value = text;
  input.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
};

test("the user's own input is kept where it is, with their prefix and suffix, and nothing is rendered over it", async () => {
  const element = await mount('<label>Search <vera-input><span data-vera-part="prefix">$</span><input id="mine" name="q"><span data-vera-part="suffix">.00</span></vera-input></label>');
  const input = element.querySelector('input');
  assert.equal(input.id, 'mine', 'the same element');
  assert.deepEqual([...element.children].map((child) => child.getAttribute('data-vera-part') ?? child.localName), ['prefix', 'input', 'suffix']);
  assert.equal(input.getAttribute('data-vera-part'), null, 'the user input is not marked as ours');
  await task();
  assert.deepEqual(codes(), [], 'a labeled input with no options says nothing');
});

test('with no input inside, a default one is made from the listed host attributes, and follows a later change', async () => {
  const element = await mount('<label>Email <vera-input name="email" type="email" value="a@b.c" placeholder="you@" autocomplete="email" onclick="x()" style="color:red"></vera-input></label>');
  const input = part(element, 'input');
  assert.ok(input !== null && input.localName === 'input');
  for (const [name, value] of [['name', 'email'], ['type', 'email'], ['value', 'a@b.c'], ['placeholder', 'you@'], ['autocomplete', 'email']])
    assert.equal(input.getAttribute(name), value, name);
  assert.equal(input.getAttribute('onclick'), null, 'only listed attributes are copied');
  assert.equal(input.getAttribute('style'), null);
  element.setAttribute('placeholder', 'changed');
  await settle();
  await task();
  assert.equal(input.getAttribute('placeholder'), 'changed');
  assert.ok(part(element, 'input') === input, 'the same input');
  assert.deepEqual(codes(), [], 'nothing to say');
});

test('a hostile host value is an attribute value, never markup', async () => {
  const element = await mount('<label>x <vera-input value="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;"></vera-input></label>');
  assert.equal(element.querySelector('img'), null);
  assert.equal(part(element, 'input').value, '"><img src=x onerror=alert(1)>');
});

test('clearable: a named, out-of-tab-order button, shown only while there is something to clear', async () => {
  const element = await mount('<label>q <vera-input clearable><input></vera-input></label>');
  const input = element.querySelector('input');
  const clear = part(element, 'clear');
  assert.equal(clear.localName, 'button');
  assert.equal(clear.type, 'button', 'never a submit button');
  assert.equal(clear.tabIndex, -1);
  assert.equal(clear.getAttribute('aria-label'), 'Clear');
  assert.equal(input.nextElementSibling, clear, 'right after the input');
  assert.equal(clear.hidden, true, 'empty: nothing to clear');
  type(input, 'hello');
  assert.equal(clear.hidden, false);
  type(input, '');
  assert.equal(clear.hidden, true);
});

test('clear empties the input, fires input (deleteContentBackward) and change from its realm, and focuses the input', async () => {
  const element = await mount('<label>q <vera-input clearable><input value="hello"></vera-input></label>');
  const input = element.querySelector('input');
  const seen = [];
  input.addEventListener('input', (event) => seen.push(['input', event.inputType, event instanceof dom.window.InputEvent]));
  input.addEventListener('change', () => seen.push(['change']));
  part(element, 'clear').click();
  assert.equal(input.value, '');
  assert.deepEqual(seen, [['input', 'deleteContentBackward', true], ['change']]);
  assert.equal(document.activeElement, input);
  assert.equal(part(element, 'clear').hidden, true);
});

test('clear-label names the button; turning clearable off removes the button and its listeners', async () => {
  const element = await mount('<label>q <vera-input clearable clear-label="Effacer"><input value="x"></vera-input></label>');
  assert.equal(part(element, 'clear').getAttribute('aria-label'), 'Effacer');
  element.removeAttribute('clearable');
  await settle();
  assert.equal(part(element, 'clear'), null);
  element.setAttribute('clearable', '');
  await settle();
  assert.equal(element.querySelectorAll('[data-vera-part="clear"]').length, 1, 'one button, never two');
});

test('a disabled (or fieldset-disabled) or read-only input shows no clear', async () => {
  for (const markup of [
    '<label>q <vera-input clearable><input value="x" disabled></vera-input></label>',
    '<fieldset disabled><label>q <vera-input clearable><input value="x"></vera-input></label></fieldset>',
    '<label>q <vera-input clearable><input value="x" readonly></vera-input></label>',
  ]) {
    const element = await mount(markup);
    assert.equal(part(element, 'clear').hidden, true, markup);
  }
});

test('Escape clears a search input; a text input and an open composite list keep Escape', async () => {
  const escape = (input) => {
    const event = new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    input.dispatchEvent(event);
    return event.defaultPrevented;
  };
  let element = await mount('<label>q <vera-input clearable><input type="search" value="hello"></vera-input></label>');
  assert.equal(escape(element.querySelector('input')), true);
  assert.equal(element.querySelector('input').value, '');
  element = await mount('<label>q <vera-input clearable><input type="text" value="hello"></vera-input></label>');
  assert.equal(escape(element.querySelector('input')), false);
  assert.equal(element.querySelector('input').value, 'hello');
  element = await mount('<label>q <vera-input clearable><input type="search" role="combobox" aria-expanded="true" value="hello"></vera-input></label>');
  assert.equal(escape(element.querySelector('input')), false, 'the composite closes its list');
  assert.equal(element.querySelector('input').value, 'hello');
  assert.equal(part(element, 'clear').hidden, true, 'and owns clearing while open');
});

test("a form's reset leaves clear's visibility right", async () => {
  const element = await mount('<form><label>q <vera-input clearable><input></vera-input></label></form>');
  const input = element.querySelector('input');
  type(input, 'typed');
  assert.equal(part(element, 'clear').hidden, false);
  document.querySelector('form').reset();
  await task();
  assert.equal(input.value, '');
  assert.equal(part(element, 'clear').hidden, true);
});

test("an input built outside a form and then moved into one hears that form's reset", async () => {
  /** Core runs no setup again on an in-document move, so a form read at setup would stay none here. */
  said.length = 0;
  document.body.innerHTML = '<form id="theirs"><input name="other" value="x"></form><form id="mine"></form>';
  const element = document.createElement('vera-input');
  element.setAttribute('clearable', '');
  element.innerHTML = '<input aria-label="q">';
  document.body.append(element);
  await settle();
  document.getElementById('mine').append(element);
  await settle();
  const input = element.querySelector('input');
  assert.equal(input.form?.id, 'mine', 'CONTROL: the move placed it in the form');
  type(input, 'typed');
  assert.equal(part(element, 'clear').hidden, false);
  document.getElementById('theirs').reset();
  await task();
  assert.equal(input.value, 'typed', "CONTROL: another form's reset leaves this input's value");
  document.getElementById('mine').reset();
  await task();
  assert.equal(input.value, '');
  assert.equal(part(element, 'clear').hidden, true, "its own form's reset hides the clear");
});

test('loading: aria-busy on the input, an aria-hidden mark, both gone when it ends; a user aria-busy is theirs', async () => {
  const element = await mount('<label>q <vera-input loading><input></vera-input></label>');
  const input = element.querySelector('input');
  assert.equal(input.getAttribute('aria-busy'), 'true');
  assert.equal(element.getAttribute('aria-busy'), null, 'never on the host');
  assert.equal(part(element, 'loading').getAttribute('aria-hidden'), 'true');
  element.removeAttribute('loading');
  await settle();
  assert.equal(input.getAttribute('aria-busy'), null);
  assert.equal(part(element, 'loading'), null);
  const theirs = await mount('<label>q <vera-input loading><input aria-busy="false"></vera-input></label>');
  theirs.removeAttribute('loading');
  await settle();
  assert.equal(theirs.querySelector('input').getAttribute('aria-busy'), 'false', 'left as the user wrote it');
  const later = await mount('<label>q <vera-input loading><input></vera-input></label>');
  const field = later.querySelector('input');
  assert.equal(field.getAttribute('aria-busy'), 'true', 'CONTROL: ours while loading');
  field.setAttribute('aria-busy', 'false');
  later.removeAttribute('loading');
  await settle();
  assert.deepEqual([field.getAttribute('aria-busy'), part(later, 'loading')], ['false', null], 'one the page wrote while loading is the page\'s');
});

test('no options: no part, no listener', async () => {
  const element = await mount('<label>q <vera-input><input></vera-input></label>');
  assert.equal(element.querySelector('[data-vera-part]'), null);
});

test('development warns once per cause: no name, reveal on a non-password, size on the host', async () => {
  await mount('<vera-input><input></vera-input>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['input-no-name']);
  await mount('<vera-input reveal size="20"><input aria-label="q" type="text"></vera-input>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['input-reveal-not-password', 'input-size-on-host']);
  await mount('<vera-input reveal><input aria-label="p" type="password"></vera-input>');
  await task();
  assert.deepEqual(codes(), [], 'reveal on a password input is its use');
  for (const input of ['<input aria-label="">', '<input aria-labelledby="nowhere">', '<input title=" ">']) {
    await mount(`<vera-input>${input}</vera-input>`);
    await task();
    assert.deepEqual(codes(), isProduction ? [] : ['input-no-name'], `${input}: an attribute with no name in it names nothing`);
  }
  await mount('<label>q <vera-input><input aria-labelledby="nowhere"></vera-input></label>');
  await task();
  assert.deepEqual(codes(), [], 'CONTROL: a label with words names it');
});

test('an input the page swaps takes every part with it: one clear, on the new input, and the old one released', async () => {
  const element = await mount('<label>q <vera-input clearable loading><input id="old" value="a"></vera-input></label>');
  const old = element.querySelector('input');
  const fresh = document.createElement('input');
  fresh.id = 'new';
  fresh.value = 'b';
  old.replaceWith(fresh);
  await new Promise((resolve) => dom.window.queueMicrotask(resolve));
  await settle();
  assert.equal(element.querySelectorAll('[data-vera-part="clear"]').length, 1, 'one button, never two');
  const clear = part(element, 'clear');
  assert.ok(clear.parentNode === fresh.parentNode && (fresh.compareDocumentPosition(clear) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING) !== 0, 'beside the new input, after it');
  assert.equal(fresh.getAttribute('aria-busy'), 'true', 'loading follows the input');
  assert.equal(old.getAttribute('aria-busy'), null, 'and leaves the old one');
  part(element, 'clear').click();
  assert.equal(fresh.value, '', 'clear acts on the new input');
  assert.equal(old.value, 'a');
  old.value = 'typed';
  old.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true }));
  assert.equal(part(element, 'clear').hidden, true, "the old input's listener is gone");
});

test('a wrapper the page swaps around the input is followed too', async () => {
  const element = await mount('<label>q <vera-input clearable><span class="wrap"><input value="a"></span></vera-input></label>');
  const wrap = element.querySelector('.wrap');
  const next = document.createElement('span');
  next.innerHTML = '<input value="z">';
  wrap.replaceWith(next);
  await new Promise((resolve) => dom.window.queueMicrotask(resolve));
  await settle();
  assert.equal(next.querySelector('input').nextElementSibling?.getAttribute('data-vera-part'), 'clear');
  assert.equal(element.querySelectorAll('[data-vera-part="clear"]').length, 1);
});

test('reveal: a pressed-state button that shows and hides the password, and hides it again on submit and pagehide', async () => {
  const element = await mount('<form><label>Password <vera-input reveal><input type="password" value="s3cret"></vera-input></label></form>');
  const input = element.querySelector('input');
  const reveal = part(element, 'reveal');
  assert.equal(reveal.localName, 'button');
  assert.equal(reveal.type, 'button', 'never a submit button');
  assert.equal(reveal.tabIndex, 0, 'in the tab order');
  assert.equal(reveal.getAttribute('aria-label'), 'Show password');
  assert.equal(reveal.getAttribute('aria-pressed'), 'false');
  reveal.click();
  assert.equal(input.type, 'text');
  assert.equal(reveal.getAttribute('aria-pressed'), 'true');
  assert.equal(document.activeElement, input);
  reveal.click();
  assert.equal(input.type, 'password');
  reveal.click();
  const form = document.querySelector('form');
  form.addEventListener('submit', (event) => event.preventDefault(), { once: true });
  form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(input.type, 'password', 'a password again before the form is read');
  assert.equal(reveal.getAttribute('aria-pressed'), 'false');
  reveal.click();
  dom.window.dispatchEvent(new dom.window.Event('pagehide'));
  assert.equal(input.type, 'password', 'the back-forward cache keeps a hidden one');
});

test('reveal: removing it hides the password and takes the button; a non-password input gets no button', async () => {
  const element = await mount('<label>Password <vera-input reveal reveal-label="Afficher"><input type="password"></vera-input></label>');
  assert.equal(part(element, 'reveal').getAttribute('aria-label'), 'Afficher');
  part(element, 'reveal').click();
  element.removeAttribute('reveal');
  await settle();
  assert.equal(part(element, 'reveal'), null);
  assert.equal(element.querySelector('input').type, 'password');
  const text = await mount('<label>Name <vera-input reveal><input type="text"></vera-input></label>');
  assert.equal(part(text, 'reveal'), null);
});

test('caps-lock-hint: shown while Caps Lock is on, announced once per focus', async () => {
  const element = await mount('<label>Password <vera-input caps-lock-hint><input type="password"></vera-input></label>');
  const input = element.querySelector('input');
  const hint = part(element, 'caps-lock');
  const key = (type, on) => input.dispatchEvent(new dom.window.KeyboardEvent(type, { key: 'a', bubbles: true, modifierCapsLock: on }));
  assert.equal(hint.hidden, true);
  assert.equal(hint.textContent, 'Caps Lock is on');
  input.focus();
  key('keydown', true);
  assert.equal(hint.hidden, false);
  key('keyup', true);
  key('keydown', true);
  await new Promise((resolve) => dom.window.setTimeout(resolve, 200));
  const spoken = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);
  assert.deepEqual(spoken(), ['Caps Lock is on'], 'once while focused');
  key('keydown', false);
  assert.equal(hint.hidden, true);
  input.blur();
  input.focus();
  key('keydown', true);
  await new Promise((resolve) => dom.window.setTimeout(resolve, 200));
  assert.deepEqual(spoken(), ['Caps Lock is on', 'Caps Lock is on'], 'again after the input was left');
});

test("children that arrive after connect: the user's input takes over from the default one, which is dropped", async () => {
  said.length = 0;
  document.body.innerHTML = '<form><label>Search </label></form>';
  const host = document.createElement('vera-input');
  host.setAttribute('clearable', '');
  document.querySelector('label').append(host);
  await settle();
  assert.equal(host.querySelectorAll('input').length, 1, 'CONTROL: with no child yet, the default input is rendered');
  const mine = document.createElement('input');
  mine.name = 'q';
  mine.value = 'x';
  host.append(mine);
  await new Promise((resolve) => dom.window.queueMicrotask(resolve));
  await settle();
  assert.deepEqual([...host.querySelectorAll('input')], [mine], "exactly one input, and it is the user's");
  const clear = part(host, 'clear');
  assert.ok(clear !== null && (mine.compareDocumentPosition(clear) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING) !== 0, 'clear follows it');
  assert.equal(host.querySelectorAll('[data-vera-part="clear"]').length, 1);
  assert.deepEqual([...new dom.window.FormData(document.querySelector('form')).keys()], ['q'], 'the form has only the user input');
  clear.click();
  assert.equal(mine.value, '', 'clear acts on it');
  await task();
  assert.deepEqual(said, [], 'labeled by its label, nothing to say');
});

test('a late input inside a wrapper is found too', async () => {
  document.body.innerHTML = '<label>Search </label>';
  const host = document.createElement('vera-input');
  host.setAttribute('loading', '');
  document.querySelector('label').append(host);
  await settle();
  const wrap = document.createElement('span');
  wrap.innerHTML = '<input name="q">';
  host.append(wrap);
  await new Promise((resolve) => dom.window.queueMicrotask(resolve));
  await settle();
  assert.equal(host.querySelectorAll('input').length, 1);
  assert.equal(wrap.querySelector('input').getAttribute('aria-busy'), 'true', 'loading follows it');
});

test("an affix holding another component's input is that component's: the user's own input is served", async () => {
  customElements.define('x-affix-widget', class extends dom.window.HTMLElement {});
  const element = await mount('<label>q <vera-input clearable><span data-vera-part="prefix"><x-affix-widget><input id="theirs"></x-affix-widget></span><input id="mine" value="a"></vera-input></label>');
  const clear = part(element, 'clear');
  assert.equal(clear.previousElementSibling?.id, 'mine', 'clear sits after the user input, not the widget one');
  assert.equal(clear.hidden, false);
});

test('an EMPTY wrapper first, then the input into it (a renderer appending top-down): still one input, the user\'s', async () => {
  document.body.innerHTML = '<form><label>Search </label></form>';
  const host = document.createElement('vera-input');
  host.setAttribute('clearable', '');
  document.querySelector('label').append(host);
  await settle();
  const wrap = document.createElement('span');
  host.append(wrap);
  await new Promise((resolve) => dom.window.queueMicrotask(resolve));
  await settle();
  const mine = document.createElement('input');
  mine.name = 'q';
  mine.value = 'x';
  wrap.append(mine);
  await new Promise((resolve) => dom.window.queueMicrotask(resolve));
  await settle();
  assert.deepEqual([...host.querySelectorAll('input')], [mine], "exactly one input, and it is the user's");
  assert.equal(mine.nextElementSibling?.getAttribute('data-vera-part'), 'clear', 'clear beside it');
  assert.deepEqual([...new dom.window.FormData(document.querySelector('form')).keys()], ['q']);
});

test('clear pressed after the page made the input read-only or disabled clears nothing and goes (CONTROL: enabled it clears)', async () => {
  for (const name of ['readOnly', 'disabled', null]) {
    const element = await mount('<label>q <vera-input clearable><input value="keep"></vera-input></label>');
    const input = element.querySelector('input');
    const clear = part(element, 'clear');
    assert.equal(clear.hidden, false, 'CONTROL');
    if (name !== null) input[name] = true;
    clear.click();
    assert.equal(input.value, name === null ? '' : 'keep', String(name));
    assert.equal(clear.hidden, true, String(name));
  }
});

test('Escape the page took, or one of an input method, clears nothing (CONTROL: a plain one does)', async () => {
  const element = await mount('<label>q <vera-input clearable><input type="search" value="hello"></vera-input></label>');
  const input = element.querySelector('input');
  const escape = (more) => input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...more }));
  const take = (event) => event.preventDefault();
  document.addEventListener('keydown', take, true);
  escape();
  document.removeEventListener('keydown', take, true);
  assert.equal(input.value, 'hello', 'taken');
  escape({ keyCode: 229 });
  assert.equal(input.value, 'hello', 'an input method');
  escape();
  assert.equal(input.value, '', 'CONTROL');
});

test('reveal: an input moved into a form after setup is a password again at its submit (CONTROL: another form leaves it shown)', async () => {
  const element = await mount('<form id="other"></form><form id="mine"></form><vera-input reveal><input type="password" aria-label="p" value="s"></vera-input>');
  const input = element.querySelector('input');
  document.querySelector('#mine').append(element);
  part(element, 'reveal').click();
  const submit = (id) => {
    const form = document.querySelector(id);
    form.addEventListener('submit', (event) => event.preventDefault(), { once: true });
    form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  };
  submit('#other');
  assert.equal(input.type, 'text', 'CONTROL');
  submit('#mine');
  assert.equal(input.type, 'password');
});

test('reveal: while the password is shown nothing checks, capitalizes or corrects it, and the page has its own attributes back after', async () => {
  const names = ['spellcheck', 'autocapitalize', 'autocorrect'];
  const element = await mount('<label>p <vera-input reveal><input type="password" spellcheck="true"></vera-input></label>');
  const input = element.querySelector('input');
  const read = () => names.map((name) => input.getAttribute(name));
  const reveal = part(element, 'reveal');
  assert.deepEqual(read(), ['true', null, null], 'CONTROL');
  reveal.click();
  assert.deepEqual(read(), ['false', 'off', 'off']);
  reveal.click();
  assert.deepEqual(read(), ['true', null, null]);
  reveal.click();
  input.setAttribute('autocapitalize', 'words');
  reveal.click();
  assert.deepEqual(read(), ['true', 'words', null], "the page's own, written meanwhile, stays");
});

test('the parts stand in one order, whichever option came first (CONTROL: all from the start)', async () => {
  const order = (element) => [...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part'));
  const input = '<input type="password" aria-label="p" value="s">';
  const all = ['caps-lock', 'reveal', 'loading', 'clear'];
  assert.deepEqual(order(await mount(`<vera-input clearable loading reveal caps-lock-hint>${input}</vera-input>`)), all, 'CONTROL');
  for (const names of [['caps-lock-hint', 'reveal', 'loading', 'clearable'], ['loading', 'clearable', 'caps-lock-hint', 'reveal']]) {
    const element = await mount(`<vera-input>${input}</vera-input>`);
    for (const name of names) {
      element.setAttribute(name, '');
      await settle();
    }
    assert.deepEqual(order(element), all, names.join(', '));
  }
});

test('caps-lock-hint: while the hint shows, the Caps Lock key going down is not read, its keyup is; while it does not, its keydown may show it', async () => {
  const element = await mount('<label>Password <vera-input caps-lock-hint><input type="password"></vera-input></label>');
  const input = element.querySelector('input');
  const hint = part(element, 'caps-lock');
  const key = (type, name, on) => input.dispatchEvent(new dom.window.KeyboardEvent(type, { key: name, bubbles: true, modifierCapsLock: on }));
  input.focus();
  assert.equal(hint.hidden, true, 'CONTROL');
  key('keydown', 'CapsLock', true);
  assert.equal(hint.hidden, false, 'turned on: an engine may send no keyup for it');
  key('keydown', 'CapsLock', false);
  assert.equal(hint.hidden, false, 'shown: the keydown is not read');
  key('keyup', 'CapsLock', false);
  assert.equal(hint.hidden, true, 'the keyup is');
});

const NAMES = ['name', 'type', 'placeholder', 'autocomplete'];
const read = (input) => NAMES.map((name) => input.getAttribute(name));
const entries = () => [...new dom.window.FormData(document.querySelector('form'))];
/** An element given `given` as properties before it is in the page, as a JSX prop is. */
const made = async (given, inside = '') => {
  said.length = 0;
  document.body.innerHTML = '<form><label>q </label></form>';
  const element = document.createElement('vera-input');
  element.innerHTML = inside;
  Object.assign(element, given);
  document.querySelector('label').append(element);
  await settle();
  return element;
};

test('name, type, placeholder and autocomplete: the property and the attribute make the same input, which follows both', async () => {
  const given = { name: 'e', type: 'email', placeholder: 'you@', autocomplete: 'email' };
  const byAttribute = part(await mount('<label>q <vera-input name="e" type="email" placeholder="you@" autocomplete="email"></vera-input></label>'), 'input');
  assert.deepEqual(read(byAttribute), ['e', 'email', 'you@', 'email'], 'CONTROL');
  const element = await made(given);
  const input = part(element, 'input');
  assert.deepEqual(read(input), read(byAttribute));
  const next = { name: 'f', type: 'tel', placeholder: 'call', autocomplete: 'tel' };
  Object.assign(element, next);
  await settle();
  assert.deepEqual(read(input), ['f', 'tel', 'call', 'tel'], 'by property');
  for (const name of NAMES) element.setAttribute(name, given[name]);
  await settle();
  assert.deepEqual(read(input), ['e', 'email', 'you@', 'email'], 'by attribute');
  for (const name of NAMES) element.removeAttribute(name);
  await settle();
  assert.deepEqual(read(input), [null, null, null, null], 'taken off');
  assert.ok(part(element, 'input') === input, 'one input throughout');
});

test('null and undefined are not given: no attribute, no word, and the value attribute still says the default (CONTROL: a text is written)', async () => {
  for (const nothing of [null, undefined]) {
    const element = await made({ name: nothing, type: nothing, placeholder: nothing, autocomplete: nothing, value: nothing });
    const input = part(element, 'input');
    const none = [null, null, null, null];
    assert.deepEqual([...read(input), input.getAttribute('value'), element.value], [...none, null, ''], `${nothing}`);
    Object.assign(element, { name: 'e', type: 'email', placeholder: 'p', autocomplete: 'email', value: 'a' });
    await settle();
    assert.deepEqual([...read(input), element.value], ['e', 'email', 'p', 'email', 'a'], 'CONTROL');
    Object.assign(element, { name: nothing, type: nothing, placeholder: nothing, autocomplete: nothing, value: nothing });
    await settle();
    assert.deepEqual([...read(input), element.value], [...none, ''], `${nothing}, after a text`);
    const attributed = document.createElement('vera-input');
    attributed.setAttribute('value', 'said');
    attributed.value = nothing;
    document.querySelector('form').append(attributed);
    await settle();
    assert.equal(attributed.value, 'said', `${nothing}, beside the attribute`);
  }
});

test("an input the page wrote is written with none of them, nor with the host's value attribute (CONTROL: ours is)", async () => {
  const host = 'name="h" type="email" placeholder="host" autocomplete="email" value="host"';
  const ours = part(await mount(`<label>q <vera-input ${host}></vera-input></label>`), 'input');
  assert.deepEqual([...read(ours), ours.value], ['h', 'email', 'host', 'email', 'host'], 'CONTROL');
  const element = await mount(`<label>q <vera-input ${host}><input name="mine" value="mine"></vera-input></label>`);
  const input = element.querySelector('input');
  const mine = ['mine', null, null, null];
  assert.deepEqual([...read(input), input.value], [...mine, 'mine']);
  Object.assign(element, { name: 'x', type: 'tel', placeholder: 'x', autocomplete: 'tel' });
  element.setAttribute('value', 'x');
  await settle();
  assert.deepEqual([...read(input), input.value, input.getAttribute('value')], [...mine, 'mine', 'mine'], 'nor when they change');
});

test('the form sends the typed value under the name, and the default where nothing was typed', async () => {
  const element = await made({ name: 'e', type: 'email' });
  assert.deepEqual(entries(), [['e', '']], 'CONTROL: empty');
  type(part(element, 'input'), 'a@b.c');
  assert.deepEqual(entries(), [['e', 'a@b.c']]);
  await made({ name: 'e', value: 'given' });
  assert.deepEqual(entries(), [['e', 'given']]);
  await mount('<form><label>q <vera-input name="e" value="given"></vera-input></label></form>');
  assert.deepEqual(entries(), [['e', 'given']]);
});

test("el.value is the input's current text, read and written, for the rendered input and for the page's, with no event", async () => {
  for (const inside of ['', '<input name="mine">']) {
    const element = await made({}, inside);
    const input = element.querySelector('input');
    const seen = [];
    for (const name of ['input', 'change']) input.addEventListener(name, () => seen.push(name));
    assert.equal(element.value, '', inside);
    type(input, 'typed');
    assert.equal(element.value, 'typed', inside);
    assert.deepEqual(seen, ['input'], 'CONTROL: typing is heard');
    element.value = 'written';
    assert.deepEqual([input.value, element.value, seen], ['written', 'written', ['input']], inside);
    element.value = null;
    assert.equal(input.value, '', inside);
  }
});

test('a value given before the first draw is the default: in the attribute, and what a reset returns to (CONTROL: a later one is not)', async () => {
  const element = await made({ name: 'e', value: 'a' });
  const input = part(element, 'input');
  assert.deepEqual([input.getAttribute('value'), element.value, element.getAttribute('value')], ['a', 'a', null]);
  type(input, 'typed');
  document.querySelector('form').reset();
  assert.equal(element.value, 'a');
  element.value = 'later';
  assert.equal(input.getAttribute('value'), 'a', 'CONTROL');
  document.querySelector('form').reset();
  assert.equal(element.value, 'a');
});

test('the value attribute is the default: a change moves the text until the user has typed, and is what a reset returns to', async () => {
  const element = await mount('<form><label>q <vera-input name="e" value="a" clearable></vera-input></label></form>');
  const input = part(element, 'input');
  const clear = part(element, 'clear');
  assert.deepEqual([element.value, clear.hidden], ['a', false], 'CONTROL');
  element.setAttribute('value', 'b');
  await settle();
  assert.equal(element.value, 'b');
  element.removeAttribute('value');
  await settle();
  assert.deepEqual([element.value, clear.hidden], ['', true], 'and the clear button goes with it');
  type(input, 'typed');
  element.setAttribute('value', 'c');
  await settle();
  assert.equal(element.value, 'typed');
  document.querySelector('form').reset();
  assert.equal(element.value, 'c');
});

test('a renderer that draws the same value again leaves what was typed; one that draws another, and a script, write it', async () => {
  document.body.innerHTML = '<form></form>';
  const draw = (value) => renderInto(html`<vera-input .name=${'e'} .value=${value}></vera-input>`, document.querySelector('form'));
  draw('a');
  await settle();
  const element = document.querySelector('vera-input');
  const input = part(element, 'input');
  assert.equal(input.getAttribute('value'), 'a', 'CONTROL: drawn');
  type(input, 'typed');
  draw('a');
  await settle();
  assert.equal(input.value, 'typed', 'the same value drawn');
  draw('b');
  await settle();
  assert.equal(input.value, 'b', 'another drawn');
  type(input, 'typed');
  element.value = 'b';
  assert.equal(input.value, 'b', 'the same value written by a script');
});

test('JSX: <vera-input type="email" name="e" value="a" /> is an email input the form sends, and resets to "a"', async () => {
  const { transformJsx } = await load('jsx');
  const compiled = transformJsx('const view = () => <vera-input type="email" name="e" value="a" />;', 'input.jsx', { inject: false });
  assert.ok([' .type=', ' .name=', ' .value='].every((binding) => compiled.includes(binding)), `CONTROL: JSX writes properties: ${compiled}`);
  const view = new Function('html', `${compiled}\nreturn view;`)(html);
  document.body.innerHTML = '<form></form>';
  renderInto(view(), document.querySelector('form'));
  await settle();
  const element = document.querySelector('vera-input');
  const input = part(element, 'input');
  assert.deepEqual([element.getAttribute('type'), element.getAttribute('name')], [null, null], 'CONTROL: no attribute on the host');
  assert.equal(input.type, 'email');
  assert.deepEqual(entries(), [['e', 'a']]);
  type(input, 'x@y.z');
  assert.deepEqual(entries(), [['e', 'x@y.z']]);
  document.querySelector('form').reset();
  assert.deepEqual(entries(), [['e', 'a']]);
});

test('a value set before the tag is defined is taken once, by the rendered input and by the one inside', async () => {
  const { defineAs } = await load('vera-components/input/element');
  document.body.innerHTML = '<form><late-input id="a"></late-input><late-input id="b"><input name="mine" value="was"></late-input></form>';
  const [a, b] = document.querySelectorAll('late-input');
  Object.assign(a, { name: 'e', value: 'early' });
  b.value = 'early';
  assert.equal(Object.hasOwn(a, 'value'), true, 'CONTROL: a property of its own');
  const Class = defineAs('late-input');
  await settle();
  assert.ok(a instanceof Class);
  assert.deepEqual([Object.hasOwn(a, 'value'), Object.hasOwn(b, 'value')], [false, false], 'handed over');
  assert.deepEqual(entries(), [['e', 'early'], ['mine', 'early']]);
  assert.equal(part(a, 'input').getAttribute('value'), 'early', "the rendered input's default");
  assert.equal(b.querySelector('input').getAttribute('value'), 'was', "the page's default is its own");
  type(part(a, 'input'), 'typed');
  assert.equal(a.value, 'typed');
  document.querySelector('form').reset();
  assert.deepEqual([a.value, b.value], ['early', 'was'], 'nothing is kept beside the input');
});

test("the page's input taken out: the value is '', and one written then goes to the next input, once", async () => {
  const element = await mount('<label>q <vera-input><input value="mine"></vera-input></label>');
  const input = element.querySelector('input');
  assert.equal(element.value, 'mine', 'CONTROL');
  input.remove();
  assert.equal(element.value, '');
  await settle();
  assert.equal(element.value, '');
  element.value = 'waits';
  assert.deepEqual([element.value, input.value], ['waits', 'mine']);
  const next = document.createElement('input');
  element.append(next);
  await settle();
  assert.equal(next.value, 'waits');
  type(next, 'typed');
  assert.equal(element.value, 'typed', 'dropped once given');
});

test('taken out and put back: the text is kept, typed or written while it was out, and the default stays the default', async () => {
  for (const [name, change, text] of [
    ['typed', (element) => type(part(element, 'input'), 'typed'), 'typed'],
    ['emptied', (element) => type(part(element, 'input'), ''), ''],
    ['written while out', null, 'written'],
    ['CONTROL: untouched', () => {}, 'a'],
  ]) {
    const element = await made({ name: 'e', value: 'a' });
    const label = element.parentNode;
    const old = part(element, 'input');
    change?.(element);
    element.remove();
    await settle();
    if (change === null) element.value = 'written';
    assert.equal(element.value, text, `${name}: while out`);
    label.append(element);
    await settle();
    const input = part(element, 'input');
    assert.ok(input !== old, 'CONTROL: the draw made another input');
    assert.deepEqual([element.value, entries(), input.getAttribute('value')], [text, [['e', text]], 'a'], name);
    if (text === 'a') {
      element.setAttribute('value', 'b');
      await settle();
      assert.equal(element.value, 'b', 'untouched, it still follows the default');
    } else {
      document.querySelector('form').reset();
      assert.equal(element.value, 'a', `${name}: reset`);
    }
  }
  const file = await made({ type: 'file', value: 'a' });
  const label = file.parentNode;
  file.remove();
  await settle();
  label.append(file);
  await settle();
  assert.equal(file.value, '', 'nothing thrown');
});

test("the clear button follows a text written through the element, with no input event (CONTROL: the input's own setter leaves it, where no sheet is)", async () => {
  for (const inside of ['', '<input>']) {
    const element = await mount(`<label>q <vera-input clearable>${inside}</vera-input></label>`);
    const input = element.querySelector('input');
    const clear = part(element, 'clear');
    assert.equal(clear.hidden, true, 'CONTROL: empty');
    input.value = 'x';
    assert.equal(clear.hidden, true, 'CONTROL');
    input.value = '';
    element.value = 'x';
    assert.equal(clear.hidden, false, inside);
    element.value = '';
    assert.equal(clear.hidden, true, inside);
  }
});

test("type=\"file\": the browser's own answers, the throw for a text included", async () => {
  for (const [given, inside] of [[{ type: 'file', name: 'f' }, ''], [{}, '<input type="file">']]) {
    const element = await made(given, inside);
    assert.equal(element.querySelector('input').type, 'file', 'CONTROL');
    assert.throws(() => (element.value = 'x'), { name: 'InvalidStateError' });
    assert.equal(element.value, '', 'and nothing waits');
    element.value = '';
    assert.equal(element.value, '');
  }
});

test("reveal goes and comes with the host's type, and leaves the input at that type, shown or not", async () => {
  for (const shown of [false, true]) {
    const element = await mount('<label>p <vera-input reveal type="password" value="s"></vera-input></label>');
    const input = part(element, 'input');
    assert.ok(part(element, 'reveal') !== null, 'CONTROL');
    if (shown) part(element, 'reveal').click();
    assert.equal(input.type, shown ? 'text' : 'password', 'CONTROL');
    element.type = 'text';
    await settle();
    assert.deepEqual([input.type, part(element, 'reveal')], ['text', null], `shown: ${shown}`);
    element.type = 'password';
    await settle();
    assert.deepEqual([input.type, part(element, 'reveal') !== null], ['password', true], `shown: ${shown}`);
  }
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /data-vera-input/);
});
