/**
 * **<vera-signature-pad> in the three engines**: a stroke from real and from made pointer events, the form's value, undo, clear, reset,
 * a resize, a scaled box, and that the field's own undo is left alone.
 */
import { expect } from '@esm-bundle/chai';
import { sendMouse, resetMouse } from '@web/test-runner-commands';
import '../../packages/components/signature-pad/dist/development/vera-signature-pad.js';
import { toFile } from '../../packages/components/signature-pad/dist/development/vera-signature-pad-export.js';
import { ON } from './engine.js';
import { until } from './until.js';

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
    <button type="button" data-vera-part="undo" hidden>U</button><button type="button" data-vera-part="redo" hidden>R</button><button type="button" data-vera-part="clear" hidden>C</button></vera-signature-pad></form>`;
  form = box.firstElementChild;
  host = form.firstElementChild;
  await until(() => part('pad') !== null, 'the pad', 4000);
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
  await until(() => said().includes('Signature cleared'), 'it to be said', 4000);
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
  await until(() => paths().length === 1, 'the reset to be drawn', 4000);
  expect(sent()).to.deep.equal(['M1 2L3 4Z']);
  fired = [];
  host.value = 'M1 2L3 4Z M5 6L7 8Z';
  await until(() => paths().length === 2, 'the value to be drawn', 4000);
  host.value = 'M1 2"><img src=x>';
  await until(() => paths().length === 0, 'a value that is no drawing to be none', 4000);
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
  await until(() => part('clear').getAttribute('aria-disabled') === 'true', 'the buttons to say so', 4000);
  stroke(LINE);
  expect(paths().length).to.equal(1);
  expect(sent()).to.deep.equal([]);
});

it('required-drawing blocks the form until something is drawn, focuses the field, and writes nothing on it', async () => {
  await place('required-drawing');
  const field = host.querySelector('input');
  field.setCustomValidity('theirs');
  expect(field.validationMessage).to.equal('theirs');
  field.setCustomValidity('');
  expect([form.checkValidity(), host.matches(':invalid'), field.validity.valid]).to.deep.equal([false, true, true]);
  form.reportValidity();
  expect(document.activeElement === field, `${ON}: focus is in the field`).to.equal(true);
  stroke(LINE);
  expect([form.checkValidity(), host.matches(':invalid')]).to.deep.equal([true, false]);
  part('clear').click();
  expect(form.checkValidity(), 'cleared').to.equal(false);
  host.removeAttribute('required-drawing');
  await until(() => form.checkValidity(), 'the attribute gone, nothing is asked', 4000);
  expect(host.hasAttribute('tabindex')).to.equal(false);
});

it('with required-drawing a press on the pad leaves focus where it was (CONTROL: a blocked submit does reach the field)', async () => {
  await place('required-drawing');
  const before = box.insertBefore(document.createElement('button'), form);
  const field = host.querySelector('input');
  before.focus();
  const area = part('pad').getBoundingClientRect();
  await sendMouse({ type: 'move', position: [Math.round(area.left + 40), Math.round(area.top + 30)] });
  await sendMouse({ type: 'down' });
  expect(document.activeElement === before, `${ON}: while it draws, on ${document.activeElement?.localName}`).to.equal(true);
  await sendMouse({ type: 'up' });
  await resetMouse();
  expect(document.activeElement === before, `${ON}: after, on ${document.activeElement?.localName}`).to.equal(true);
  part('clear').click();
  form.requestSubmit();
  await until(() => document.activeElement === field, 'CONTROL: a blocked submit to reach the field', 4000);
});

it('a pad reset to nothing sends nothing, as one never drawn on (CONTROL: cleared, it sends an empty value)', async () => {
  await place();
  stroke(LINE);
  part('clear').click();
  expect(sent(), 'CONTROL').to.deep.equal(['']);
  form.reset();
  await until(() => sent().length === 0, 'nothing to be sent', 4000);
});

it('disabled in the middle of a stroke drops the stroke (CONTROL: let go, it is kept)', async () => {
  await place();
  stroke(LINE);
  expect(paths().length, 'CONTROL').to.equal(1);
  const pad = part('pad');
  const area = pad.getBoundingClientRect();
  const at = (type) => pad.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 77, button: 0, clientX: area.left + 50, clientY: area.top + 50 }));
  at('pointerdown');
  expect(paths().length, 'CONTROL: it is under the pen').to.equal(2);
  host.setAttribute('disabled', '');
  await until(() => paths().length === 1, 'it to go', 4000);
  fired = [];
  at('pointerup');
  expect([paths().length, fired.length]).to.deep.equal([1, 0]);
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
  await until(() => part('pad') === null, 'the pad to go', 4000);
  expect([part('undo').hidden, part('undo').hasAttribute('aria-disabled')]).to.deep.equal([true, false]);
  parent.append(host);
  await until(() => part('pad') !== null && paths().length === 1, 'the drawing to be back', 4000);
  expect(host.value).to.equal(value);
  expect(sent()).to.deep.equal([value]);
});

it('a pointer the system takes away keeps the stroke', async () => {
  await place();
  const pad = part('pad');
  const area = pad.getBoundingClientRect();
  const fire = (type, x) => pad.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 78, button: 0, clientX: area.left + x, clientY: area.top + 20 }));
  fire('pointerdown', 40);
  fire('pointermove', 120);
  expect(sent(), 'CONTROL: not yet').to.deep.equal([]);
  fire('pointercancel', 120);
  expect([paths().length, sent().length, fired]).to.deep.equal([1, 1, ['input', 'change']]);
});

it('a button the page hides stays hidden through a stroke and after the element is gone (CONTROL: the other is given back)', async () => {
  await place();
  const [undo, clear] = [part('undo'), part('clear')];
  expect([undo.hidden, clear.hidden], 'CONTROL: shown').to.deep.equal([false, false]);
  undo.hidden = true;
  stroke(LINE);
  expect(undo.hidden, 'after a stroke').to.equal(true);
  undo.hidden = false;
  undo.setAttribute('aria-disabled', 'false');
  host.remove();
  await until(() => clear.hidden, 'CONTROL: the clear button as it was served', 4000);
  expect(undo.getAttribute('aria-disabled'), "the page's").to.equal('false');
});

it('development warns of a drawing that is required, and not of one that is not', async () => {
  const { warn } = console;
  const heard = [];
  console.warn = (...args) => heard.push(String(args[0]));
  try {
    box.innerHTML = `<vera-signature-pad name="s" ><label>Name <input name="by"></label></vera-signature-pad>`;
    box.append(document.createRange().createContextualFragment(`<vera-signature-pad name="s" required-drawing><label>Name <input name="by"></label></vera-signature-pad>`));
    await until(() => heard.some((line) => line.includes('signature-pad-required-drawing')), 'the warning', 3000);
    expect(heard.filter((line) => line.includes('signature-pad-required-drawing')).length, 'CONTROL: not for the first').to.equal(1);
  } finally {
    console.warn = warn;
  }
});

it('toFile draws the whole pad at its width, each stroke filled on its own, on a background where one is given, and refuses nothing drawn', async () => {
  /** Two squares that cross, wound the two ways: filled as one path, where they cross would be a hole. */
  const SQUARES = 'M100 100L300 100L300 300L100 300Z M200 100L200 300L400 300L400 100Z';
  /** The pixel at a point of the pad's box, 1000 by 400, read back from the file. */
  const pixel = async (file, x, y) => {
    const bitmap = await createImageBitmap(file);
    const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0);
    return [...context.getImageData(Math.round((x * bitmap.width) / 1000), Math.round((y * bitmap.height) / 400), 1, 1).data];
  };
  const png = await toFile(SQUARES, { width: 500 });
  expect([png.type, png.name]).to.deep.equal(['image/png', 'signature.png']);
  const bitmap = await createImageBitmap(png);
  expect([bitmap.width, bitmap.height]).to.deep.equal([500, 200]);
  expect(await pixel(png, 150, 200), 'CONTROL: the first square is black').to.deep.equal([0, 0, 0, 255]);
  expect(await pixel(png, 250, 200), `${ON}: where the two cross is filled`).to.deep.equal([0, 0, 0, 255]);
  expect((await pixel(png, 600, 200))[3], 'outside nothing').to.equal(0);
  const jpeg = await toFile(SQUARES, { type: 'image/jpeg', background: '#ffffff', color: '#0000ff', name: 'signed.jpg' });
  expect(jpeg.name).to.equal('signed.jpg');
  const ink = await pixel(jpeg, 150, 200);
  expect(ink[2] > 200 && ink[0] < 60, `${ON}: blue ink ${ink}`).to.equal(true);
  expect((await pixel(jpeg, 600, 200)).slice(0, 3).every((each) => each > 240), `${ON}: a white background`).to.equal(true);
  await place();
  host.value = SQUARES;
  expect((await toFile(host)).type, 'from the element').to.equal('image/png');
  host.value = '';
  let refused = '';
  await toFile(host).catch((error) => (refused = error.message));
  expect(refused).to.contain('signature-pad-nothing-drawn');
});

it('a name given as a property is sent, changed and taken off (CONTROL: the attribute)', async () => {
  const DRAWN = 'M100 100L300 100L300 300Z';
  const all = () => JSON.stringify([...new FormData(form)]);
  const entry = (name) => JSON.stringify(name === null ? [] : [[name, DRAWN]]);
  const field = '<label>Name <input></label>';
  box.innerHTML = `<form><vera-signature-pad name="attribute" value="${DRAWN}">${field}</vera-signature-pad></form>`;
  form = box.firstElementChild;
  await until(() => all() === entry('attribute'), () => `CONTROL: ${all()}`, 4000);
  host = document.createElement('vera-signature-pad');
  host.innerHTML = field;
  host.name = 'given';
  host.value = DRAWN;
  form.replaceChildren(host);
  await until(() => all() === entry('given'), () => `the name it connects with: ${all()}`, 4000);
  for (const none of [null, undefined]) {
    host.name = 'other';
    await until(() => all() === entry('other'), () => `the new name: ${all()}`, 4000);
    host.name = none;
    await until(() => all() === entry(null), () => `no entry at ${none}: ${all()}`, 4000);
    expect(host.hasAttribute('name'), `${ON}: ${none}`).to.equal(false);
  }
  for (const none of [null, undefined]) {
    const bare = document.createElement('vera-signature-pad');
    bare.innerHTML = field;
    bare.name = none;
    bare.value = DRAWN;
    form.replaceChildren(bare);
    await until(() => bare.querySelector('path') !== null, 'the drawing', 4000);
    expect([bare.hasAttribute('name'), all()], `${ON}: ${none} at first`).to.deep.equal([false, entry(null)]);
  }
});

const off = (name) => part(name).getAttribute('aria-disabled');
it('redo puts the strokes undone back, last undone first, in the form and said, and keeps focus; the keys do it on a button', async () => {
  await place();
  stroke(LINE);
  const one = host.value;
  stroke([[0.2, 0.2], [0.8, 0.2]]);
  const two = host.value;
  expect(off('redo'), 'CONTROL: nothing is undone yet').to.equal('true');
  part('undo').click();
  part('undo').click();
  expect([host.value, off('undo'), off('redo')]).to.deep.equal(['', 'true', null]);
  part('redo').focus();
  fired = [];
  part('redo').click();
  expect([host.value, sent(), fired]).to.deep.equal([one, [one], ['input', 'change']]);
  await until(() => said().includes('Stroke put back'), 'it to be said', 4000);
  const press = (init) => part('redo').dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, bubbles: true, cancelable: true, ...init }));
  press({ key: 'Z', shiftKey: true });
  expect([host.value, off('redo'), document.activeElement === part('redo')]).to.deep.equal([two, 'true', true]);
  press({ key: 'z' });
  expect(host.value, 'CONTROL: without Shift, an undo').to.equal(one);
  press({ key: 'y' });
  expect(host.value).to.equal(two);
});

it('a new stroke, a clear or a value of the page leaves nothing to redo (CONTROL: after the undo there was)', async () => {
  for (const change of [() => stroke([[0.5, 0.8]]), () => part('clear').click(), () => (host.value = 'M1 2L3 4Z')]) {
    await place();
    stroke(LINE);
    stroke([[0.2, 0.2], [0.8, 0.2]]);
    part('undo').click();
    expect(off('redo'), 'CONTROL').to.equal(null);
    change();
    await until(() => off('redo') === 'true', 'redo to have nothing', 4000);
    const { value } = host;
    part('redo').click();
    expect(host.value, 'and a press does nothing').to.equal(value);
  }
});

it('a reset and a restore leave nothing to redo, though the value stays empty: the next person has no way to a stroke undone (CONTROL: before it there was)', async () => {
  for (const [name, again] of [['reset', () => form.reset()], ['restore', () => host.formStateRestoreCallback('', 'restore')]]) {
    await place();
    stroke(LINE);
    part('undo').click();
    expect([host.value, off('redo')], `${ON}: CONTROL, ${name}`).to.deep.equal(['', null]);
    again();
    await until(() => off('redo') === 'true', `${ON}: ${name}, redo to have nothing`, 4000);
    part('redo').click();
    expect([host.value, paths().length], `${ON}: ${name}`).to.deep.equal(['', 0]);
  }
});
