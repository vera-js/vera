/**
 * **<vera-color-picker> in the three engines**: the area, the sliders and the field follow each other, gray and black keep the hue,
 * typed text at each way of being done, the order of events, Escape, a disabled field, a reset, and everything given back.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/color-picker/dist/development/vera-color-picker.js';
import { ON } from './engine.js';
import { until } from './until.js';

let box;
let host;
let events;
const field = () => host.querySelector('input:not([type="range"],[type="radio"])');
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const place = async (value = '#3366ff', attributes = '', more = '') => {
  box.innerHTML = `<form style="margin:0"><vera-color-picker ${attributes}><input name="color" value="${value}" ${more}></vera-color-picker><button>Send</button></form>`;
  host = box.querySelector('vera-color-picker');
  await until(() => part('hue') !== null, 'the panel', 4000);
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
  expect(getComputedStyle(host).getPropertyValue('--vera-color-picker-color')).to.equal('#ff3333');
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
    await until(() => part('hue').disabled, name, 4000);
    field()[name] = false;
    await until(() => !part('hue').disabled, `not ${name}`, 4000);
  }
  slide('hue', '0');
  box.querySelector('form').reset();
  await until(() => part('hue').value === '225', 'the reset', 4000);
});

it('inside a part called "panel" of something else it serves its field (CONTROL: place() alone does)', async () => {
  await place();
  expect(part('hue') !== null, 'CONTROL').to.equal(true);
  box.innerHTML = '<div data-vera-part="panel"><vera-color-picker><input value="teal"></vera-color-picker></div>';
  host = box.querySelector('vera-color-picker');
  await until(() => part('hue') !== null, 'the panel', 4000);
});

it('a text that is no color, where there was none, leaves the field empty, and an empty one has no color to show', async () => {
  await place('');
  expect(host.style.getPropertyValue('--vera-color-picker-color')).to.equal('transparent');
  field().value = 'nothing';
  field().dispatchEvent(new Event('input', { bubbles: true }));
  field().dispatchEvent(new Event('change', { bubbles: true }));
  expect(field().value).to.equal('');
  slide('brightness', '100');
  expect(host.style.getPropertyValue('--vera-color-picker-color'), 'CONTROL').to.equal('#ffffff');
});

it('the same color typed again after the field was emptied is taken', async () => {
  await place('#008080');
  for (const typed of ['', '#008080']) {
    field().value = typed;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    field().dispatchEvent(new Event('change', { bubbles: true }));
  }
  expect([field().value, host.style.getPropertyValue('--vera-color-picker-color')]).to.deep.equal(['#008080', '#008080']);
});

it('after a reset to an empty field a text that is no color leaves it empty (CONTROL: before it, the picked color comes back)', async () => {
  await place('');
  const nonsense = () => {
    field().value = 'nothing';
    field().dispatchEvent(new Event('input', { bubbles: true }));
    field().dispatchEvent(new Event('change', { bubbles: true }));
    return field().value;
  };
  slide('brightness', '100');
  expect(nonsense(), 'CONTROL').to.equal('#ffffff');
  box.querySelector('form').reset();
  await until(() => host.style.getPropertyValue('--vera-color-picker-color') === 'transparent', 'the reset', 4000);
  expect(nonsense()).to.equal('');
});

it('a panel the page hides is hidden (CONTROL: it is there before)', async () => {
  await place();
  expect(part('panel').getClientRects().length > 0, 'CONTROL').to.equal(true);
  part('panel').hidden = true;
  expect(part('panel').getClientRects().length).to.equal(0);
});

it('a fieldset around it that is disabled and enabled again leaves the sliders on', async () => {
  box.innerHTML = '<fieldset disabled><vera-color-picker><input value="teal"></vera-color-picker></fieldset>';
  host = box.querySelector('vera-color-picker');
  await until(() => part('hue') !== null, 'the panel', 4000);
  expect(part('hue').matches(':disabled'), 'CONTROL').to.equal(true);
  box.firstElementChild.disabled = false;
  expect(part('hue').matches(':disabled')).to.equal(false);
});

it('change is owed from where the gesture began, not from the last change', async () => {
  await place('#ff0000');
  field().value = '#00ff00';
  field().dispatchEvent(new Event('input', { bubbles: true }));
  events = [];
  slide('hue', '0');
  expect(events).to.deep.equal(['input #ff0000', 'change #ff0000']);
});

it('in a label around everything a press on the area or the swatch leaves focus off the field (CONTROL: one on the label goes to it)', async () => {
  box.innerHTML = '<label><span id="words">Color</span><vera-color-picker><input value="#ff0000"></vera-color-picker></label>';
  host = box.querySelector('vera-color-picker');
  await until(() => part('hue') !== null, 'the panel', 4000);
  const press = async (node) => {
    const rect = node.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)] });
  };
  await press(part('area'));
  expect(document.activeElement === part('saturation'), `${ON}: the area`).to.equal(true);
  await press(part('swatch'));
  expect(document.activeElement === field(), `${ON}: the swatch`).to.equal(false);
  await press(box.querySelector('#words'));
  expect(document.activeElement === field(), `${ON}: CONTROL`).to.equal(true);
});

it('the sliders are in a group named as the field', async () => {
  box.innerHTML = '<vera-color-picker><label>Brand <input value="teal"></label></vera-color-picker>';
  host = box.querySelector('vera-color-picker');
  await until(() => part('panel')?.getAttribute('aria-label') === 'Brand', 'the name', 4000);
  expect(part('panel').getAttribute('role')).to.equal('group');
});

it('in the area Left and Right are saturation, Up and Down brightness, from either slider, and focus goes to the one that moved', async () => {
  await place('#804040');
  expect(['saturation', 'brightness'].map((name) => part(name).value), 'CONTROL').to.deep.equal(['50', '50']);
  part('saturation').focus();
  for (const [key, name, s, v] of [['ArrowUp', 'brightness', '50', '51'], ['ArrowLeft', 'saturation', '49', '51'], ['ArrowRight', 'saturation', '50', '51'], ['ArrowDown', 'brightness', '50', '50']]) {
    events = [];
    await sendKeys({ press: key });
    expect([part('saturation').value, part('brightness').value], `${ON}: ${key}`).to.deep.equal([s, v]);
    expect(document.activeElement === part(name), `${ON}: ${key}: focus`).to.equal(true);
    expect(events.map((each) => each.split(' ')[0]), key).to.deep.equal(['input', 'change']);
  }
});

it('a field disabled in a drag is written no more', async () => {
  await place('#ff0000');
  await sendMouse({ type: 'move', position: at(0.5, 0.5) });
  await sendMouse({ type: 'down' });
  const now = field().value;
  expect(now === '#ff0000', 'CONTROL').to.equal(false);
  field().disabled = true;
  await sendMouse({ type: 'move', position: at(0.1, 0.1) });
  expect(field().value).to.equal(now);
  await sendMouse({ type: 'up' });
});

it('a scroll in a drag is followed', async () => {
  await place('#ff0000');
  box.style.paddingBottom = '3000px';
  await sendMouse({ type: 'move', position: at(0.5, 0.9) });
  await sendMouse({ type: 'down' });
  scrollBy(0, 40);
  const [x, y] = at(0.5, 0.5);
  await sendMouse({ type: 'move', position: [x, y] });
  await sendMouse({ type: 'up' });
  expect(Math.abs(Number(part('brightness').value) - 50) < 2, `${ON}: ${part('brightness').value}`).to.equal(true);
});

it('what the page wrote on the element meanwhile stays when it is taken out', async () => {
  await place();
  host.style.setProperty('--vera-color-picker-color', 'red');
  host.remove();
  await until(() => part('panel') === null, 'the release', 4000);
  expect([host.style.length, host.style.getPropertyValue('--vera-color-picker-color')]).to.deep.equal([1, 'red']);
});

it('taken out, the panel and what it wrote on itself are gone, and the field is as it was', async () => {
  await place('teal');
  expect(host.style.length > 0, 'CONTROL').to.equal(true);
  host.remove();
  await until(() => part('panel') === null, 'the release', 4000);
  expect([host.hasAttribute('style'), field().value]).to.deep.equal([false, 'teal']);
});

it('the screen button writes the color and keeps the opacity, and an answer after the element is gone writes nothing', async () => {
  const had = Object.getOwnPropertyDescriptor(window, 'EyeDropper');
  let answer;
  Object.defineProperty(window, 'EyeDropper', {
    configurable: true,
    value: class {
      open() {
        return new Promise((resolve) => (answer = resolve));
      }
    },
  });
  try {
    await place('#3366ff80', 'alpha');
    part('pick').click();
    answer({ sRGBHex: '#ff0000' });
    await until(() => events.includes('change #ff000080'), 'the picked color', 4000);
    part('pick').click();
    const gone = field();
    host.remove();
    await until(() => host.querySelector('[data-vera-part]') === null, 'the panel to go', 4000);
    answer({ sRGBHex: '#00ff00' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(gone.value).to.equal('#ff000080');
  } finally {
    if (had === undefined) delete window.EyeDropper;
    else Object.defineProperty(window, 'EyeDropper', had);
  }
});

it('a pointer the system takes away puts the color back (CONTROL: it had changed)', async () => {
  await place();
  let pointer = 0;
  part('area').addEventListener('pointerdown', (event) => (pointer = event.pointerId));
  await sendMouse({ type: 'move', position: at(0.2, 0.2) });
  await sendMouse({ type: 'down' });
  expect(field().value, 'CONTROL').not.to.equal('#3366ff');
  part('area').dispatchEvent(new PointerEvent('pointercancel', { pointerId: pointer, bubbles: true }));
  expect(field().value).to.equal('#3366ff');
});

it('a reset that is canceled changes nothing (CONTROL: one that is not is followed)', async () => {
  await place();
  slide('hue', '0');
  addEventListener('reset', (event) => event.preventDefault(), { once: true });
  field().value = 'lime';
  box.querySelector('form').reset();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(part('hue').value, 'the text is not read by a reset that was none').to.equal('0');
  box.querySelector('form').reset();
  await until(() => part('hue').value === '225', 'CONTROL: the reset', 4000);
});

const SWATCHES =
  '<fieldset data-vera-part="swatches"><legend>Brand</legend>' +
  [['Rose', '#e11d48'], ['Teal', 'teal'], ['Sky', 'hsl(200 100% 50%)']].map(([name, value]) => `<label><input type="radio" name="swatch" value="${value}"> ${name}</label>`).join('') +
  '</fieldset>';
const placeSwatches = async (value = '#e11d48') => {
  box.innerHTML = `<form style="margin:0"><vera-color-picker><input name="color" value="${value}">${SWATCHES}</vera-color-picker><button>Send</button></form>`;
  host = box.querySelector('vera-color-picker');
  await until(() => part('hue') !== null, 'the panel', 4000);
  events = [];
  for (const type of ['input', 'change']) host.addEventListener(type, (event) => event.target === field() && events.push(`${type} ${field().value}`));
};
const chosen = () => host.querySelector('input[type="radio"]:checked')?.value ?? null;

it('a swatch pressed writes its color as a drag does, a drag takes the mark off, and a color of another spelling puts it on', async () => {
  await placeSwatches();
  expect(chosen(), `${ON}: the served color`).to.equal('#e11d48');
  const press = async (name) => {
    const rect = [...host.querySelectorAll('label')].find((each) => each.textContent.includes(name)).querySelector('input').getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)] });
  };
  await press('Teal');
  expect([field().value, chosen(), events], ON).to.deep.equal(['#008080', 'teal', ['input #008080', 'change #008080']]);
  await press('Teal');
  expect(events.length, 'pressed again it is no change').to.equal(2);
  slide('hue', '10');
  expect(chosen(), `${ON}: a slider`).to.equal(null);
  field().value = '#00aaff';
  field().dispatchEvent(new Event('input', { bubbles: true }));
  expect(chosen(), `${ON}: typed`).to.equal('hsl(200 100% 50%)');
});

it("the group's own arrow keys choose, and what is sent of the two is one color", async () => {
  await placeSwatches();
  host.querySelector('input[type="radio"]').focus();
  await sendKeys({ press: 'ArrowRight' });
  await until(() => field().value === '#008080', () => `${ON}: the next swatch, not ${field().value}`, 4000);
  expect(document.activeElement.value, `${ON}: focus goes along`).to.equal('teal');
  const sent = () => {
    const data = new FormData(box.firstElementChild);
    return [data.get('color'), data.get('swatch')];
  };
  expect(sent()).to.deep.equal(['#008080', 'teal']);
  slide('hue', '10');
  expect(sent()[1], 'CONTROL: of no swatch, none is sent').to.equal(null);
});
