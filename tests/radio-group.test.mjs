/**
 * **<vera-radio-group> over the author's fieldset**, through its real bundle in jsdom: the role and its state, a card's name
 * and description, the arrows' rule (wrap, direction, skipping, one name at a time), read-only, clearing, what it warns, and
 * its listeners gone with the element. jsdom moves no focus by key and checks no layout: the native keys, the looks and the
 * accessible names are the engines' rows (`tests/browser/radio-group.test.js`). Runs against both builds.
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
console.warn = (...args) => (String(args[0]).trim().endsWith('(radio-group-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { flush } = await load('core');
await load('vera-components/radio-group');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
};
const radios = (rest = {}, name = 'plan') => ['a', 'b', 'c'].map((v) => `<label><input type="radio" id="${v}" name="${name}" value="${v}" ${rest[v] ?? ''}> ${v}</label>`).join('');
const mount = async (inner = `<legend>Plan</legend>${radios({ b: 'checked' })}`, attributes = '') => {
  const holder = doc.createElement('form');
  holder.innerHTML = `<vera-radio-group ${attributes}><fieldset>${inner}</fieldset></vera-radio-group>`;
  doc.body.append(holder);
  await settle();
  return holder.firstElementChild;
};
const drop = (el) => el.closest('form').remove();
const get = (el, id) => el.querySelector(`#${id}`);
const chosen = (el) => el.querySelector('input:checked')?.id ?? null;
const key = (target, name, init = {}, type = 'keydown') => {
  const event = new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
const heard = (el) => {
  const log = [];
  for (const type of ['input', 'change']) el.addEventListener(type, (event) => log.push(`${type}:${event.target.id}`));
  return log;
};

test('the fieldset is a radiogroup, with aria-required while a radio is required; a role the author wrote is left; nothing is said', async () => {
  const el = await mount();
  const fieldset = el.querySelector('fieldset');
  assert.equal(fieldset.getAttribute('role'), 'radiogroup');
  assert.equal(fieldset.hasAttribute('aria-required'), false);
  get(el, 'a').required = true;
  await settle();
  assert.equal(fieldset.getAttribute('aria-required'), 'true', 'a late required is followed, with no focus');
  assert.deepEqual([...el.querySelectorAll('input')].map((radio) => [radio.hasAttribute('tabindex'), radio.hasAttribute('aria-checked')]), [[false, false], [false, false], [false, false]]);
  assert.deepEqual(said.splice(0), []);
  drop(el);
  const own = doc.createElement('div');
  own.innerHTML = `<vera-radio-group><fieldset role="group" aria-label="x">${radios()}</fieldset></vera-radio-group>`;
  doc.body.append(own);
  await settle();
  assert.equal(own.querySelector('fieldset').getAttribute('role'), 'group');
  own.remove();
});

test('the arrows choose, wrap both ways and skip a disabled radio, firing input and change once each', async () => {
  const el = await mount();
  const log = heard(el);
  assert.equal(key(get(el, 'b'), 'ArrowDown').defaultPrevented, true);
  assert.equal(chosen(el), 'c');
  key(get(el, 'c'), 'ArrowRight');
  assert.equal(chosen(el), 'a', 'past the end');
  key(get(el, 'a'), 'ArrowUp');
  assert.equal(chosen(el), 'c', 'past the start');
  get(el, 'b').disabled = true;
  key(get(el, 'c'), 'ArrowLeft');
  assert.equal(chosen(el), 'a', 'over the disabled one');
  key(get(el, 'a'), 'End');
  assert.equal(chosen(el), 'c');
  key(get(el, 'c'), 'Home');
  assert.equal(chosen(el), 'a');
  assert.deepEqual(log, ['c', 'a', 'c', 'a', 'c', 'a'].flatMap((id) => [`input:${id}`, `change:${id}`]));
  drop(el);
});

test('right to left, Left is forward and Down still is (CONTROL: left to right, Left is back)', async () => {
  const el = await mount();
  key(get(el, 'b'), 'ArrowLeft');
  assert.equal(chosen(el), 'a', 'CONTROL');
  get(el, 'b').checked = true;
  el.style.direction = 'rtl';
  key(get(el, 'b'), 'ArrowLeft');
  assert.equal(chosen(el), 'c');
  get(el, 'b').checked = true;
  key(get(el, 'b'), 'ArrowDown');
  assert.equal(chosen(el), 'c');
  drop(el);
});

test('it leaves alone: a modifier, a key the page prevented, a key on another control, and another name (CONTROL: a plain arrow moves)', async () => {
  const el = await mount(`<legend>Plan</legend>${radios({ b: 'checked' })}<input id="text"><label><input type="radio" id="z" name="other" value="z"> z</label>`);
  said.length = 0;
  for (const init of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) assert.equal(key(get(el, 'b'), 'ArrowDown', init).defaultPrevented, false);
  const prevent = (event) => event.preventDefault();
  get(el, 'b').addEventListener('keydown', prevent);
  key(get(el, 'b'), 'ArrowDown');
  get(el, 'b').removeEventListener('keydown', prevent);
  assert.equal(key(get(el, 'text'), 'ArrowDown').defaultPrevented, false);
  assert.equal(chosen(el), 'b');
  key(get(el, 'b'), 'ArrowDown');
  key(get(el, 'c'), 'ArrowDown');
  assert.equal(chosen(el), 'a', 'CONTROL, and past c it is a again, never the other name');
  assert.equal(get(el, 'z').checked, false);
  drop(el);
});

test('an only enabled radio is not checked by an arrow', async () => {
  const el = await mount(`<legend>Plan</legend>${radios({ a: 'disabled', c: 'disabled' })}`);
  assert.equal(key(get(el, 'b'), 'ArrowDown').defaultPrevented, true);
  assert.equal(chosen(el), null);
  drop(el);
});

test('readonly: a press, a label and an arrow change nothing and fire nothing; with none chosen, none after (CONTROL: without it they do)', async () => {
  const el = await mount(undefined, 'readonly');
  const log = heard(el);
  /** The click is canceled, and the browser puts the choice back (jsdom, only the pressed radio: the browser row reads the choice). */
  const canceled = [];
  el.addEventListener('click', (event) => event.target.type === 'radio' && canceled.push([event.target.value, event.defaultPrevented]));
  get(el, 'a').click();
  get(el, 'c').closest('label').click();
  key(get(el, 'b'), 'ArrowDown');
  assert.deepEqual(canceled, [['a', true], ['c', true], ['c', true]]);
  assert.deepEqual([get(el, 'a').checked, get(el, 'c').checked], [false, false]);
  assert.deepEqual(log, []);
  el.removeAttribute('readonly');
  get(el, 'a').click();
  assert.equal(chosen(el), 'a', 'CONTROL');
  drop(el);
  const none = await mount(`<legend>Plan</legend>${radios()}`, 'readonly');
  get(none, 'a').click();
  assert.equal(chosen(none), null);
  drop(none);
});

