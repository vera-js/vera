/**
 * **Two fingers on <vera-image-cropper> in the three engines.** No engine here gives two real fingers, so these are pointer events as a touch screen
 * sends them, each to what its finger came down on. Whether an engine leaves the two fingers to the page is not read here: only a phone tells.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/image-cropper/dist/development/vera-image-cropper.js';
import { ON } from './engine.js';
import { until } from './until.js';

const SIDES = ['left', 'top', 'width', 'height'];
let box;
let host;
let events;
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const values = () => SIDES.map((side) => Number(part(side).value));
const changes = () => events.filter((each) => each.startsWith('change'));
/** 400 by 200, so a percent is 4 pixels across and 2 down. */
const place = async (crop, attributes = '') => {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 200;
  box.innerHTML = `<vera-image-cropper ${attributes}><div data-vera-part="picture" style="width:400px"><img src="${canvas.toDataURL()}" alt="" draggable="false"></div>
    ${SIDES.map((side, i) => `<input type="number" step="any" data-vera-part="${side}" value="${crop[i]}">`).join('')}</vera-image-cropper>`;
  host = box.firstElementChild;
  await until(() => part('frame') !== null && !['', 'auto'].includes(host.style.getPropertyValue('--vera-image-cropper-ratio')), 'the picture', 4000);
  events = [];
  for (const type of ['input', 'change']) host.addEventListener(type, (event) => events.push(`${type} ${event.target.getAttribute('data-vera-part')}`));
};
/** A finger at a point of the picture, in percent. */
const finger = (pointerId, target, isPrimary = pointerId === 1) => {
  const send = (type, x, y) => {
    const all = part('picture').getBoundingClientRect();
    const event = new PointerEvent(type, { pointerId, isPrimary, pointerType: 'touch', bubbles: true, cancelable: true, composed: true, button: type === 'pointermove' ? -1 : 0, clientX: all.left + x * 4, clientY: all.top + y * 2 });
    target.dispatchEvent(event);
  };
  return { down: (x, y) => send('pointerdown', x, y), move: (x, y) => send('pointermove', x, y), up: (x, y) => send('pointerup', x, y), cancel: (x, y) => send('pointercancel', x, y) };
};
beforeEach(() => {
  scrollTo(0, 0);
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

it('apart zooms about the point between them and takes the crop along; the end is one change a field', async () => {
  await place([20, 20, 40, 40]);
  const [a, b] = [finger(1, part('picture').querySelector('img')), finger(2, part('picture').querySelector('img'))];
  a.down(25, 40);
  b.down(35, 40);
  expect(values(), 'CONTROL: two fingers down change nothing').to.deep.equal([20, 20, 40, 40]);
  a.move(20, 40);
  b.move(40, 40);
  /** Twice as far, about 30 and 40: a quarter across the crop and half down it. */
  expect(values(), ON).to.deep.equal([25, 30, 20, 20]);
  a.move(30, 60);
  b.move(50, 60);
  expect(values(), `${ON}: along`).to.deep.equal([35, 50, 20, 20]);
  expect(changes(), 'none while it moves').to.deep.equal([]);
  b.up(50, 60);
  expect(changes()).to.deep.equal(['change left', 'change top', 'change width', 'change height']);
});

it('neither finger lifting makes it jump, the one left moves nothing, and a second that comes again goes on from there', async () => {
  for (const first of [0, 1]) {
    await place([20, 20, 40, 40]);
    const all = [finger(1, part('frame')), finger(2, part('frame'))];
    all[0].down(25, 40);
    all[1].down(35, 40);
    all[0].move(20, 40);
    all[1].move(40, 40);
    const now = values();
    expect(now, `${ON}: CONTROL: it zoomed`).to.deep.equal([25, 30, 20, 20]);
    const [gone, left] = [all[first], all[1 - first]];
    gone.up(first === 0 ? 20 : 40, 40);
    expect(values(), `${ON}: finger ${first} lifts`).to.deep.equal(now);
    left.move(60, 60);
    expect(values(), `${ON}: the other moves`).to.deep.equal(now);
    const again = finger(3, part('frame'), false);
    again.down(70, 60);
    expect(values(), `${ON}: another comes`).to.deep.equal(now);
    again.move(80, 60);
    expect(values()[2], `${ON}: and it zooms`).to.equal(10);
    again.up(80, 60);
    left.up(60, 60);
  }
});

it('a second finger on a dragged frame turns the drag into a pinch; its change is owed from before the drag', async () => {
  await place([20, 20, 40, 40]);
  const [a, b] = [finger(1, part('frame')), finger(2, part('frame'))];
  a.down(30, 40);
  a.move(40, 40);
  expect(values(), 'CONTROL: one finger drags').to.deep.equal([30, 20, 40, 40]);
  b.down(60, 40);
  a.move(40, 40);
  expect(values(), `${ON}: no jump`).to.deep.equal([30, 20, 40, 40]);
  b.move(50, 40);
  /** Half as far, about 50 before and 45 now: twice as large, the point still half across and half down. */
  expect(values(), ON).to.deep.equal([5, 0, 80, 80]);
  a.up(40, 40);
  b.up(50, 40);
  expect(changes()).to.deep.equal(['change left', 'change top', 'change width', 'change height']);
});

it('fingers the system takes away put the numbers back, with no change (CONTROL: they had changed)', async () => {
  for (const which of [0, 1]) {
    await place([20, 20, 40, 40]);
    const all = [finger(1, part('frame')), finger(2, part('frame'))];
    all[0].down(25, 40);
    all[1].down(35, 40);
    all[1].move(45, 40);
    expect(values()[2], 'CONTROL').to.equal(20);
    all[which].cancel(25, 40);
    expect([values(), changes()], `${ON}: finger ${which}`).to.deep.equal([[20, 20, 40, 40], []]);
    all[1 - which].cancel(35, 40);
    expect(values(), ON).to.deep.equal([20, 20, 40, 40]);
  }
});

it('a ratio and the least width hold, a mouse is no finger, and a disabled field stops it', async () => {
  await place([0, 0, 50, 100], 'ratio="1" min-width="100"');
  const pinch = () => {
    const [a, b] = [finger(1, part('picture')), finger(2, part('picture'))];
    a.down(20, 50);
    b.down(30, 50);
    b.move(100, 50);
    a.up(20, 50);
    b.up(100, 50);
  };
  part('left').disabled = true;
  pinch();
  expect(values(), 'disabled').to.deep.equal([0, 0, 50, 100]);
  part('left').disabled = false;
  for (const pointerId of [1, 2]) part('picture').dispatchEvent(new PointerEvent('pointerdown', { pointerId, pointerType: 'mouse', bubbles: true, clientX: pointerId * 50 }));
  part('picture').dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, pointerType: 'mouse', bubbles: true, clientX: 300 }));
  expect(values(), 'a mouse').to.deep.equal([0, 0, 50, 100]);
  pinch();
  expect(values().slice(2), `CONTROL: ${ON}`).to.deep.equal([25, 50]);
});

it("over the picture the page's pinch zoom is off and one finger scrolls (CONTROL: beside it nothing is changed)", async () => {
  await place([0, 0, 100, 100]);
  const action = (node) => getComputedStyle(node).touchAction;
  expect([...action(part('picture')).split(' ')].sort(), ON).to.deep.equal(['pan-x', 'pan-y']);
  expect(action(host), 'CONTROL').to.equal('auto');
});
