/**
 * **The error summary in jsdom, through the real bundle**: what is listed and in what words, what refuses a press and what does
 * not, and what hides it. jsdom computes ValidityState and moves focus; a key press, the engines' own focus after a refusal and
 * a closed `<details>` are the browser rows. Both builds.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver', 'InputEvent', 'FocusEvent']) globalThis[key] = dom.window[key];
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/field');
const { adopt, summarize } = await load('vera-components/error-summary');
const { document } = dom.window;

const BOX = '<section data-vera-error-summary hidden tabindex="-1" aria-labelledby="problem"><h2 id="problem">There is a problem</h2><ul></ul></section>';
/** Runs after the tasks a press has queued (the summary's focus, the field's). */
const settled = () => new Promise((resolve) => dom.window.setTimeout(resolve, 20));
const warned = [];
const { warn } = console;
console.warn = (...args) => warned.push(args.join(' '));

let sent = 0;
document.addEventListener('submit', (event) => {
  sent++;
  event.preventDefault();
});
afterEach(() => {
  document.body.replaceChildren();
  warned.length = sent = 0;
});

const place = (inner, { box = BOX, attributes = '' } = {}) => {
  document.body.innerHTML = `<form ${attributes}>${box}${inner}<button>Send</button></form>`;
  const form = document.querySelector('form');
  const at = document.querySelector('[data-vera-error-summary]');
  return { form, box: at, press: () => form.querySelector('button:not([type])').click(), lines: () => [...at.querySelectorAll('li')].map((li) => li.textContent) };
};
const say = (control, message) => (control.setCustomValidity(message), control);

test('a refused press lists a link per invalid field and focuses the container; the heading is kept; a valid press hides it and sends (CONTROL)', async () => {
  const { box, form, press, lines } = place('<label>Name <input id="n" required></label><label>City <input value="x"></label><label>Code <input></label>');
  say(form.querySelectorAll('input')[2], 'Enter <b>the</b> code');
  press();
  await settled();
  assert.equal(sent, 0, 'refused');
  assert.equal(box.hidden, false);
  assert.equal(lines().length, 2, 'the valid field is not listed');
  assert.match(lines()[0], /^Name: ./, "the browser's sentence comes after the field's name");
  assert.equal(lines()[1], 'Enter <b>the</b> code', "the author's words stand alone, as text");
  assert.equal(box.querySelector('b'), null, 'never HTML');
  assert.equal(box.firstElementChild.textContent, 'There is a problem');
  assert.equal(document.activeElement, box);
  assert.equal(box.querySelector('[aria-live],[role="alert"],[role="status"]'), null, 'no live region');
  const links = [...box.querySelectorAll('a')];
  assert.equal(links[0].getAttribute('href'), '#n');
  links[1].click();
  assert.equal(document.activeElement, form.querySelectorAll('input')[2], 'a field with no id of its own is reached');
  form.querySelector('#n').value = 'Ada';
  say(form.querySelectorAll('input')[2], '');
  assert.equal(lines().length, 2, 'a fixed field stays listed until the next submit');
  press();
  assert.equal(sent, 1, 'CONTROL: a valid form is sent');
  assert.equal(box.hidden, true);
  assert.deepEqual(warned, []);
});

test('Enter in a form with no submit button and one field shows the summary, as a press does (CONTROL: two fields, where Enter sends nothing)', async () => {
  const enter = (fields) => {
    document.body.innerHTML = `<form>${BOX}${fields}</form>`;
    const event = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    document.querySelector('input').dispatchEvent(event);
    const box = document.querySelector('[data-vera-error-summary]');
    return [event.defaultPrevented, box.hidden, box.querySelectorAll('li').length];
  };
  assert.deepEqual(enter('<label>Name <input id="n" required></label>'), [true, false, 1]);
  await settled();
  assert.equal(document.activeElement, document.querySelector('[data-vera-error-summary]'), 'focus on the summary');
  assert.deepEqual(enter('<label>Name <input required></label><label>City <input required></label>'), [false, true, 0], 'CONTROL');
});

test('a radio group is one entry, at its first enabled radio, named by its legend', () => {
  const { form, press, lines } = place('<fieldset><legend>Contact</legend><label><input type="radio" name="by" required disabled> Mail</label><label><input type="radio" name="by" required> Post</label><label><input type="radio" name="by" required> Call</label></fieldset><label><input type="radio" name="other" required> Other</label>');
  press();
  assert.equal(lines().length, 2, 'CONTROL: another group is its own entry');
  assert.match(lines()[0], /^Contact: /);
  document.querySelector('li a').click();
  assert.equal(document.activeElement, form.querySelectorAll('input')[1]);
});

test('a disabled field is not listed (CONTROL: the same field enabled is)', () => {
  const { form, press, lines } = place('<label>A <input required></label><label>B <input required></label>');
  press();
  assert.equal(lines().length, 2, 'CONTROL');
  form.querySelectorAll('input')[1].disabled = true;
  press();
  assert.equal(lines().length, 1);
});

test('novalidate and formnovalidate send the form unchecked; summarize checks it and answers', async () => {
  const one = place('<input required aria-label="A">', { attributes: 'novalidate' });
  one.press();
  assert.equal(sent, 1);
  assert.equal(one.box.hidden, true);
  assert.equal(summarize(one.form), false);
  assert.equal(one.lines().length, 1);
  await settled();
  assert.equal(document.activeElement, one.box);
  one.form.querySelector('input').value = 'x';
  assert.equal(summarize(one.form), true);
  assert.equal(one.box.hidden, true);
  const two = place('<input required aria-label="A"><button formnovalidate id="draft" type="submit">Draft</button>');
  /** The press is let through. jsdom's submit checks the form all the same (it reads novalidate, never formnovalidate), so the send is a browser row's. */
  let refused;
  document.addEventListener('click', (event) => (refused = event.defaultPrevented), { once: true });
  document.querySelector('#draft').click();
  assert.equal(refused, false);
  assert.equal(two.box.hidden, true);
  document.addEventListener('click', (event) => (refused = event.defaultPrevented), { once: true });
  two.press();
  assert.equal(refused, true, 'CONTROL: the other button is refused');
  assert.equal(two.box.hidden, false, 'CONTROL: and checked');
});

