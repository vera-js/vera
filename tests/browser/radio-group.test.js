/**
 * **<vera-radio-group> on real engines**: the keys an engine lacks (WebKit stops at the ends and ignores right to left), one
 * `input` and `change` per move with the native move stopped, read-only and clearing by real presses, a form's own submit and
 * reset, the pill on its segment, the looks in forced colors, and the names assistive technology reads.
 */
import { expect } from '@esm-bundle/chai';
import { a11ySnapshot, emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/radio-group';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const radio = (v, rest = '', text = v) => `<label><input type="radio" id="${v}" name="plan" value="${v}" ${rest}> ${text}</label>`;
const made = [];
afterEach(() => {
  for (const node of made.splice(0)) node.remove();
});
const mount = async (attributes = '', inner = `<legend>Plan</legend>${radio('a')}${radio('b', 'checked')}${radio('c')}`) => {
  const form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = `<button type="button" id="before">before</button><vera-radio-group ${attributes}><fieldset>${inner}</fieldset></vera-radio-group>`;
  made.push(form);
  await frame();
  return form.querySelector('vera-radio-group');
};
const id = (v) => document.getElementById(v);
const chosen = (el) => el.querySelector('input:checked')?.id ?? null;
const heard = (el) => {
  const log = [];
  for (const type of ['input', 'change']) el.addEventListener(type, (event) => log.push(`${type}:${event.target.id}`));
  return log;
};
const center = (node) => {
  const r = node.getBoundingClientRect();
  return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
};
const press = (node) => sendMouse({ type: 'click', position: center(node) });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

it('the arrows wrap past both ends, focus goes with the choice, and each move fires input and change once', async () => {
  const el = await mount();
  const log = heard(el);
  id('b').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect(chosen(el), `${ON}: CONTROL, forward`).to.equal('c');
  await sendKeys({ press: 'ArrowDown' });
  expect([chosen(el), document.activeElement.id], `${ON}: past the end`).to.deep.equal(['a', 'a']);
  await sendKeys({ press: 'ArrowUp' });
  expect([chosen(el), document.activeElement.id], `${ON}: past the start`).to.deep.equal(['c', 'c']);
  await sendKeys({ press: 'Home' });
  expect(chosen(el), `${ON}: Home`).to.equal('a');
  await sendKeys({ press: 'End' });
  expect(chosen(el), `${ON}: End`).to.equal('c');
  expect(log, `${ON}: once each`).to.deep.equal(['c', 'a', 'c', 'a', 'c'].flatMap((v) => [`input:${v}`, `change:${v}`]));
});

it('right to left, ArrowLeft goes forward (CONTROL: left to right it goes back)', async () => {
  const el = await mount();
  id('b').focus();
  await sendKeys({ press: 'ArrowLeft' });
  expect(chosen(el), `${ON}: CONTROL`).to.equal('a');
  el.setAttribute('dir', 'rtl');
  await sendKeys({ press: 'ArrowLeft' });
  expect(chosen(el), `${ON}: right to left`).to.equal('b');
});

it('an only enabled radio is not checked by an arrow (Firefox would), and a disabled one is passed over', async () => {
  const only = await mount('', `<legend>P</legend>${radio('a', 'disabled')}${radio('b')}`);
  id('b').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect(chosen(only), `${ON}: alone`).to.equal(null);
  made.splice(0).forEach((node) => node.remove());
  const el = await mount('', `<legend>P</legend>${radio('a', 'checked')}${radio('b', 'disabled')}${radio('c')}`);
  id('a').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect(chosen(el), `${ON}: over the disabled one`).to.equal('c');
});

it('readonly: an arrow moves focus and not the choice; a press and a label change nothing; the value is still submitted (CONTROL: without it a press does)', async () => {
  const el = await mount('readonly');
  const log = heard(el);
  id('b').focus();
  await sendKeys({ press: 'ArrowDown' });
  expect([document.activeElement.id, chosen(el)], `${ON}: the arrow`).to.deep.equal(['c', 'b']);
  await press(id('a'));
  await press(id('a').closest('label'));
  expect(chosen(el), `${ON}: presses`).to.equal('b');
  expect(log).to.deep.equal([]);
  expect(new FormData(el.closest('form')).get('plan'), `${ON}: submitted`).to.equal('b');
  el.removeAttribute('readonly');
  await press(id('a'));
  expect(chosen(el), `${ON}: CONTROL`).to.equal('a');
});

it('deselect: a press on the chosen one, and Space on it, clear it with one input and one change (CONTROL: without the attribute neither does)', async () => {
  const el = await mount('deselect');
  const log = heard(el);
  await press(id('b'));
  await until(() => chosen(el) === null, `${ON}: the press cleared it`, 2000);
  expect(log.splice(0), `${ON}: once`).to.deep.equal(['input:b', 'change:b']);
  await press(id('b'));
  await wait(50);
  expect(chosen(el), `${ON}: and the next press chooses it`).to.equal('b');
  log.length = 0;
  id('b').focus();
  await sendKeys({ press: 'Space' });
  await wait(50);
  expect(chosen(el), `${ON}: Space cleared it`).to.equal(null);
  expect(log, `${ON}: Space, once`).to.deep.equal(['input:b', 'change:b']);
  el.removeAttribute('deselect');
  id('b').checked = true;
  await press(id('b'));
  await sendKeys({ press: 'Space' });
  await wait(50);
  expect(chosen(el), `${ON}: CONTROL`).to.equal('b');
});

it('the form is the platform\'s: submit, reset and a disabled fieldset; a failed check marks the group until a choice', async () => {
  const el = await mount('', `<legend>P</legend>${radio('a', 'required')}${radio('b')}`);
  const form = el.closest('form');
  const fieldset = el.querySelector('fieldset');
  expect(form.checkValidity(), `${ON}: CONTROL, required and empty`).to.equal(false);
  expect(fieldset.getAttribute('aria-invalid')).to.equal('true');
  await press(id('b'));
  expect(fieldset.hasAttribute('aria-invalid'), `${ON}: chosen`).to.equal(false);
  expect(new FormData(form).get('plan')).to.equal('b');
  form.reset();
  expect(chosen(el), `${ON}: reset`).to.equal(null);
  fieldset.disabled = true;
  await press(id('b'));
  expect(chosen(el), `${ON}: a disabled fieldset`).to.equal(null);
});

it('the names: the group by its legend, a card by its title alone, with the description beside it', async () => {
  await mount('appearance="card"', `<legend>Plan</legend>${radio('a', '', '<b data-vera-part="title">Pro</b><span data-vera-part="description">For teams</span>')}`);
  const snapshot = await a11ySnapshot({});
  const flat = [];
  const walk = (node) => (flat.push(node), (node.children ?? []).forEach(walk));
  walk(snapshot);
  const found = flat.find((node) => node.role === 'radio');
  expect(found?.name, `${ON}: the card's name (${JSON.stringify(flat.map((node) => [node.role, node.name]))})`).to.equal('Pro');
});

it('segmented: the pill, or the segment\'s own fill, is on the chosen one, in a page with two groups', async () => {
  await mount('appearance="segmented"', `<legend>P</legend>${radio('a', 'checked')}${radio('b')}${radio('c')}`);
  const second = await mount('appearance="segmented"', '<legend>Q</legend><label><input type="radio" name="q" id="q1" checked> Q one</label><label><input type="radio" name="q" id="q2"> Q two, longer</label>');
  for (const [el, one, two] of [[document.querySelector('vera-radio-group'), 'a', 'c'], [second, 'q1', 'q2']]) {
    const fieldset = el.querySelector('fieldset');
    for (const v of [one, two]) {
      await press(id(v));
      await wait(250);
      const label = id(v).closest('label');
      const after = getComputedStyle(fieldset, '::after');
      if (CSS.supports('anchor-scope:--a') && CSS.supports('top:anchor(top)')) {
        const box = fieldset.getBoundingClientRect();
        const want = label.getBoundingClientRect();
        expect(Math.abs(parseFloat(after.width) - want.width), `${ON}: ${v}, the pill's width ${after.width} against ${want.width}`).to.be.below(1.5);
        expect(Math.abs(parseFloat(after.left) + fieldset.clientLeft - (want.left - box.left)), `${ON}: ${v}, across`).to.be.below(1.5);
      } else expect(getComputedStyle(label).backgroundColor, `${ON}: ${v} fills itself`).to.not.equal('rgba(0, 0, 0, 0)');
    }
  }
});

it('drawn looks: the radio covers its label, at least 24px each way; look none leaves the engine\'s own (CONTROL)', async () => {
  for (const appearance of ['segmented', 'button', 'card']) {
    const el = await mount(`appearance="${appearance}"`);
    const label = id('a').closest('label').getBoundingClientRect();
    const input = id('a').getBoundingClientRect();
    expect(getComputedStyle(id('a')).opacity, `${ON}: ${appearance}`).to.equal('0');
    expect(Math.min(label.width, label.height), `${ON}: ${appearance}, the target`).to.be.at.least(24);
    expect(input.width, `${ON}: ${appearance}, the radio is as wide as its label's inside`).to.be.at.least(label.width - 3);
    el.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle(id('a')).opacity, `${ON}: CONTROL, ${appearance} with look none`).to.equal('1');
    made.splice(0).forEach((node) => node.remove());
  }
});

it('forced colors: the chosen one has a border the others do not, in each drawn look (CONTROL: forced colors are on)', async function () {
  await emulateMedia({ forcedColors: 'active' });
  try {
    if (!matchMedia('(forced-colors:active)').matches) return this.skip();
    for (const appearance of ['segmented', 'button', 'card']) {
      await mount(`appearance="${appearance}"`);
      const edge = (v) => getComputedStyle(id(v).closest('label')).borderTopColor;
      expect(edge('b'), `${ON}: ${appearance}`).to.not.equal(edge('a'));
      made.splice(0).forEach((node) => node.remove());
    }
  } finally {
    await emulateMedia({ forcedColors: 'none' });
  }
});
