/**
 * **<vera-file-input> on real engines**: `files` written through a real `DataTransfer` fires exactly one `input` and one
 * `change`, the form's own data holds the files, validity holds the form, a removal by real keys moves focus, a preview is
 * drawn, targets are 24px, and look none drops the look.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/file-input';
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
const mount = async (attributes = '', input = 'multiple') => {
  const form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = `<vera-file-input ${attributes}><label>Files <input type="file" name="f" ${input}></label></vera-file-input>`;
  made.push(form);
  await frame();
  return form.firstElementChild;
};
const PIXEL = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const file = (name, type = 'text/plain', bytes = 'abc') => new File([bytes], name, { type, lastModified: 1 });
const drop = (el, files) => {
  const dataTransfer = new DataTransfer();
  for (const each of files) dataTransfer.items.add(each);
  const event = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer });
  el.dispatchEvent(event);
  return event;
};
const names = (el) => [...el.querySelectorAll('[data-vera-part="name"]')].map((node) => node.textContent);

it('a drop sets the input\'s own files, fires input and change once each, and the form holds them', async () => {
  const el = await mount();
  const log = [];
  for (const type of ['input', 'change']) el.addEventListener(type, () => log.push(type));
  expect(drop(el, [file('a.txt'), file('b.txt')]).defaultPrevented, `${ON}: taken`).to.equal(true);
  await frame();
  expect(log, `${ON}: once each`).to.deep.equal(['input', 'change']);
  expect(new FormData(el.closest('form')).getAll('f').map((each) => each.name), `${ON}: submitted`).to.deep.equal(['a.txt', 'b.txt']);
  expect(names(el)).to.deep.equal(['a.txt', 'b.txt']);
});

it('rows outlive a removal, and focus goes on by the keyboard alone, to the input at the end', async () => {
  const el = await mount();
  drop(el, [file('a.txt'), file('b.txt')]);
  const kept = el.querySelectorAll('li')[1];
  el.querySelector('[data-vera-part="remove"]').focus();
  await sendKeys({ press: 'Enter' });
  expect(names(el), `${ON}: removed`).to.deep.equal(['b.txt']);
  expect(el.querySelector('li') === kept, `${ON}: the same row`).to.equal(true);
  expect(document.activeElement === kept.querySelector('button'), `${ON}: focus on the next`).to.equal(true);
  await sendKeys({ press: 'Enter' });
  expect(document.activeElement === el.querySelector('input'), `${ON}: focus on the input`).to.equal(true);
  expect(el.querySelector('input').files.length).to.equal(0);
});

it('a file over the limit holds the form with our message, and clears (CONTROL: valid first); reset empties the list', async () => {
  const el = await mount('max-size="10"');
  const form = el.closest('form');
  drop(el, [file('a.txt')]);
  expect(form.checkValidity(), `${ON}: CONTROL`).to.equal(true);
  drop(el, [file('b.txt', 'text/plain', 'x'.repeat(11))]);
  expect(form.checkValidity(), `${ON}: over`).to.equal(false);
  expect(el.querySelector('input').validationMessage).to.include('b.txt is larger than');
  form.reset();
  await until(() => names(el).length === 0, `${ON}: the reset`, 2000);
  expect(form.checkValidity(), `${ON}: after the reset`).to.equal(true);
});

it('a preview is drawn from the file; one that is no image is taken away', async () => {
  const el = await mount('previews');
  drop(el, [file('a.png', 'image/png', PIXEL), file('b.png', 'image/png')]);
  await until(() => el.querySelector('img')?.naturalWidth === 1, `${ON}: drawn`, 3000);
  await until(() => el.querySelectorAll('img').length === 1, `${ON}: the broken one gone`, 3000);
});

it('axe finds every name with files and previews in the list (CONTROL: it reports the input once its label is gone)', async () => {
  const el = await mount('previews');
  drop(el, [file('a.png', 'image/png', PIXEL), file('b.txt')]);
  expect(el.querySelector('input').labels.length, `${ON}: the input's label`).to.equal(1);
  expect(await faults(el), ON).to.deep.equal([]);
  el.querySelector('label').replaceWith(el.querySelector('input'));
  expect(await faults(el), `${ON}: CONTROL`).to.deep.equal(['label']);
});

it('targets are 24px or more, and look none drops the look (CONTROL: the border is dashed before)', async () => {
  const el = await mount();
  drop(el, [file('a.txt')]);
  const box = el.querySelector('[data-vera-part="remove"]').getBoundingClientRect();
  expect(Math.min(box.width, box.height), `${ON}: the remove button`).to.be.at.least(24);
  expect(getComputedStyle(el).borderTopStyle, `${ON}: CONTROL`).to.equal('dashed');
  el.setAttribute('data-vera-look', 'none');
  expect(getComputedStyle(el).borderTopStyle, `${ON}: none`).to.equal('none');
});

it('file-input: what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
  for (const [markup, selector] of [
    ['<vera-file-input><label>F <input type="file"></label></vera-file-input>', 'vera-file-input'],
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
