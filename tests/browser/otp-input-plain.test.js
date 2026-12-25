/**
 * **The plain code input in the three engines**: its look held to the tag's, its boxes for each length with no script, the lit one under real keys, a cleaned paste undone, and a masked code.
 * What the script does at each event is `tests/otp-input-plain.test.mjs`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/otp-input/dist/development/vera-otp-input.js';
import '../../packages/components/otp-input/dist/development/vera-otp-input-plain.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${new URL('../../packages/components/otp-input/dist/vera-otp-input.css', import.meta.url).href}">`);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  for (let i = 0; i < 3; i++) {
    flush();
    await Promise.resolve();
  }
  return wrap;
};
const CODE = 'aria-label="Code" autocomplete="one-time-code" inputmode="numeric"';
const LOOK = ['display', 'height', 'width', 'paddingLeft', 'paddingRight', 'borderTopWidth', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'color', 'fontFamily', 'fontSize', 'letterSpacing', 'direction', 'opacity', 'outlineStyle', 'webkitTextSecurity'];
const look = (node) => LOOK.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});

describe('the plain code input', () => {
  it('looks as the tag does, in each length, masked, invalid and disabled', async () => {
    const seen = new Set();
    for (const [length, host, state] of [[6, '', ''], [4, '', ''], [12, '', ''], [6, 'masked', 'data-vera-masked'], [6, '', 'aria-invalid="true"'], [6, '', 'disabled']]) {
      const INPUT = `${CODE} maxlength="${length}" value="1234" ${state}`;
      const wrap = await mount(`<vera-otp-input ${host}><input ${INPUT}></vera-otp-input><input ${INPUT} data-vera-otp-input>`);
      const [tag, plain] = wrap.querySelectorAll('input');
      const why = `${ON}: ${length} ${state}`;
      expect(plain.hasAttribute('style'), `${why}: nothing written on it`).to.equal(false);
      expect(look(plain), why).to.equal(look(tag));
      seen.add(look(plain));
    }
    expect(seen.size, `${ON}: CONTROL, they differ`).to.equal(6);
  });

  it('the caret\'s box is lit as the tag\'s is, follows the arrows, and is put out with the focus', async () => {
    const wrap = await mount(`<vera-otp-input><input ${CODE} maxlength="6"></vera-otp-input><input ${CODE} maxlength="6" data-vera-otp-input>`);
    const [tag, plain] = wrap.querySelectorAll('input');
    const idle = look(plain);
    const looks = [];
    for (const input of [tag, plain]) {
      input.focus();
      await sendKeys({ type: '1234' });
      await sendKeys({ press: 'ArrowLeft' });
      await until(() => getComputedStyle(input).getPropertyValue('--_vera-otp-lit').trim() === '3', `${ON}: the arrow`, 2000);
      looks.push(look(input));
    }
    expect(looks[1], ON).to.equal(looks[0]);
    expect(looks[1], `${ON}: CONTROL`).to.not.equal(idle);
    plain.blur();
    expect([look(plain), plain.hasAttribute('style')], ON).to.deep.equal([idle, false]);
  });

  it('a paste is cleaned by the browser\'s own editing, so it is undone; the code is told once', async () => {
    const input = (await mount(`<input ${CODE} maxlength="6" data-vera-otp-input>`)).firstChild;
    const log = [];
    input.addEventListener('otpcomplete', (event) => log.push(event.detail.value));
    input.focus();
    await sendKeys({ type: '9' });
    input.select();
    const event = new InputEvent('beforeinput', { inputType: 'insertFromPaste', data: '123-456', bubbles: true, cancelable: true, composed: true });
    input.dispatchEvent(event);
    expect([event.defaultPrevented, input.value, log], ON).to.deep.equal([true, '123456', ['123456']]);
    await sendKeys({ press: ENGINE.name === 'WebKit' && navigator.platform.startsWith('Mac') ? 'Meta+Z' : 'Control+Z' });
    await until(() => input.value !== '123456', () => `${ON}: undone, of "${input.value}"`, 2000);
  });

  it('a masked code is dots, and its button shows it (CONTROL: its placeholder is no code)', async () => {
    const [input, button] = (await mount(`<input id="otp-plain-c" ${CODE} maxlength="6" value="123456" data-vera-otp-input data-vera-masked><button type="button" data-vera-part="reveal" aria-controls="otp-plain-c" aria-pressed="false">Show code</button>`)).children;
    const dots = () => getComputedStyle(input).webkitTextSecurity;
    expect([dots(), getComputedStyle(button).display === 'none'], ON).to.deep.equal(['disc', false]);
    button.click();
    expect([dots(), button.getAttribute('aria-pressed')], ON).to.deep.equal(['none', 'true']);
    button.click();
    expect(dots(), ON).to.equal('disc');
  });
});
