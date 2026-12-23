/**
 * **The OKLCH area in the three engines**: what is painted is the color that a point gives, what sRGB has not is left to the hatch, the thumb stands on
 * the color that is written, and keys and the pointer stop at the same edge.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/color-picker/dist/development/vera-color-picker-oklch.js';
import { ON } from './engine.js';
import { until } from './until.js';

let box;
let host;
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const field = () => host.querySelector('input:not([type="range"])');
const place = async (value = '#3366ff', attributes = 'space="oklch"') => {
  box.innerHTML = `<vera-color-picker ${attributes}><input value="${value}"></vera-color-picker>`;
  host = box.firstElementChild;
  await until(() => part('hue') !== null, 'the panel', 4000);
};
const at = (x, y) => {
  const rect = part('area').getBoundingClientRect();
  return [Math.round(rect.left + rect.width * x), Math.round(rect.top + rect.height * y)];
};
const press = async (x, y) => sendMouse({ type: 'click', position: at(x, y) });
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The painted pixel at a point of the area, 0 to 1 each way. */
const painted = (x, y) => {
  const canvas = part('area').querySelector('canvas');
  return [...canvas.getContext('2d').getImageData(Math.round(x * (canvas.width - 1)), Math.round(y * (canvas.height - 1)), 1, 1).data];
};
/** Where the thumb's middle is in the area, 0 to 1 each way. */
const thumb = () => {
  const [all, own] = [part('area'), part('thumb')].map((node) => node.getBoundingClientRect());
  return [(own.left + own.width / 2 - all.left) / all.width, (own.top + own.height / 2 - all.top) / all.height];
};
beforeEach(() => {
  scrollTo(0, 0);
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(async () => {
  await resetMouse();
  box.remove();
});

it('a point that is painted gives the color painted there, at each of four hues', async () => {
  await place();
  for (const hue of ['30', '142', '265', '328']) {
    part('hue').value = hue;
    part('hue').dispatchEvent(new Event('input', { bubbles: true }));
    const [r, g, b, alpha] = painted(0.25, 0.4);
    expect(alpha, `${ON}: CONTROL: ${hue} is painted there`).to.equal(255);
    await press(0.25, 0.4);
    const now = rgb(field().value);
    /** A pixel of the ground is about one percent of the area. */
    expect([r, g, b].every((value, i) => Math.abs(value - now[i]) < 12), `${ON}: ${hue}: painted ${[r, g, b]}, written ${now}`).to.equal(true);
  }
});

it('a point sRGB has not is hatched, gives the edge of its lightness, and the thumb stands there', async () => {
  await place();
  expect(painted(0.98, 0.5)[3], `${ON}: nothing is painted there`).to.equal(0);
  expect(getComputedStyle(part('area').querySelector('canvas')).backgroundImage, ON).to.contain('repeating-linear-gradient');
  await press(0.98, 0.5);
  const [x, y] = thumb();
  expect(x > 0.8 && x < 0.9, `${ON}: at 0.85 across, not ${x}`).to.equal(true);
  expect(Math.abs(y - 0.5) < 0.02, `${ON}: at its lightness, not ${y}`).to.equal(true);
  const [r, g, b, alpha] = painted(x - 0.02, y);
  const now = rgb(field().value);
  expect(alpha === 255 && [r, g, b].every((value, i) => Math.abs(value - now[i]) < 30), `${ON}: beside the thumb ${[r, g, b, alpha]}, written ${now}`).to.equal(true);
  /** The arrows stop at the same edge, and one back is one less. */
  const before = field().value;
  const stood = Number(part('saturation').value);
  await sendKeys({ press: 'ArrowRight' });
  expect(field().value, `${ON}: no further`).to.equal(before);
  await sendKeys({ press: 'ArrowLeft' });
  expect(Number(part('saturation').value), `${ON}: one back`).to.equal(stood - 1);
});

it('the hue slider shows its own hues, and an element that does not ask is the plain one (CONTROL)', async () => {
  await place();
  const own = getComputedStyle(part('hue')).backgroundImage;
  await place('#3366ff', '');
  const plain = getComputedStyle(part('hue')).backgroundImage;
  expect([part('area').querySelector('canvas'), plain.includes('rgb(255, 0, 0)'), own.includes('rgb(255, 0, 0)'), own === plain], ON).to.deep.equal([null, true, false, false]);
});