test('readonly is told as aria-readonly, at connect and when it changes; one the author wrote is left, and a card label around the host names nothing (CONTROL: without readonly there is none)', async () => {
  const el = await mount(undefined, 'readonly');
  const fieldset = el.querySelector('fieldset');
  assert.equal(fieldset.getAttribute('aria-readonly'), 'true');
  el.removeAttribute('readonly');
  await settle();
  assert.equal(fieldset.hasAttribute('aria-readonly'), false, 'CONTROL');
  el.setAttribute('readonly', '');
  await settle();
  assert.equal(fieldset.getAttribute('aria-readonly'), 'true');
  fieldset.setAttribute('aria-readonly', 'false');
  el.removeAttribute('readonly');
  await settle();
  assert.equal(fieldset.getAttribute('aria-readonly'), 'false', 'what the page wrote over ours is the page\'s');
  drop(el);
  const theirs = await mount(`<legend>Plan</legend>${radios()}`);
  theirs.querySelector('fieldset').setAttribute('aria-readonly', 'false');
  theirs.setAttribute('readonly', '');
  await settle();
  theirs.removeAttribute('readonly');
  await settle();
  assert.equal(theirs.querySelector('fieldset').getAttribute('aria-readonly'), 'false', "the author's");
  drop(theirs);
  const label = document.body.appendChild(document.createElement('label'));
  label.innerHTML = '<b data-vera-part="title">Around</b><vera-radio-group><fieldset aria-label="Plan"><input type="radio" name="around" aria-label="One"></fieldset></vera-radio-group>';
  await settle();
  assert.equal(label.querySelector('input').hasAttribute('aria-labelledby'), false, 'a label outside the host');
  label.remove();
});

