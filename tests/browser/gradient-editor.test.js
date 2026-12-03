/**
 * **<vera-gradient-editor> in the three engines**: one edit writes one token, stops pass each other and come back, drag-off and Escape,
 * undo, what is drawn and what is never fetched, the options, a disabled field, a reset, and everything given back.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/gradient-editor/dist/development/vera-gradient-editor.js';
import { ON } from './engine.js';
import { failedLoad, until } from './until.js';

const THREE = 'linear-gradient(90deg, #ff0000 0%, #00ff00 50%, #0000ff 100%)';

let box;
let host;
let events;
const field = () => host.querySelector('input[name="bg"]');
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const all = (name) => [...host.querySelectorAll(`[data-vera-part="${name}"]`)];
const place = async (value = THREE, attributes = '', more = '') => {
  box.innerHTML = `<form style="margin:0"><vera-gradient-editor ${attributes}><input name="bg" aria-label="Background" ${more}></vera-gradient-editor><button>Send</button></form>`;
  host = box.querySelector('vera-gradient-editor');
  field().setAttribute('value', value);
  await until(() => part('bar') !== null, 'the panel', 4000);
  await until(() => part('stops').hidden === !value.includes('gradient'), 'the value to be read', 4000);
  events = [];
  for (const type of ['input', 'change']) host.addEventListener(type, (event) => events.push(`${type}${event.target === field() ? '' : ' OTHER'}`));
};
/** A color input where the engine has one: Playwright's WebKit on Windows does not, and the element's is a text there, with the same value. */
const COLOR = Object.assign(document.createElement('input'), { type: 'color' }).type;
const say = (control, value) => {
  control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  control.dispatchEvent(new Event('change', { bubbles: true }));
};
const at = (x, y = 0.5) => {
  const rect = part('bar').getBoundingClientRect();
  return [Math.round(rect.left + rect.width * x), Math.round(rect.top + rect.height * y)];
};
const drag = async (from, ...to) => {
  await sendMouse({ type: 'move', position: at(from) });
  await sendMouse({ type: 'down' });
  for (const each of to) await sendMouse({ type: 'move', position: at(...[each].flat()) });
};
/** The stops as "color position", from the field's text. */
const stops = () => [...field().value.matchAll(/(#[0-9a-f]+)\s+([\d.]+)%/gi)].map(([, color, value]) => [color, Math.round(Number(value))]);
const near = (found, wanted) => {
  expect(found.map(([color]) => color), ON).to.deep.equal(wanted.map(([color]) => color));
  found.forEach(([, value], i) => expect(value, `${ON}: ${found}`).to.be.closeTo(wanted[i][1], 2));
};
beforeEach(() => {
  scrollTo(0, 0);
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(async () => {
  await resetMouse();
  box.remove();
});

it('a position, a color and a removal write their own token, input before change', async () => {
  const text = 'radial-gradient( circle at 20% 30%,#ff0000,  35%, light-dark(#0000ff, #000080) 20px /* c */, var(--x, red) 90%)';
  await place(text);
  expect(all('color').map((node) => [node.type, node.value])).to.deep.equal([[COLOR, '#ff0000'], ['text', 'light-dark(#0000ff, #000080)'], ['text', 'var(--x, red)']]);
  expect(all('position').map((node) => node.getAttribute('aria-label'))).to.deep.equal(['Position of stop 1, %', 'Midpoint 1, %', 'Position of stop 2, px', 'Position of stop 3, %']);
  say(all('position')[1], '40');
  expect(field().value).to.equal(text.replace('35%', '40%'));
  expect(events).to.deep.equal(['input', 'change']);
  say(all('position')[2], '25');
  say(all('color')[0], '#123456');
  expect(field().value).to.equal(text.replace('35%', '40%').replace('20px', '25px').replace('#ff0000', '#123456'));
  say(all('color')[1], 'red 10%');
  expect(field().value, 'two tokens are no color').to.contain('light-dark(#0000ff, #000080)');
});

it('opening and leaving it writes nothing', async () => {
  const text = 'linear-gradient( To Right Top,RED,  blue)';
  await place(text);
  for (const control of host.querySelectorAll('[data-vera-part="panel"] :is(input,select,button)')) {
    control.focus();
    control.blur();
  }
  expect(field().value).to.equal(text);
  expect(events).to.deep.equal([]);
  say(all('position')[1], '80');
  expect(field().value, 'CONTROL').to.equal('linear-gradient( To Right Top,RED,  blue 80%)');
});

it('a drag passes another stop and comes back, fires one change, and leaves the keys in its row', async () => {
  await place();
  await drag(0.5, 0.6, 0.97);
  near(stops(), [['#ff0000', 0], ['#00ff00', 97], ['#0000ff', 100]]);
  await sendMouse({ type: 'move', position: at(0.2) });
  near(stops(), [['#ff0000', 0], ['#00ff00', 20], ['#0000ff', 100]]);
  await sendMouse({ type: 'up' });
  await until(() => events.includes('change'), 'the change', 4000);
  expect(events.filter((each) => each === 'change')).to.have.length(1);
  expect(document.activeElement === all('position')[1], `${ON}: focus`).to.equal(true);
  await drag(0.2, 0.1, 0);
  await sendMouse({ type: 'up' });
  await drag(1, 0.5);
  near(stops().slice(-1), [['#0000ff', 50]]);
  await sendMouse({ type: 'up' });
});

it('a stop dragged over two others changes places with both, and its row goes with it', async () => {
  await place('linear-gradient(#ff0000 10%, #00ff00 50%, #0000ff 80%)');
  const row = all('stop')[0];
  await drag(0.1, 0.5, 0.95);
  near(stops(), [['#00ff00', 50], ['#0000ff', 80], ['#ff0000', 95]]);
  await sendMouse({ type: 'up' });
  await until(() => all('stop')[2] === row, 'the row at its new place', 4000);
  expect(row.contains(document.activeElement), `${ON}: focus`).to.equal(true);
  expect(all('color').map((node) => node.value)).to.deep.equal(['#00ff00', '#0000ff', '#ff0000']);
});

it('far off the bar a stop only looks gone, back on it is there, and let go there it is removed, with an undo', async () => {
  await place();
  await drag(0.5, 0.52, [0.52, 6]);
  expect(part('bar').hasAttribute('data-away'), 'away').to.equal(true);
  expect(stops(), 'still in the text').to.have.length(3);
  await sendMouse({ type: 'move', position: at(0.5) });
  expect(part('bar').hasAttribute('data-away'), 'back').to.equal(false);
  await sendMouse({ type: 'move', position: at(0.5, 6) });
  await sendMouse({ type: 'up' });
  await until(() => stops().length === 2, 'the removal', 4000);
  expect(all('stop')).to.have.length(2);
  expect(part('undo').hidden).to.equal(false);
  part('undo').click();
  expect(field().value).to.equal(THREE);
  expect(part('undo').hidden).to.equal(true);
  expect(document.activeElement === part('add'), `${ON}: focus`).to.equal(true);
});

it('Escape and a canceled pointer put the text back, and a dialog around it stays open', async () => {
  await place();
  await drag(0.5, 0.9);
  expect(field().value, 'CONTROL').not.to.equal(THREE);
  await sendKeys({ press: 'Escape' });
  expect(field().value).to.equal(THREE);
  await sendMouse({ type: 'up' });
  expect(events, 'back where it was').not.to.include('change');
  let pointer = 0;
  part('bar').addEventListener('pointerdown', (event) => (pointer = event.pointerId));
  await drag(0.25, 0.3);
  expect(all('stop'), 'CONTROL: a press on the bar makes one').to.have.length(4);
  part('bar').dispatchEvent(new PointerEvent('pointercancel', { pointerId: pointer, bubbles: true }));
  expect(field().value).to.equal(THREE);
  expect(all('stop')).to.have.length(3);
});

it('a new stop has the color that is there, and the button puts one in the widest stretch', async () => {
  await place('linear-gradient(#ff0000, #0000ff)');
  part('add').click();
  expect(field().value).to.match(/^linear-gradient\(#ff0000, #(7f|80)00(7f|80) 50%, #0000ff\)$/);
  expect(all('stop')[1].contains(document.activeElement), `${ON}: focus`).to.equal(true);
  await place('linear-gradient(in oklch, #ff0000, #0000ff)');
  part('add').click();
  expect(field().value).to.equal('linear-gradient(in oklch, #ff0000, color-mix(in oklch, #ff0000, #0000ff 50%) 50%, #0000ff)');
  await place('');
  part('add').click();
  expect(field().value).to.equal('linear-gradient(#000000, #ffffff)');
});

it('the last two stops stay, and a removed one gives its focus to its neighbor', async () => {
  await place();
  expect(all('remove').map((node) => node.disabled)).to.deep.equal([false, false, false]);
  all('remove')[1].focus();
  all('remove')[1].click();
  expect(all('remove').map((node) => node.disabled)).to.deep.equal([true, true]);
  expect(part('stops').contains(document.activeElement), `${ON}: focus`).to.equal(true);
});

it('an sRGB color is a color input and an opacity, and each writes the color with the other\'s part (CONTROL: currentColor is a text with none)', async () => {
  await place('linear-gradient(#ff000080, rgb(255 0 0 / .25), currentColor)');
  expect(all('color').map(({ type }) => type)).to.deep.equal([COLOR, COLOR, 'text']);
  expect(all('color').map(({ value }) => value).slice(0, 2)).to.deep.equal(['#ff0000', '#ff0000']);
  expect(all('opacity').map((node) => [node.value, node.getAttribute('aria-label')])).to.deep.equal([['50', 'Opacity of stop 1, %'], ['25', 'Opacity of stop 2, %']]);
  say(all('opacity')[0], '25');
  expect(field().value).to.equal('linear-gradient(#ff000040, rgb(255 0 0 / .25), currentColor)');
  say(all('color')[0], '#00ff00');
  expect(field().value, 'the color keeps its opacity').to.equal('linear-gradient(#00ff0040, rgb(255 0 0 / .25), currentColor)');
  say(all('opacity')[1], '100');
  expect(field().value, 'whole: six digits').to.equal('linear-gradient(#00ff0040, #ff0000, currentColor)');
  say(all('position')[0], '10');
  expect(field().value).to.equal('linear-gradient(#00ff0040 10%, #ff0000, currentColor)');
});

it('a url() and a var() are never drawn or fetched (CONTROL: a plain one is drawn)', async () => {
  await place();
  const drawn = () => [part('preview').firstElementChild, part('bar')].map((node) => node.style.backgroundImage !== '');
  expect(drawn(), 'CONTROL').to.deep.equal([true, true]);
  const url = new URL(`/fetched-${Math.random()}.png`, location.href).href;
  say(field(), `${THREE}, url("${url}")`);
  expect(drawn(), 'url()').to.deep.equal([false, false]);
  expect(all('stop'), 'the list works').to.have.length(3);
  host.style.setProperty('--held', `url("${url}")`);
  say(field(), `${THREE}, var(--held)`);
  expect(drawn(), 'var()').to.deep.equal([false, false]);
  await failedLoad();
  expect(performance.getEntriesByName(url)).to.have.length(0);
});

it('the type, the angle, the center and the space', async () => {
  await place('linear-gradient(to top right, #ff0000 10px, #0000ff)');
  expect([part('angle').value, part('angle').placeholder]).to.deep.equal(['', 'to top right']);
  expect([...part('kind').options].filter(({ disabled }) => disabled).map(({ value }) => value), 'a conic has no px').to.deep.equal(['conic', 'repeating-conic']);
  say(part('angle'), '45');
  expect(field().value).to.equal('linear-gradient(45deg, #ff0000 10px, #0000ff)');
  say(part('space'), 'oklch');
  expect(field().value).to.equal('linear-gradient(45deg in oklch, #ff0000 10px, #0000ff)');
  say(part('kind'), 'repeating-radial');
  expect(field().value).to.equal('repeating-radial-gradient(in oklch, #ff0000 10px, #0000ff)');
  say(part('across'), '20');
  expect(field().value).to.equal('repeating-radial-gradient(at 20% 50% in oklch, #ff0000 10px, #0000ff)');
  say(part('space'), '');
  expect(field().value).to.equal('repeating-radial-gradient(at 20% 50%, #ff0000 10px, #0000ff)');
});

it('the dial turns, and Shift goes by 15', async () => {
  await place();
  const rect = part('dial').getBoundingClientRect();
  const to = (x, y) => [Math.round(rect.left + rect.width / 2 + x), Math.round(rect.top + rect.height / 2 + y)];
  await sendMouse({ type: 'move', position: to(0, -8) });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: to(0, 100) });
  expect(field().value).to.equal(THREE.replace('90deg', '180deg'));
  await sendKeys({ down: 'Shift' });
  await sendMouse({ type: 'move', position: to(100, 90) });
  await sendKeys({ up: 'Shift' });
  await sendMouse({ type: 'up' });
  expect(field().value).to.equal(THREE.replace('90deg', '135deg'));
});

it('a drag writes no label it already has, and a text that stays bad is marked once (CONTROL: a stop added names its row, and good text takes the mark off)', async () => {
  await place();
  const written = [];
  const watch = new MutationObserver((records) => written.push(...records.map((record) => record.attributeName)));
  watch.observe(host, { attributes: true, subtree: true, attributeFilter: ['aria-label', 'aria-invalid'] });
  await drag(0.5, 0.55, 0.6, 0.65);
  await sendMouse({ type: 'up' });
  await new Promise((resolve) => setTimeout(resolve, 50));
  watch.takeRecords();
  expect(written.filter((each) => each === 'aria-label'), `${ON}: labels rewritten during a drag`).to.deep.equal([]);
  part('add').click();
  await until(() => all('remove').length === 4, 'the new row', 2000);
  written.push(...watch.takeRecords().map((record) => record.attributeName));
  expect(written.includes('aria-label'), 'CONTROL: the new row is named').to.equal(true);
  written.length = 0;
  for (const text of ['no background', 'no background either', 'still none']) say(field(), text);
  written.push(...watch.takeRecords().map((record) => record.attributeName));
  expect(written.filter((each) => each === 'aria-invalid'), 'marked once').to.have.length(1);
  say(field(), THREE);
  expect(field().hasAttribute('aria-invalid'), 'CONTROL').to.equal(false);
  watch.disconnect();
});

it('the rows are named in the page\'s numerals (CONTROL: Latin in English)', async () => {
  await place(THREE, 'lang="ar-EG" color-text="لون {n}"');
  expect([all('color')[2].getAttribute('aria-label'), all('remove')[2].getAttribute('aria-label')]).to.deep.equal(['لون ٣', 'Remove stop ٣']);
  await place();
  expect(all('remove')[2].getAttribute('aria-label'), 'CONTROL').to.equal('Remove stop 3');
});

it('a text that is no gradient puts the list away, one that is no background is marked, and both stay as typed', async () => {
  await place();
  say(field(), 'red');
  expect([part('stops').hidden, part('add').disabled, field().hasAttribute('aria-invalid'), field().value]).to.deep.equal([true, true, false, 'red']);
  for (const text of ['no background', 'linear-gradient(red, blue', 'linear-gradient(red, blue) /* x']) {
    say(field(), text);
    expect([field().getAttribute('aria-invalid'), field().value]).to.deep.equal(['true', text]);
  }
  expect(CSS.supports('background', 'linear-gradient(red, blue'), 'CONTROL: the engine takes an unclosed one').to.equal(true);
  say(field(), THREE);
  expect([part('stops').hidden, field().hasAttribute('aria-invalid')], 'CONTROL').to.deep.equal([false, false]);
});

it('a disabled or read-only field stops it, and a reset is followed unless it is canceled', async () => {
  await place();
  for (const name of ['disabled', 'readOnly']) {
    field()[name] = true;
    await until(() => part('add').matches(':disabled'), name, 4000);
    await drag(0.5, 0.8);
    await sendMouse({ type: 'up' });
    expect(field().value, name).to.equal(THREE);
    field()[name] = false;
    await until(() => !part('add').matches(':disabled'), `CONTROL: ${name} off`, 4000);
  }
  all('remove')[1].click();
  expect(all('stop')).to.have.length(2);
  addEventListener('reset', (event) => event.preventDefault(), { once: true });
  box.querySelector('form').reset();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(all('stop'), 'canceled').to.have.length(2);
  box.querySelector('form').reset();
  await until(() => all('stop').length === 3, 'the reset', 4000);
});

it('its controls are in no form: none is sent, none makes it invalid, and Enter in one sends nothing', async () => {
  await place();
  const form = box.querySelector('form');
  let sent = 0;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sent++;
  });
  expect([...new FormData(form).keys()]).to.deep.equal(['bg']);
  expect([...form.elements].filter((node) => node.matches('input,select')).length, ON).to.equal(1);
  all('position')[0].focus();
  await sendKeys({ press: 'Enter' });
  expect(sent).to.equal(0);
  field().focus();
  await sendKeys({ press: 'Enter' });
  expect(sent, 'CONTROL').to.equal(1);
});

it('taken out, the panel is gone and the field is as it was', async () => {
  await place();
  say(field(), 'nonsense(');
  expect(field().getAttribute('aria-invalid'), 'CONTROL').to.equal('true');
  const gone = host;
  gone.remove();
  await until(() => gone.querySelector('[data-vera-part]') === null, 'the panel to go', 4000);
  expect([gone.hasAttribute('data-vera-gradient-editor'), gone.querySelector('input').hasAttribute('aria-invalid')]).to.deep.equal([false, false]);
});

it('a key gesture that comes back to where it was ends as the control is left, and the field typed in after it is drawn and kept', async () => {
  await place();
  const position = all('position')[1];
  position.focus();
  position.select();
  await sendKeys({ type: '7' });
  expect(stops()[1][1], 'CONTROL').to.equal(7);
  await sendKeys({ press: 'Backspace' });
  await sendKeys({ type: '50' });
  field().focus();
  field().select();
  await sendKeys({ type: 'linear-gradient(#111111, #222222, #333333)' });
  expect(all('color').map((node) => node.value)).to.deep.equal(['#111111', '#222222', '#333333']);
  say(all('color')[0], '#444444');
  expect(field().value).to.equal('linear-gradient(#444444, #222222, #333333)');
});

it('a stop made by a press and let go far off the bar never was', async () => {
  await place('linear-gradient(#ff0000, #00ff00, #0000ff)');
  await drag(0.25, 0.3, [0.3, 6]);
  expect(part('bar').hasAttribute('data-away'), 'CONTROL').to.equal(true);
  await sendMouse({ type: 'up' });
  expect([field().value, all('stop').length, part('undo').hidden]).to.deep.equal(['linear-gradient(#ff0000, #00ff00, #0000ff)', 3, true]);
  expect(events).not.to.include('change');
});

it('Tab out of a position that passes another stop goes to the next control of its own row', async () => {
  await place('linear-gradient(#ff0000 10%, #00ff00 50%, #0000ff 80%)');
  const row = all('stop')[0];
  all('position')[0].focus();
  all('position')[0].select();
  await sendKeys({ type: '95' });
  await sendKeys({ press: 'Tab' });
  expect(all('stop')[2] === row, 'CONTROL: the row moved').to.equal(true);
  expect(document.activeElement === row.querySelector('[data-vera-part="remove"]'), `${ON}: ${document.activeElement.outerHTML.slice(0, 80)}`).to.equal(true);
});

it('a position that is text takes one token', async () => {
  const text = 'linear-gradient(#ff0000 calc(10% + 1px), #0000ff)';
  await place(text);
  say(all('position')[0], '10%, #00ff00');
  expect(field().value).to.equal(text);
  say(all('position')[0], 'calc(20% + 1px)');
  expect(field().value, 'CONTROL').to.equal(text.replace('10%', '20%'));
});

it('a disabled editor looks off', async () => {
  await place(THREE, '', 'disabled');
  expect(Number(getComputedStyle(part('add')).opacity)).to.be.lessThan(1);
  await place();
  expect(getComputedStyle(part('add')).opacity, 'CONTROL').to.equal('1');
});

it('a stop put in a band adds two rows there, and those after it stay the rows of their own stops', async () => {
  const text = 'linear-gradient(#ff0000 0%, #00ff00 20% 80%, #0000ff 100%)';
  const PARTED = ['#ff0000', '#00ff00', '#00ff00', '#00ff00', '#0000ff'];
  for (const by of ['press', 'button']) {
    await place(text);
    const rows = all('stop');
    if (by === 'press') {
      await drag(0.5);
      await sendMouse({ type: 'up' });
    } else part('add').click();
    expect(all('color').map((node) => node.value), by).to.deep.equal(PARTED);
    const now = all('stop');
    expect([now[0] === rows[0], now[1] === rows[1], now[4] === rows[2]], `${ON}: ${by}`).to.deep.equal([true, true, true]);
    expect(now[2].contains(document.activeElement), `${ON}: ${by}, focus`).to.equal(true);
  }
});
