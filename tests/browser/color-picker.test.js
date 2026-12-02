/**
 * **<vera-color-picker> in the three engines**: the area, the sliders and the field follow each other, gray and black keep the hue,
 * typed text at each way of being done, the order of events, Escape, a disabled field, a reset, and everything given back.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/color-picker/dist/development/vera-color-picker.js';
import { ON } from './engine.js';
import { until as untilWithin } from './until.js';

const until = (predicate, what) => untilWithin(predicate, `${ON}: ${what}`, 4000);
let box;
let host;
let events;
const field = () => host.querySelector('input:not([type="range"])');
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const place = async (value = '#3366ff', attributes = '', more = '') => {
  box.innerHTML = `<form style="margin:0"><vera-color-picker ${attributes}><input name="color" value="${value}" ${more}></vera-color-picker><button>Send</button></form>`;
  host = box.querySelector('vera-color-picker');
  await until(() => part('hue') !== null, 'the panel');
  events = [];
  for (const type of ['input', 'change']) host.addEventListener(type, (event) => events.push(`${type} ${event.target === field() ? field().value : 'RANGE'}`));
};
const slide = (name, value) => {
  part(name).value = value;
  part(name).dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  part(name).dispatchEvent(new Event('change', { bubbles: true }));
};
const at = (x, y) => {
  const rect = part('area').getBoundingClientRect();
  return [Math.round(rect.left + rect.width * x), Math.round(rect.top + rect.height * y)];
};
beforeEach(() => {
  scrollTo(0, 0);
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(async () => {
  await resetMouse();
  box.remove();
});

it('the sliders stand at the field\'s color and say it, and one that moves writes it, input before change', async () => {
  await place();
  expect(['saturation', 'brightness', 'hue'].map((name) => part(name).value)).to.deep.equal(['80', '100', '225']);
  expect(part('hue').getAttribute('aria-valuetext')).to.equal('225°, #3366ff');
  slide('hue', '0');
  expect(events).to.deep.equal(['input #ff3333', 'change #ff3333']);
  expect(getComputedStyle(host).getPropertyValue('--vera-color')).to.equal('#ff3333');
});

it('gray and black keep the hue (CONTROL: another color typed has its own)', async () => {
  await place();
  slide('saturation', '0');
  slide('brightness', '0');
  expect([field().value, part('hue').value]).to.deep.equal(['#000000', '225']);
  slide('brightness', '100');
  slide('saturation', '80');
  expect(field().value).to.equal('#3366ff');
  field().focus();
  field().select();
  await sendKeys({ type: 'lime' });
  expect(part('hue').value, 'CONTROL').to.equal('120');
});

it('typed text is left alone until it is done, by Tab or by Enter before the form is sent', async () => {
  await place();
  for (const key of ['Tab', 'Enter']) {
    field().value = '#3366ff';
    field().dispatchEvent(new Event('input', { bubbles: true }));
    const sent = [];
    box.firstElementChild.addEventListener('submit', (event) => {
      event.preventDefault();
      sent.push(new FormData(event.target).get('color'));
    }, { once: true });
    field().focus();
    field().select();
    await sendKeys({ type: 'teal' });
    expect(field().value).to.equal('teal');
    await sendKeys({ press: key });
    expect(field().value, `${ON}: ${key}`).to.equal('#008080');
    if (key === 'Enter') expect(sent).to.deep.equal(['#008080']);
  }
});

it('a text that is no color becomes the last color, and an empty one stays empty', async () => {
  await place();
  for (const [typed, left] of [['nothing', '#3366ff'], ['currentColor', '#3366ff'], ['inherit', '#3366ff'], ['', '']]) {
    field().value = typed;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    field().dispatchEvent(new Event('change', { bubbles: true }));
    expect(field().value, `${ON}: "${typed}"`).to.equal(left);
  }
});

it('formats and opacity', async () => {
  await place('#ff000080', 'alpha format="rgb"');
  slide('alpha', '25');
  expect(field().value).to.equal('rgb(255 0 0 / 0.25)');
  host.setAttribute('format', 'oklch');
  slide('alpha', '100');
  expect(field().value).to.equal('oklch(0.628 0.2577 29.23)');
  await place('#ff000080');
  slide('hue', '120');
  expect([field().value, part('alpha')], 'without alpha').to.deep.equal(['#00ff00', null]);
});

it('a drag in the area writes as it goes, fires one change, and leaves the keys on a slider', async () => {
  await place('#ff0000');
  await sendMouse({ type: 'move', position: at(0.5, 0.5) });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: at(0, 0) });
  expect(field().value).to.equal('#ffffff');
  expect(events.filter((each) => each.startsWith('change'))).to.deep.equal([]);
  await sendMouse({ type: 'up' });
  expect(events.filter((each) => each.startsWith('change'))).to.deep.equal(['change #ffffff']);
  expect(document.activeElement === part('saturation'), `${ON}: focus`).to.equal(true);
  await sendKeys({ press: 'ArrowRight' });
  expect(part('saturation').value).to.equal('1');
  expect(events.some((each) => each.includes('RANGE')), 'no event of a slider leaves').to.equal(false);
});

it('Escape in a drag puts the color back', async () => {
  await place('teal');
  await sendMouse({ type: 'move', position: at(0.5, 0.5) });
  await sendMouse({ type: 'down' });
  expect(field().value === 'teal', 'CONTROL').to.equal(false);
  await sendKeys({ press: 'Escape' });
  expect(field().value).to.equal('teal');
  await sendMouse({ type: 'up' });
  expect([field().value, events.filter((each) => each.startsWith('change'))]).to.deep.equal(['teal', []]);
});

it('a disabled or read-only field stops the sliders, and a reset is followed', async () => {
  await place('#3366ff');
  expect(part('hue').disabled, 'CONTROL').to.equal(false);
  for (const name of ['disabled', 'readOnly']) {
    field()[name] = true;
    await until(() => part('hue').disabled, name);
    field()[name] = false;
    await until(() => !part('hue').disabled, `not ${name}`);
  }
  slide('hue', '0');
  box.querySelector('form').reset();
  await until(() => part('hue').value === '225', 'the reset');
});

it('taken out, the panel and what it wrote on itself are gone, and the field is as it was', async () => {
  await place('teal');
  expect(host.style.length > 0, 'CONTROL').to.equal(true);
  host.remove();
  await until(() => part('panel') === null, 'the release');
  expect([host.style.length, field().value]).to.deep.equal([0, 'teal']);
});
