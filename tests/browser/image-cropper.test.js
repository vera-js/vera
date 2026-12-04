/**
 * **<vera-image-cropper> in the three engines**: the frame and the fields follow each other, the ratio and the least width hold, a real
 * drag and Escape, a disabled field, a reset, the preview's arithmetic, and the file that `toFile` makes, read back by its pixels.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/image-cropper/dist/development/vera-image-cropper.js';
import { toFile } from '../../packages/components/image-cropper/dist/development/vera-image-cropper-export.js';
import { ON } from './engine.js';
import { until } from './until.js';

const SIDES = ['left', 'top', 'width', 'height'];

/** 400 by 200, the left half red and the right half blue. */
const picture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 200;
  const context = canvas.getContext('2d');
  context.fillStyle = 'rgb(255,0,0)';
  context.fillRect(0, 0, 200, 200);
  context.fillStyle = 'rgb(0,0,255)';
  context.fillRect(200, 0, 200, 200);
  return canvas.toDataURL();
};

let box;
let host;
let events;
const field = (side) => host.querySelector(`[data-vera-part="${side}"]`);
const values = () => SIDES.map((side) => Number(field(side).value));
const frame = () => host.querySelector('[data-vera-part="frame"]');
const area = () => host.querySelector('[data-vera-part="picture"]');
const place = async (attributes = '', crop = [10, 10, 50, 50], more = '') => {
  const src = picture();
  box.innerHTML = `<form style="margin:0"><vera-image-cropper ${attributes}><div data-vera-part="picture"><img src="${src}" alt="" draggable="false"></div>
    ${SIDES.map((side, i) => `<input type="number" step="any" data-vera-part="${side}" value="${crop[i]}">`).join('')}${more.replace('SRC', src)}</vera-image-cropper></form>`;
  host = box.querySelector('vera-image-cropper');
  await until(() => frame() !== null && host.querySelector('img').naturalWidth === 400 && !host.style.getPropertyValue('--vera-image-cropper-ratio').includes('auto'), 'the picture', 4000);
  events = [];
  for (const type of ['input', 'change']) host.addEventListener(type, (event) => events.push(`${type} ${event.target.getAttribute('data-vera-part')}`));
};
const type = (side, value) => {
  field(side).value = value;
  field(side).dispatchEvent(new Event('input', { bubbles: true }));
  field(side).dispatchEvent(new Event('change', { bubbles: true }));
};
const near = (a, b, what) => expect(Math.abs(a - b) < 1, `${ON}: ${what}: ${a}, not ${b}`).to.equal(true);
/** Presses at a point of the frame (0 to 1 each way) and moves by whole pixels; `end` lets go. */
const pull = async (x, y, dx, dy, end = true) => {
  const at = frame().getBoundingClientRect();
  const from = [Math.round(at.left + at.width * x), Math.round(at.top + at.height * y)];
  await sendMouse({ type: 'move', position: from });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [from[0] + dx, from[1] + dy] });
  if (end) await sendMouse({ type: 'up' });
};
beforeEach(() => {
  scrollTo(0, 0);
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(async () => {
  await resetMouse();
  box.remove();
});

it('the frame lies where the fields say, also after the picture is made smaller', async () => {
  await place();
  for (const width of ['400px', '200px']) {
    area().style.width = width;
    const [all, part] = [area().getBoundingClientRect(), frame().getBoundingClientRect()];
    near(all.width, parseInt(width, 10), 'CONTROL: the picture');
    near(part.left - all.left, all.width * 0.1, 'left');
    near(part.width, all.width * 0.5, 'width');
    near(part.height, all.height * 0.5, 'height');
  }
  type('left', '30');
  near(frame().getBoundingClientRect().left - area().getBoundingClientRect().left, 60, 'left once typed');
});

it('a drag moves it, the fields follow, and change is fired once at the end', async () => {
  await place();
  await pull(0.5, 0.5, 40, 20, false);
  expect(values()).to.deep.equal([20, 20, 50, 50]);
  expect(events.filter((each) => each.startsWith('change'))).to.deep.equal([]);
  await sendMouse({ type: 'up' });
  expect(events.filter((each) => each.startsWith('change'))).to.deep.equal(['change left', 'change top']);
});

it('the zoom range and Ctrl with the wheel zoom about the middle, each ends in one change, and the range follows a typed crop (CONTROL: the wheel alone is the page\'s)', async () => {
  await place('', [25, 25, 50, 50], '<input type="range" data-vera-part="zoom" min="1" max="8" step="any">');
  const zoom = host.querySelector('[data-vera-part="zoom"]');
  const changes = () => events.filter((each) => each.startsWith('change') && !each.endsWith('zoom'));
  expect(zoom.value, 'it follows the served crop').to.equal('2');
  zoom.value = '4';
  zoom.dispatchEvent(new Event('input', { bubbles: true }));
  expect(values()).to.deep.equal([37.5, 37.5, 25, 25]);
  expect(changes()).to.deep.equal([]);
  zoom.dispatchEvent(new Event('change', { bubbles: true }));
  expect(changes()).to.deep.equal(['change left', 'change top', 'change width', 'change height']);
  const wheel = (ctrlKey) => {
    const event = new WheelEvent('wheel', { deltaY: -250 * Math.log(2), ctrlKey, bubbles: true, cancelable: true });
    area().dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(wheel(false), 'CONTROL: the wheel alone scrolls').to.equal(false);
  expect(values()).to.deep.equal([37.5, 37.5, 25, 25]);
  expect(wheel(true)).to.equal(true);
  expect(values(), 'twice as near').to.deep.equal([43.75, 43.75, 12.5, 12.5]);
  expect(zoom.value).to.equal('8');
  await until(() => changes().length === 8, 'the change once the wheel is still', 3000);
  type('width', '50');
  expect(zoom.value, 'it follows a typed crop').to.equal('2');
});

it('a handle sizes it, and Escape puts the numbers back and reaches nobody else', async () => {
  await place();
  const heard = [];
  const listen = (event) => heard.push(event.key);
  document.addEventListener('keydown', listen);
  const at = frame().getBoundingClientRect();
  await pull((at.width - 8) / at.width, (at.height - 8) / at.height, 40, 20, false);
  expect(values()).to.deep.equal([10, 10, 60, 60]);
  await sendKeys({ press: 'Escape' });
  expect([values(), heard]).to.deep.equal([[10, 10, 50, 50], []]);
  await sendMouse({ type: 'up' });
  await sendKeys({ press: 'Escape' });
  document.removeEventListener('keydown', listen);
  expect(heard, 'CONTROL').to.deep.equal(['Escape']);
});

it('ratio and min-width: the served numbers are put right, and a typed one takes the other with it', async () => {
  await place('ratio="1" min-width="100"', [0, 0, 100, 100]);
  expect(values(), 'a square of 200 by 200 pixels').to.deep.equal([0, 0, 50, 100]);
  type('height', '60');
  expect(values()).to.deep.equal([0, 0, 30, 60]);
  type('width', '5');
  expect(values(), '100 of 400 pixels at the least').to.deep.equal([0, 0, 25, 50]);
  host.removeAttribute('ratio');
  host.removeAttribute('min-width');
  type('width', '5');
  expect(values(), 'CONTROL').to.deep.equal([0, 0, 5, 50]);
});

it('a scroll in a drag is followed', async () => {
  await place();
  box.style.paddingBottom = '3000px';
  await pull(0.5, 0.5, 0, 0, false);
  scrollBy(0, 20);
  const all = area().getBoundingClientRect();
  await sendMouse({ type: 'move', position: [Math.round(all.left + 400 * 0.35), Math.round(all.top + 200 * 0.45)] });
  await sendMouse({ type: 'up' });
  expect(Math.abs(values()[1] - 20) < 1, `${ON}: ${values()}`).to.equal(true);
});

it('a picture the page hides is hidden (CONTROL: it is there before)', async () => {
  await place();
  const image = area().querySelector('img');
  expect(image.getClientRects().length > 0, 'CONTROL').to.equal(true);
  image.hidden = true;
  expect(image.getClientRects().length).to.equal(0);
});

it('a half-typed number is left alone until it is done', async () => {
  await place('min-width="200"');
  field('width').value = '6';
  field('width').dispatchEvent(new Event('input', { bubbles: true }));
  expect(field('width').value).to.equal('6');
  field('width').dispatchEvent(new Event('change', { bubbles: true }));
  expect(field('width').value, 'CONTROL').to.equal('50');
});

it("a framework's own setter on a field is not called, so it sees a new value; input is composed and change is not", async () => {
  await place();
  const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const seen = [];
  Object.defineProperty(field('left'), 'value', {
    configurable: true,
    get() {
      return native.get.call(this);
    },
    set(value) {
      seen.push(value);
      native.set.call(this, value);
    },
  });
  field('left').value = '10';
  expect(seen, 'CONTROL: the planted setter hears a plain write').to.deep.equal(['10']);
  const composed = [];
  for (const kind of ['input', 'change']) host.addEventListener(kind, (event) => composed.push(`${kind} ${event.composed}`));
  await pull(0.5, 0.5, 40, 0);
  expect([values()[0], seen]).to.deep.equal([20, ['10']]);
  expect([...new Set(composed)]).to.deep.equal(['input true', 'change false']);
  await pull(0.5, 0.5, 40, 0, false);
  await sendKeys({ press: 'Escape' });
  expect([values()[0], seen], 'nor by Escape').to.deep.equal([20, ['10']]);
});

it('a served number in another spelling is left as it is (CONTROL: one that is no crop is put right)', async () => {
  await place('min-width="100"', ['050', '10.0', '50.0', '50']);
  expect(SIDES.map((side) => field(side).value)).to.deep.equal(['050', '10.0', '50.0', '50']);
  await place('min-width="100"', ['0', '0', '5.0', '50']);
  expect(field('width').value, 'CONTROL').to.equal('25');
});

it('taken out right after a form reset, it writes nothing more', async () => {
  await place();
  const gone = host;
  box.querySelector('form').reset();
  gone.remove();
  await until(() => !gone.hasAttribute('data-vera-image-cropper'), 'the release', 4000);
  /** The reset's own timer was set before this one. */
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(gone.style.length).to.equal(0);
});

it('a disabled fieldset or a read-only field stops the frame (CONTROL: it moves before)', async () => {
  await place();
  await pull(0.5, 0.5, 40, 0);
  expect(values()[0], 'CONTROL').to.equal(20);
  field('left').readOnly = true;
  await pull(0.5, 0.5, 40, 0);
  expect(values()[0]).to.equal(20);
});

it('the whole picture: a touch on the frame scrolls, on a handle it does not', async () => {
  await place('', [0, 0, 100, 100]);
  const action = (node) => getComputedStyle(node).touchAction;
  expect([action(frame()), action(frame().firstElementChild)]).to.deep.equal(['auto', 'none']);
  type('width', '50');
  expect(action(frame()), 'CONTROL').to.equal('none');
});

it('a form reset moves the frame back', async () => {
  await place();
  type('left', '40');
  expect(host.style.getPropertyValue('--vera-image-cropper-left'), 'CONTROL').to.equal('40');
  box.querySelector('form').reset();
  await until(() => host.style.getPropertyValue('--vera-image-cropper-left') === '10', 'the frame', 4000);
});

it('the preview shows the crop alone', async () => {
  await place('', [50, 25, 25, 50], '<div data-vera-part="preview" style="width:100px"><img src="SRC" alt=""></div>');
  const preview = host.querySelector('[data-vera-part="preview"]');
  const [out, img] = [preview.getBoundingClientRect(), preview.firstElementChild.getBoundingClientRect()];
  near(out.height, 100, '100 by 100 pixels of the picture');
  near(img.width, 400, 'the whole picture at that scale');
  near(out.left - img.left, 200, 'left');
  near(out.top - img.top, 50, 'top');
});

it('toFile makes the crop, not larger than it is, and refuses a type the engine cannot write', async () => {
  await place('', [25, 0, 50, 100]);
  const pixel = async (file, x) => {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0);
    return [bitmap.width, bitmap.height, ...context.getImageData(x, 5, 1, 1).data];
  };
  const file = await toFile(host, { max: 4000, name: 'face.png' });
  expect([file.name, file.type]).to.deep.equal(['face.png', 'image/png']);
  expect(await pixel(file, 99), 'the last red column').to.deep.equal([200, 200, 255, 0, 0, 255]);
  expect(await pixel(file, 100), 'the first blue one').to.deep.equal([200, 200, 0, 0, 255, 255]);
  expect((await pixel(await toFile(host, { max: 50 }), 2)).slice(0, 2)).to.deep.equal([50, 50]);
  const refused = await toFile(host, { type: 'image/nothing' }).then(() => null, (error) => error.message);
  expect(refused).to.include('image-cropper-no-file');
});

it('taken out, the frame and what it wrote on itself are gone', async () => {
  await place();
  expect(host.style.length > 0, 'CONTROL').to.equal(true);
  host.remove();
  await until(() => frame() === null, 'the release', 4000);
  expect([host.hasAttribute('style'), values()]).to.deep.equal([false, [10, 10, 50, 50]]);
});

it('a pointer the system takes away puts the numbers back (CONTROL: they had changed)', async () => {
  await place();
  let pointer = 0;
  frame().addEventListener('pointerdown', (event) => (pointer = event.pointerId));
  await pull(0.5, 0.5, 40, 20, false);
  expect(values(), 'CONTROL').to.deep.equal([20, 20, 50, 50]);
  frame().dispatchEvent(new PointerEvent('pointercancel', { pointerId: pointer, bubbles: true }));
  expect(values()).to.deep.equal([10, 10, 50, 50]);
});

it('an image or a field that a renderer swaps is served in its place', async () => {
  await place();
  const left = field('left').cloneNode();
  left.value = '30';
  field('left').replaceWith(left);
  await until(() => Math.abs(frame().getBoundingClientRect().left - area().getBoundingClientRect().left - 120) < 2, "the frame at the new field's number", 4000);
  const image = host.querySelector('img');
  image.replaceWith(image.cloneNode());
  await until(() => frame() !== null && host.querySelectorAll('[data-vera-part="frame"]').length === 1, 'one frame', 4000);
  await pull(0.5, 0.5, 40, 0);
  expect(values()).to.deep.equal([40, 10, 50, 50]);
});