test('deselect: a press on the chosen one clears it and fires input and change once; not while required, not without the attribute, not on a move', async () => {
  const el = await mount(undefined, 'deselect');
  const log = heard(el);
  get(el, 'b').click();
  await settle();
  assert.equal(chosen(el), null);
  assert.deepEqual(log.splice(0), ['input:b', 'change:b']);
  get(el, 'a').click();
  await settle();
  assert.equal(chosen(el), 'a', 'a press that chooses is not a clear');
  key(get(el, 'a'), 'End');
  key(get(el, 'b'), 'End');
  await settle();
  assert.equal(chosen(el), 'c', 'an arrow or End onto the chosen one clears nothing');
  get(el, 'b').required = true;
  get(el, 'c').click();
  await settle();
  assert.equal(chosen(el), 'c', 'required');
  get(el, 'b').required = false;
  el.removeAttribute('deselect');
  get(el, 'c').click();
  await settle();
  assert.equal(chosen(el), 'c', 'CONTROL: no attribute');
  drop(el);
});

test('deselect by Space: the key on the chosen one clears once and takes the key\'s default; a canceled press clears nothing', async () => {
  const el = await mount(undefined, 'deselect');
  const log = heard(el);
  key(get(el, 'b'), ' ');
  assert.equal(key(get(el, 'b'), ' ', {}, 'keyup').defaultPrevented, true);
  assert.equal(chosen(el), null);
  assert.deepEqual(log, ['input:b', 'change:b']);
  get(el, 'b').checked = true;
  el.addEventListener('click', (event) => event.preventDefault(), { once: true });
  get(el, 'b').click();
  await settle();
  assert.equal(chosen(el), 'b');
  drop(el);
});

test('a card: the title names the radio and the description describes it; names the author wrote are left', async () => {
  const card = (rest = '') => `<label><input type="radio" name="p" value="p" id="p" ${rest}><b data-vera-part="title">Pro</b><i data-vera-part="description">Teams</i></label>`;
  const el = await mount(`<legend>Plan</legend>${card()}`);
  const radio = get(el, 'p');
  assert.equal(doc.getElementById(radio.getAttribute('aria-labelledby')).textContent, 'Pro');
  assert.equal(doc.getElementById(radio.getAttribute('aria-describedby')).textContent, 'Teams');
  drop(el);
  const own = await mount(`<legend id="l">Plan</legend>${card('aria-labelledby="l"')}`);
  assert.equal(get(own, 'p').getAttribute('aria-labelledby'), 'l');
  drop(own);
});

test('a failed check marks the fieldset invalid; a choice, or a reset, takes it off; a radio added later is served', async () => {
  const el = await mount(`<legend>Plan</legend>${radios({ a: 'required' })}`);
  const fieldset = el.querySelector('fieldset');
  const form = el.closest('form');
  assert.equal(form.checkValidity(), false);
  assert.equal(fieldset.getAttribute('aria-invalid'), 'true');
  get(el, 'a').click();
  assert.equal(fieldset.hasAttribute('aria-invalid'), false);
  get(el, 'a').checked = false;
  form.checkValidity();
  form.reset();
  await settle();
  assert.equal(fieldset.hasAttribute('aria-invalid'), false, 'a reset');
  fieldset.insertAdjacentHTML('beforeend', '<label><input type="radio" id="d" name="plan" value="d"> d</label>');
  get(el, 'c').checked = true;
  key(get(el, 'c'), 'ArrowDown');
  assert.equal(chosen(el), 'd');
  drop(el);
});

test('a reset canceled as late as on the window leaves the invalid mark (CONTROL: one let through takes it off)', async () => {
  const el = await mount(`<legend>Plan</legend>${radios({ a: 'required' })}`);
  const fieldset = el.querySelector('fieldset');
  const form = el.closest('form');
  form.checkValidity();
  dom.window.addEventListener('reset', (event) => event.preventDefault(), { once: true });
  form.reset();
  await settle();
  assert.equal(fieldset.getAttribute('aria-invalid'), 'true');
  form.reset();
  await settle();
  assert.equal(fieldset.hasAttribute('aria-invalid'), false, 'CONTROL');
  drop(el);
});

test('a page that cancels a reset, asks, and resets from inside its listener takes the mark off (CONTROL: on before)', async () => {
  const el = await mount(`<legend>Plan</legend>${radios({ a: 'required' })}`);
  const fieldset = el.querySelector('fieldset');
  const form = el.closest('form');
  form.checkValidity();
  assert.equal(fieldset.getAttribute('aria-invalid'), 'true', 'CONTROL');
  form.addEventListener('reset', (event) => (event.preventDefault(), form.reset()), { once: true });
  form.reset();
  await settle();
  assert.equal(fieldset.hasAttribute('aria-invalid'), false);
  drop(el);
});

