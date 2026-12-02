/**
 * **<vera-signature-pad> in the three engines**: a stroke from real and from made pointer events, the form's value, undo, clear, reset,
 * a resize, a scaled box, and that the field's own undo is left alone.
 */
import { expect } from '@esm-bundle/chai';
import { sendMouse, resetMouse } from '@web/test-runner-commands';
import '../../packages/components/signature-pad/dist/development/vera-signature-pad.js';
import { ON } from './engine.js';
import { until as untilWithin } from './until.js';

const until = (predicate, what) => untilWithin(predicate, `${ON}: ${what}`, 4000);
const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);

let box;
let form;
let host;
let fired;
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const paths = () => [...part('pad').querySelectorAll('path')];
const sent = () => new FormData(form).getAll('signature');
const place = async (attributes = '', style = '') => {
  box.innerHTML = `<form><vera-signature-pad name="signature" ${attributes} style="display:block;inline-size:250px;${style}">
    <label>Name <input name="signed-by"></label>
    <button type="button" data-vera-part="undo" hidden>U</button><button type="button" data-vera-part="clear" hidden>C</button></vera-signature-pad></form>`;
  form = box.firstElementChild;
  host = form.firstElementChild;
  await until(() => part('pad') !== null, 'the pad');
};
/** A stroke along points given as parts of the pad's drawing, 0 to 1. */
const stroke = (points, more = {}) => {
  const pad = part('pad');
  const area = pad.firstElementChild.getBoundingClientRect();
  const fire = (type, [x, y]) =>
    pad.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 77, button: 0, pressure: 0.5, clientX: area.left + x * area.width, clientY: area.top + y * area.height, ...more }));
  fire('pointerdown', points[0]);
  for (const point of points.slice(1)) fire('pointermove', point);
  fire('pointerup', points[points.length - 1]);
};
const LINE = [[0.2, 0.5], [0.5, 0.5], [0.8, 0.5]];
beforeEach(() => {
  fired = [];
  box = document.body.appendChild(document.createElement('div'));
  for (const type of ['input', 'change']) box.addEventListener(type, (event) => event.target === host && fired.push(type));
});
afterEach(() => {
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
});

it('a drag of the mouse is one stroke and one path, in the form when the page hears of it', async () => {
  await place();
  expect(sent(), 'CONTROL: an untouched pad sends nothing').to.deep.equal([]);
  expect(part('pad').getAttribute('aria-label')).to.equal('Signature, empty');
  let heard = null;
  host.addEventListener('input', () => (heard = sent()));
  const area = part('pad').getBoundingClientRect();
  const y = Math.round(area.top + area.height / 2);
  await sendMouse({ type: 'move', position: [Math.round(area.left + 40), y] });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [Math.round(area.left + 160), y] });
  await sendMouse({ type: 'up' });
  await resetMouse();
  expect(paths().length).to.equal(1);
  expect(host.value).to.match(/^M[^M]*Z$/);
  expect(sent()).to.deep.equal([host.value]);
  expect(heard).to.deep.equal([host.value]);
  expect(fired).to.deep.equal(['input', 'change']);
  expect(part('pad').getAttribute('aria-label')).to.equal('Signature, drawn');
});

it('undo takes the last stroke, clear the rest and is said; the button keeps focus, and a cleared pad sends an empty value', async () => {
  await place();
  expect([part('undo').hidden, part('undo').getAttribute('aria-disabled')]).to.deep.equal([false, 'true']);
  stroke(LINE);
  const first = host.value;
  stroke([[0.2, 0.2], [0.8, 0.2]]);
  stroke([[0.5, 0.8]]);
  expect(paths().length, 'CONTROL').to.equal(3);
  expect(part('undo').hasAttribute('aria-disabled')).to.equal(false);
  part('undo').click();
  part('undo').focus();
  part('undo').dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }));
  expect(host.value).to.equal(first);
  expect(paths().length).to.equal(1);
  part('clear').focus();
  part('clear').click();
  expect([host.value, paths().length]).to.deep.equal(['', 0]);
  expect(sent()).to.deep.equal(['']);
  expect(document.activeElement === part('clear'), 'focus').to.equal(true);
  await until(() => said().includes('Signature cleared'), 'it to be said');
});

