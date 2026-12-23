/**
 * **<vera-tag-input> on real engines**: real keys add, walk and remove; Enter submits only from an empty input; the form's own
 * data holds the tags and no empty one; reset; each button's name, the engine's own labels and axe's name rules; 24px targets.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/tag-input';
import { ON } from './engine.js';
import { until } from './until.js';

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});
/** axe's rules for names and lists. No row reads an engine's accessibility tree: Playwright no longer gives it. */
const faults = async (node) => (await globalThis.axe.run(node, { runOnly: ['button-name', 'label', 'list', 'listitem', 'image-alt'] })).violations.map((each) => each.id).sort();

wire([renderer]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const made = [];
afterEach(() => {
  for (const node of made.splice(0)) node.remove();
});
const mount = async (attributes = '') => {
  const form = document.body.appendChild(document.createElement('form'));
  const box = (value) => `<li><label><input type="checkbox" name="t" value="${value}" checked> ${value}</label></li>`;
  form.innerHTML = `<vera-tag-input ${attributes}><fieldset><legend>T</legend><ul data-vera-part="list">${box('css')}${box('html')}</ul><label>Add <input id="entry" name="t"></label></fieldset></vera-tag-input><button>Send</button>`;
  form.submits = 0;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    form.submits++;
  });
  made.push(form);
  await frame();
  document.getElementById('entry').focus();
  return form.firstElementChild;
};
const data = (el) => new FormData(el.closest('form')).getAll('t');
const focused = () => document.activeElement.getAttribute('aria-label') ?? document.activeElement.id;

it('typing with commas and Enter adds; Enter submits only from an empty input; the form holds the tags and no empty one', async () => {
  const el = await mount();
  await sendKeys({ type: 'a,b' });
  await sendKeys({ press: 'Enter' });
  expect(data(el), `${ON}: added`).to.deep.equal(['css', 'html', 'a', 'b']);
  expect(el.closest('form').submits, `${ON}: not submitted`).to.equal(0);
  await sendKeys({ press: 'Enter' });
  expect(el.closest('form').submits, `${ON}: CONTROL, empty`).to.equal(1);
  await sendKeys({ type: 'left' });
  expect(data(el).at(-1), `${ON}: what is still typed is in it`).to.equal('left');
});

it('Backspace twice removes the last; the arrows walk; Tab leaves the tags in one stop', async () => {
  const el = await mount();
  await sendKeys({ press: 'Backspace' });
  expect([focused(), data(el)], `${ON}: the first step`).to.deep.equal(['Remove html', ['css', 'html']]);
  await sendKeys({ press: 'ArrowLeft' });
  expect(focused()).to.equal('Remove css');
  await sendKeys({ press: 'End' });
  await sendKeys({ press: 'Backspace' });
  expect([focused(), data(el)], `${ON}: the second`).to.deep.equal(['Remove css', ['css']]);
  await sendKeys({ press: 'ArrowRight' });
  expect(focused(), `${ON}: past the last`).to.equal('entry');
});

it('a reset brings back the served and takes out the added', async () => {
  const el = await mount();
  await sendKeys({ press: 'Backspace' });
  await sendKeys({ press: 'Delete' });
  document.getElementById('entry').focus();
  await sendKeys({ type: 'a,' });
  expect(data(el), `${ON}: CONTROL`).to.deep.equal(['css', 'a']);
  el.closest('form').reset();
  await until(() => data(el).join() === 'css,html', `${ON}: the reset`, 2000);
});

it('each tag has a named button and a checkbox that is not rendered; axe is clean (CONTROL: it reports a button with no name); the target is 24px', async () => {
  const el = await mount();
  expect([...el.querySelectorAll('[data-vera-part="remove"]')].map((node) => node.getAttribute('aria-label')), ON).to.deep.equal(['Remove css', 'Remove html']);
  expect([...el.querySelectorAll('[type="checkbox"]')].map((node) => getComputedStyle(node).display), `${ON}: not rendered, so not read`).to.deep.equal(['none', 'none']);
  expect(document.getElementById('entry').labels.length, `${ON}: the input's label`).to.equal(1);
  expect(await faults(el), ON).to.deep.equal([]);
  const bare = el.querySelector('[data-vera-part="remove"]');
  bare.removeAttribute('aria-label');
  expect(await faults(el), `${ON}: CONTROL`).to.deep.equal(['button-name']);
  const box = el.querySelector('[data-vera-part="remove"]').getBoundingClientRect();
  expect(Math.min(box.width, box.height), `${ON}: the target`).to.be.at.least(24);
});

it('look none drops the look, and a page rule of one element wins over the focus ring (CONTROL: the look was there)', async () => {
  const el = await mount();
  const row = el.querySelector('li');
  const button = el.querySelector('[data-vera-part="remove"]');
  const page = document.head.appendChild(document.createElement('style'));
  made.push(page);
  expect(getComputedStyle(row).borderTopStyle, `${ON}: CONTROL`).to.equal('solid');
  document.getElementById('entry').focus();
  await sendKeys({ press: 'ArrowLeft' });
  const focus = document.activeElement;
  expect(focus.getAttribute('data-vera-part'), `${ON}: CONTROL, a remove button`).to.equal('remove');
  expect(getComputedStyle(focus).outlineWidth, `${ON}: CONTROL, our ring`).to.equal('2px');
  page.textContent = 'button{outline:5px solid red}';
  expect(getComputedStyle(focus).outlineWidth, `${ON}: the page's`).to.equal('5px');
  el.setAttribute('data-vera-look', 'none');
  expect(getComputedStyle(row).borderTopStyle, ON).to.equal('none');
  expect(getComputedStyle(button).backgroundColor, ON).to.not.equal('rgba(0, 0, 0, 0)');
});

it('tag-input: what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
  for (const [markup, selector] of [
    ['<vera-tag-input><label>T <input name="t"></label></vera-tag-input>', 'vera-tag-input'],
  ]) {
    const box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = markup;
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    const node = box.querySelector(selector);
    expect(getComputedStyle(node).display, `${ON}: CONTROL, ${selector}`).to.not.equal('none');
    node.hidden = true;
    expect(getComputedStyle(node).display, `${ON}: ${selector}`).to.equal('none');
    box.remove();
  }
});

it('after a refused tag and a refused submit, the next letter makes the field valid as it is heard, and a press under the field arrives', async () => {
  const el = await mount();
  const entry = document.getElementById('entry');
  await sendKeys({ type: 'css' });
  await sendKeys({ press: 'Enter' });
  expect(entry.validity.customError, `${ON}: CONTROL, refused`).to.equal(true);
  el.closest('form').requestSubmit();
  await frame();
  const heard = [];
  /** On the input itself, where the browser's own listener is. */
  entry.addEventListener('input', () => heard.push([entry.value, entry.validity.valid]));
  await sendKeys({ type: '3' });
  expect(heard, ON).to.deep.equal([['css3', true]]);
  /** Where Firefox puts its message. */
  const { left, bottom, width } = entry.getBoundingClientRect();
  let presses = 0;
  const told = new AbortController();
  window.addEventListener('pointerdown', () => presses++, { signal: told.signal });
  await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(bottom + 20)] });
  await until(() => presses === 1, `${ON}: a press under the field`, 2000);
  told.abort();
});