test('a check that fails right after a reset, in the same task, keeps the mark (CONTROL: the reset alone takes it off)', async () => {
  const el = await mount(`<legend>Plan</legend>${radios({ a: 'required' })}`);
  const fieldset = el.querySelector('fieldset');
  const form = el.closest('form');
  form.checkValidity();
  form.reset();
  await settle();
  assert.equal(fieldset.hasAttribute('aria-invalid'), false, 'CONTROL');
  form.checkValidity();
  form.reset();
  form.checkValidity();
  await settle();
  assert.equal(fieldset.getAttribute('aria-invalid'), 'true');
  drop(el);
});

test('in a shadow root, the reset of the form there takes the invalid mark off (CONTROL: the failed check put it on)', async () => {
  const outer = doc.body.appendChild(doc.createElement('div'));
  const root = outer.attachShadow({ mode: 'open' });
  root.innerHTML = `<form><vera-radio-group><fieldset><legend>P</legend>${radios({ a: 'required' })}</fieldset></vera-radio-group></form>`;
  await settle();
  const fieldset = root.querySelector('fieldset');
  root.querySelector('form').checkValidity();
  assert.equal(fieldset.getAttribute('aria-invalid'), 'true', 'CONTROL');
  root.querySelector('form').reset();
  await settle();
  assert.equal(fieldset.hasAttribute('aria-invalid'), false);
  outer.remove();
});

test("an aria-required or aria-invalid the author wrote is the author's (CONTROL: ours come and go)", async () => {
  const own = doc.createElement('form');
  own.innerHTML = `<vera-radio-group><fieldset aria-required="true" aria-invalid="true"><legend>P</legend>${radios()}</fieldset></vera-radio-group>`;
  doc.body.append(own);
  await settle();
  const el = own.firstElementChild;
  const fieldset = el.querySelector('fieldset');
  get(el, 'a').click();
  own.reset();
  await settle();
  assert.deepEqual([fieldset.getAttribute('aria-required'), fieldset.getAttribute('aria-invalid')], ['true', 'true']);
  own.remove();
  const ours = await mount(`<legend>P</legend>${radios({ a: 'required' })}`);
  assert.equal(ours.querySelector('fieldset').getAttribute('aria-required'), 'true', 'CONTROL');
  get(ours, 'a').required = false;
  await settle();
  assert.equal(ours.querySelector('fieldset').hasAttribute('aria-required'), false, 'CONTROL');
  drop(ours);
});

test('a card whose title and description nodes are replaced is named by the new ones', async () => {
  const el = await mount('<legend>Plan</legend><label><input type="radio" name="p" value="p" id="p"><b data-vera-part="title">Pro</b><i data-vera-part="description">Teams</i></label>');
  const radio = get(el, 'p');
  const named = (name) => doc.getElementById(radio.getAttribute(name))?.textContent;
  assert.deepEqual([named('aria-labelledby'), named('aria-describedby')], ['Pro', 'Teams'], 'CONTROL');
  const label = radio.closest('label');
  label.querySelector('b').outerHTML = '<b data-vera-part="title">Max</b>';
  label.querySelector('i').outerHTML = '<i data-vera-part="description">Everyone</i>';
  await settle();
  assert.deepEqual([named('aria-labelledby'), named('aria-describedby')], ['Max', 'Everyone']);
  drop(el);
});

test('development warns once each: no radios, no label, names, an unnamed radio; production says nothing', async () => {
  for (const [inner, code] of [
    ['<p>nothing</p>', /radio-group-no-radios/],
    [radios(), /radio-group-no-label/],
    [`<legend>P</legend>${radios()}<label><input type="radio" name="q"> q</label>`, /radio-group-names/],
    ['<legend>P</legend><input type="radio" name="p">', /radio-group-unnamed/],
  ]) {
    said.length = 0;
    const el = await mount(inner);
    if (isProduction) assert.deepEqual(said, []);
    else {
      assert.equal(said.length, 1, said.join(' | '));
      assert.match(said[0], code);
      assert.match(said[0], /^\[vera\] /);
    }
    drop(el);
  }
  said.length = 0;
});

test('its listeners go with the element (CONTROL: before removal an arrow moves)', async () => {
  const el = await mount();
  key(get(el, 'b'), 'ArrowDown');
  assert.equal(chosen(el), 'c', 'CONTROL');
  el.remove();
  await settle();
  key(get(el, 'c'), 'ArrowDown');
  assert.equal(chosen(el), 'c');
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<fieldset data-vera-radio-group>/);
});