test('a silent checkValidity, a canceled press and a form with no summary move nothing (CONTROL: the plain press does)', async () => {
  const { box, form, press } = place('<input required aria-label="A">');
  form.checkValidity();
  const cancel = (event) => event.preventDefault();
  form.addEventListener('click', cancel);
  press();
  await settled();
  assert.equal(box.hidden, true);
  assert.equal(document.activeElement, document.body);
  form.removeEventListener('click', cancel);
  press();
  assert.equal(box.hidden, false, 'CONTROL');
  await settled();
  const bare = place('<input required aria-label="A">', { box: '' });
  document.body.insertAdjacentHTML('afterbegin', '<section data-vera-error-summary="another" hidden></section>');
  bare.press();
  assert.equal(document.querySelector('section').hidden, true, "another form's summary is not this one's");
});

test("a summary outside the form is found by the form's id, a field named id included; a reset hides it", async () => {
  const { form, press } = place('<input name="id" required aria-label="A">', { box: '', attributes: 'id="pay"' });
  document.body.insertAdjacentHTML('afterbegin', '<section data-vera-error-summary="pay" hidden aria-label="Problem"></section>');
  const box = document.querySelector('section');
  press();
  await settled();
  assert.equal(box.querySelectorAll('ul > li').length, 1, 'a list is added where there is none');
  assert.equal(document.activeElement, box, 'and a tabindex');
  form.reset();
  assert.equal(box.hidden, true);
});

test("beside vera-field: the summary says the field's own words and takes focus; a server's standing error stays listed until the edit", async () => {
  const { box, form, press, lines } = place(
    '<vera-field><label>Email</label><input type="email" required><small data-vera-part="error" data-when="valueMissing">Enter your email.</small></vera-field>' +
      '<vera-field><label>Name</label><input id="taken" value="ada"><small data-vera-part="error" data-when="server">That name is taken.</small></vera-field>',
  );
  await flush();
  press();
  await settled();
  assert.deepEqual(lines(), ['Enter your email.', 'That name is taken.']);
  assert.equal(form.querySelector('vera-field small').hidden, false, 'CONTROL: the field shows its error too');
  assert.equal(document.activeElement, box);
  const taken = form.querySelector('#taken');
  taken.value = 'ada2';
  taken.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true, composed: true }));
  press();
  assert.deepEqual(lines(), ['Enter your email.']);
});

test("a server's own list: its links focus their fields; a link elsewhere is the page's (CONTROL)", () => {
  const { form } = place('<input id="email" aria-label="Email"><a href="#email" id="plain">x</a>', { box: '<section data-vera-error-summary aria-label="Problem"><ul><li><a href="#email">Enter your email</a></li></ul></section>' });
  form.querySelector('#plain').click();
  assert.equal(document.activeElement, document.body, 'CONTROL');
  form.querySelector('li a').click();
  assert.equal(document.activeElement.id, 'email');
});

test("a press on an icon with its own shadow root, inside the submit button, is the button's", async () => {
  const { box, form } = place('<label>Name <input required></label>');
  const icon = form.querySelector('button:not([type])').appendChild(document.createElement('span'));
  const inner = icon.attachShadow({ mode: 'open' }).appendChild(document.createElement('i'));
  inner.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  await settled();
  assert.equal(box.hidden, false);
  assert.equal(document.activeElement, box);
});

test('a list inside the container, not its child, is the one filled, and no second is added', () => {
  const { box, press, lines } = place('<label>Name <input required></label>', { box: '<div data-vera-error-summary aria-labelledby="h"><h2 id="h">P</h2><div><ul></ul></div></div>' });
  press();
  assert.equal(lines().length, 1);
  assert.equal(box.querySelectorAll('ul').length, 1);
});

test('a link to an id with a letter the URL encodes, or a bare percent sign, focuses its field', () => {
  for (const [id, href] of [['caf\u00e9', '#caf%C3%A9'], ['a%b', '#a%b'], ['a%20b', '#a%20b']]) {
    document.body.innerHTML = `<div data-vera-error-summary aria-label="p"><a href="${href}">x</a></div><input id="${id}">`;
    document.querySelector('a').click();
    assert.equal(document.activeElement.id, id);
  }
});

test('in a shadow root: the press, the link and the reset', async () => {
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  adopt(root);
  root.innerHTML = `<form>${BOX}<input required aria-label="A"><button>Send</button></form>`;
  const box = root.querySelector('section');
  root.querySelector('button').click();
  await settled();
  assert.equal(root.activeElement, box);
  root.querySelector('a').click();
  assert.equal(root.activeElement, root.querySelector('input'));
  root.querySelector('form').reset();
  assert.equal(box.hidden, true);
});

test('development warns once for a container with no name, and production says nothing', () => {
  const { press } = place('<input required aria-label="A">', { box: '<section data-vera-error-summary hidden></section>' });
  press();
  press();
  assert.equal(warned.filter((line) => line.includes('error-summary-unnamed')).length, isProduction ? 0 : 1, warned.join('\n'));
});

test.after(() => {
  console.warn = warn;
  dom.window.close();
});
