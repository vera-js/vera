/**
 * **A turned picture in the three engines**: the pixels `toFile` makes on each quarter, the picture as it is seen in its box and in the
 * preview, and a drag of the frame over it. The picture has a color in each corner, so a wrong turn, or one the other way, is another color.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/image-cropper/dist/development/vera-image-cropper.js';
import { toFile } from '../../packages/components/image-cropper/dist/development/vera-image-cropper-export.js';
import { ON } from './engine.js';
import { until } from './until.js';

const SIDES = ['left', 'top', 'width', 'height'];
const COLORS = { red: [255, 0, 0], lime: [0, 255, 0], blue: [0, 0, 255], yellow: [255, 255, 0] };
/** 40 by 20, or as many times that: red and lime above, blue and yellow below. */
const picture = (times) => {
  const canvas = document.createElement('canvas');
  canvas.width = 40 * times;
  canvas.height = 20 * times;
  const context = canvas.getContext('2d');
  context.scale(times, times);
  Object.keys(COLORS).forEach((color, i) => {
    context.fillStyle = color;
    context.fillRect((i % 2) * 20, Math.floor(i / 2) * 10, 20, 10);
  });
  return canvas.toDataURL();
};

let box;
let host;
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const values = () => SIDES.map((side) => Number(part(side).value));
const place = async (turn = 0, crop = [0, 0, 100, 100], more = '', times = 1) => {
  const src = picture(times);
  box.innerHTML = `<vera-image-cropper><div data-vera-part="picture"><img src="${src}" alt="" draggable="false"></div>
    ${SIDES.map((side, i) => `<input type="number" step="any" data-vera-part="${side}" value="${crop[i]}">`).join('')}
    <input type="number" data-vera-part="turn" value="${turn}"><button type="button" data-vera-part="turn-left" hidden>L</button><button type="button" data-vera-part="turn-right" hidden>R</button>${more.replace('SRC', src)}</vera-image-cropper>`;
  host = box.querySelector('vera-image-cropper');
  await until(() => part('frame') !== null && !['', 'auto'].includes(host.style.getPropertyValue('--vera-image-cropper-ratio')), 'the picture', 4000);
};
/** A file's size, and the names of the colors in its four corners, or the numbers where one is none of them. */
const read = async (file) => {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  context.drawImage(bitmap, 0, 0);
  const at = (x, y) => {
    const pixel = [...context.getImageData(x, y, 1, 1).data];
    return Object.keys(COLORS).find((color) => pixel[3] === 255 && COLORS[color].every((value, i) => value === pixel[i])) ?? pixel.join(' ');
  };
  const [right, bottom] = [canvas.width - 1, canvas.height - 1];
  return [canvas.width, canvas.height, at(0, 0), at(right, 0), at(0, bottom), at(right, bottom)];
};
/** Clockwise. The corners from the top left, by rows. */
const TURNED = {
  0: [40, 20, 'red', 'lime', 'blue', 'yellow'],
  90: [20, 40, 'blue', 'red', 'yellow', 'lime'],
  180: [40, 20, 'yellow', 'blue', 'lime', 'red'],
  270: [20, 40, 'lime', 'yellow', 'red', 'blue'],
};
const near = (a, b, what) => expect(Math.abs(a - b) < 1, `${ON}: ${what}: ${a}, not ${b}`).to.equal(true);

beforeEach(() => {
  scrollTo(0, 0);
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(async () => {
  await resetMouse();
  box.remove();
});

it('toFile makes each quarter as it is seen, to its corner pixels (CONTROL: the four are four pictures)', async () => {
  await place();
  for (const turn of [0, 90, 180, 270]) {
    expect(await read(await toFile(host)), `${ON}: ${turn}`).to.deep.equal(TURNED[turn]);
    part('turn-right').click();
  }
  expect(part('turn').value, 'round again').to.equal('0');
  expect(new Set(Object.values(TURNED).map(String)).size, 'CONTROL').to.equal(4);
});

it('a crop keeps its part of the picture through every turn: the yellow corner stays yellow, at its own size', async () => {
  await place(0, [50, 50, 50, 50]);
  for (const [w, h] of [[20, 10], [10, 20], [20, 10], [10, 20]]) {
    expect(await read(await toFile(host)), `${ON}: ${part('turn').value}`).to.deep.equal([w, h, 'yellow', 'yellow', 'yellow', 'yellow']);
    part('turn-left').click();
  }
  await place(90, [50, 50, 50, 50]);
  expect((await read(await toFile(host)))[2], 'CONTROL: the same numbers, served with a turn, are of the turned picture').to.equal('lime');
});

it('on its side the box has the shape that is seen, the picture fills it, and the frame lies where the numbers say, also when it is narrow', async () => {
  await place(0, [0, 0, 50, 25]);
  const size = (node) => node.getBoundingClientRect();
  near(size(part('picture')).width, 40, 'CONTROL: upright');
  part('turn-right').click();
  /** No narrower: the frame is a quarter of it, and has a border of 2 pixels at each side. */
  for (const limit of ['', '16px']) {
    part('picture').style.maxInlineSize = limit;
    const [all, img, frame] = [part('picture'), part('picture').querySelector('img'), part('frame')].map(size);
    near(all.width, limit === '' ? 20 : 16, 'the width');
    near(all.height, 2 * all.width, 'the height');
    for (const side of ['left', 'top', 'width', 'height']) near(img[side], all[side], `the picture's ${side}`);
    /** The top left piece is at the top right. */
    near(frame.right, all.right, 'the frame at the right');
    near(frame.top, all.top, 'the frame at the top');
    near(frame.height, all.height / 2, "the frame's height");
  }
});

it('the turn is clockwise on the page, as in the file', async () => {
  await place(90);
  const { a, b, c, d } = new DOMMatrix(`rotate(${getComputedStyle(part('picture').querySelector('img')).rotate})`);
  expect([a, b, c, d].map(Math.round).map((value) => value + 0), ON).to.deep.equal([0, 1, -1, 0]);
  part('turn-left').click();
  expect(getComputedStyle(part('picture').querySelector('img')).rotate, 'CONTROL: upright has none').to.equal('none');
});

it('the preview shows the turned crop alone', async () => {
  await place(90, [50, 25, 50, 25], '<div data-vera-part="preview" style="width:100px"><img src="SRC" alt=""></div>');
  const [out, img] = [part('preview'), part('preview').firstElementChild].map((node) => node.getBoundingClientRect());
  /** 10 by 10 pixels of 20 by 40, ten times as large. */
  near(out.height, 100, 'the shape of the crop');
  near(img.width, 200, 'the whole turned picture across');
  near(img.height, 400, 'and down');
  near(out.left - img.left, 100, 'left');
  near(out.top - img.top, 100, 'top');
});

it('a drag over a turned picture goes with the pointer', async () => {
  await place(90, [0, 0, 50, 50], '', 10);
  const frame = part('frame').getBoundingClientRect();
  const all = part('picture').getBoundingClientRect();
  const from = [Math.round(frame.left + frame.width / 2), Math.round(frame.top + frame.height / 2)];
  await sendMouse({ type: 'move', position: from });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [from[0] + Math.round(all.width / 4), from[1] + Math.round(all.height / 4)] });
  await sendMouse({ type: 'up' });
  const [left, top, width, height] = values();
  near(left, 25, 'left');
  near(top, 25, 'top');
  expect([width, height]).to.deep.equal([50, 50]);
});