it('Ctrl+Z in the field is not taken (CONTROL: on the button it is)', async () => {
  await place();
  stroke(LINE);
  const press = (node) => !node.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }));
  expect(press(host.querySelector('input'))).to.equal(false);
  expect(paths().length).to.equal(1);
  expect(press(part('undo')), 'CONTROL').to.equal(true);
});

it('a reset goes back to the value attribute, and a value from a script is drawn and fires nothing', async () => {
  await place('value="M1 2L3 4Z"');
  expect(paths().map((node) => node.getAttribute('d'))).to.deep.equal(['M1 2L3 4Z']);
  stroke(LINE);
  expect(paths().length, 'CONTROL').to.equal(2);
  form.reset();
  await until(() => paths().length === 1, 'the reset to be drawn');
  expect(sent()).to.deep.equal(['M1 2L3 4Z']);
  fired = [];
  host.value = 'M1 2L3 4Z M5 6L7 8Z';
  await until(() => paths().length === 2, 'the value to be drawn');
  host.value = 'M1 2"><img src=x>';
  await until(() => paths().length === 0, 'a value that is no drawing to be none');
  expect(sent()).to.deep.equal(['']);
  expect(fired).to.deep.equal([]);
});

it('a resize keeps the drawing, and its value', async () => {
  await place();
  stroke(LINE);
  const { value } = host;
  const wide = paths()[0].getBoundingClientRect().width;
  host.style.inlineSize = '125px';
  expect(Math.abs(paths()[0].getBoundingClientRect().width - wide / 2) < 3, `${ON}: half as wide`).to.equal(true);
  expect(host.value).to.equal(value);
});

it('the line is under the pen at any scale and zoom (CONTROL: at 1)', async () => {
  for (const style of ['', 'transform:scale(0.5)', 'transform:scale(2)', 'zoom:1.5']) {
    await place('thinning="0"', `transform-origin:0 0;${style}`);
    stroke(LINE);
    const numbers = host.value.match(/-?[\d.]+/g).map(Number);
    expect([Math.round(numbers[0] / 10), Math.round(numbers[1] / 10)], `${ON}: starts where the pen did, ${style}`).to.deep.equal([20, 20]);
  }
});

it('another finger, the right button and a disabled pad draw nothing (CONTROL: the same stroke does)', async () => {
  await place();
  stroke(LINE, { isPrimary: false });
  stroke(LINE, { button: 2 });
  expect(paths().length).to.equal(0);
  stroke(LINE);
  expect(paths().length, 'CONTROL').to.equal(1);
  host.setAttribute('disabled', '');
  await until(() => part('clear').getAttribute('aria-disabled') === 'true', 'the buttons to say so');
  stroke(LINE);
  expect(paths().length).to.equal(1);
  expect(sent()).to.deep.equal([]);
});

it('required-drawing makes the field invalid until something is drawn, and leaves the page its own message', async () => {
  await place('required-drawing');
  const field = host.querySelector('input');
  expect(field.validationMessage).to.equal('Draw your signature');
  stroke(LINE);
  expect(field.validity.valid).to.equal(true);
  field.setCustomValidity('theirs');
  part('clear').click();
  stroke(LINE);
  expect(field.validationMessage).to.equal('theirs');
});

it('touch-action is on the pad only, and stays with look none', async () => {
  await place('data-vera-look="none"');
  expect(getComputedStyle(part('pad')).touchAction).to.equal('none');
  expect(getComputedStyle(host).touchAction, 'CONTROL').to.equal('auto');
});

it('the element taken out leaves the markup as it was served, and put back it draws the same', async () => {
  await place();
  stroke(LINE);
  const parent = host.parentNode;
  const { value } = host;
  host.remove();
  await until(() => part('pad') === null, 'the pad to go');
  expect([part('undo').hidden, part('undo').hasAttribute('aria-disabled')]).to.deep.equal([true, false]);
  parent.append(host);
  await until(() => part('pad') !== null && paths().length === 1, 'the drawing to be back');
  expect(host.value).to.equal(value);
  expect(sent()).to.deep.equal([value]);
});
