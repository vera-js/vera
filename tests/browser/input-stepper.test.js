/**
 * **`@vera-components/input/stepper`** on real engines: with the module wired, a number input's engine spinner is hidden
 * and the step parts step it. The file wires the module itself, after its first row: an input served before
 * `wire([stepper])` keeps the native spinner (the documented order), and every row after is wired.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/input/dist/development/vera-input.js';
import { stepper } from '../../packages/components/input/dist/development/vera-input-stepper.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

let made = [];
const mount = async (inner) => {
  const wrap = document.createElement('div');
  made.push(wrap);
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};

/** A short press that the runner held past the stepper's repeat delay: what it read says nothing of the stepper. */
class VoidReading extends Error {}
/**
 * A row with a short `press` in it. A void reading, and nothing else, is read once more from new markup, and the console says
 * so (2026-12-27: Firefox in two full gates held a press 553 and 603 ms, and each turned the gate red). Void a second time,
 * the row fails with it; every other failure is one at the first reading.
 */
const pressRow = (name, body) =>
  it(name, async () => {
    made = [];
    try {
      await body();
    } catch (error) {
      if (!(error instanceof VoidReading)) throw error;
      console.log(`VOID READING, read once more: ${name}: ${error.message}`);
      for (const wrap of made) wrap.remove();
      await body();
    }
  });

describe('vera-input: the stepper is wired before the inputs it serves', () => {
  it('an input served before wire([stepper]) keeps the native spinner; one served after gets the stepper', async () => {
    const before = await mount('<label>a <vera-input><input type="number"></vera-input></label>');
    expect(before.querySelector('[data-vera-part="stepper"]') === null, 'CONTROL: not wired, no stepper').to.equal(true);
    wire([stepper]);
    const after = await mount('<label>b <vera-input><input type="number"></vera-input></label>');
    expect(after.querySelector('[data-vera-part="step-up"]') === null, `${ON}: served after the wiring, it has the stepper`).to.equal(false);
    const stepRules = document.adoptedStyleSheets.some((sheet) => [...sheet.cssRules].some((rule) => rule.cssText.includes('step-up')));
    expect(stepRules, `${ON}: the stepper adopted its rules (the read input's own file holds to false without the module)`).to.equal(true);
    expect(before.querySelector('[data-vera-part="stepper"]') === null, `${ON}: served before, it keeps the native spinner (the documented order)`).to.equal(true);
    expect(getComputedStyle(before.querySelector('input')).appearance, `${ON}: and the native spinner is not hidden on it`).to.not.equal('textfield');
    before.remove();
    after.remove();
  });
});

describe('vera-input: the stepper, wired', () => {
  const style = (node) => getComputedStyle(node);
  const center = (node) => {
    const r = node.getBoundingClientRect();
    return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
  };
  /**
   * A real pointer press on `node`, held `ms` before release. A short one (ms 0) is one click, down and up in a single
   * Playwright call: as separate down and up commands, each a round trip through the runner, a loaded machine once held
   * a short press past the 400 ms repeat delay (WebKit, a full gate: one press stepped twice). Its hold is read in the
   * page, so a press the runner held too long says so instead of reading as a stepper that steps twice (`pressRow` reads it
   * once more).
   */
  const press = async (node, ms = 0) => {
    if (ms === 0) {
      let down = 0;
      let held = -1;
      const onDown = () => (down = performance.now());
      const onUp = () => (held = performance.now() - down);
      node.addEventListener('pointerdown', onDown);
      node.addEventListener('pointerup', onUp);
      await sendMouse({ type: 'click', position: center(node) });
      node.removeEventListener('pointerdown', onDown);
      node.removeEventListener('pointerup', onUp);
      await sendMouse({ type: 'move', position: [0, 0] });
      expect(held, `${ON}: CONTROL: the press reached the part, down and up`).to.be.at.least(0);
      if (held >= 400) throw new VoidReading(`${ON}: the runner held a short press ${held.toFixed(0)} ms, past the stepper's 400 ms repeat delay; this reading is void, not the stepper's`);
      return;
    }
    await sendMouse({ type: 'move', position: center(node) });
    await sendMouse({ type: 'down' });
    await new Promise((resolve) => setTimeout(resolve, ms));
    await sendMouse({ type: 'up' });
    await sendMouse({ type: 'move', position: [0, 0] });
  };
  const count = (input) => {
    const seen = { input: 0, change: 0 };
    input.addEventListener('input', () => seen.input++);
    input.addEventListener('change', () => seen.change++);
    return seen;
  };

  pressRow('a press on step-up steps by the step, fires input once and change once, keeps focus in the input, and stops at max', async () => {
    const wrap = await mount('<label>n <vera-input><input type="number" value="10" step="5" max="20"></vera-input></label>');
    const input = wrap.querySelector('input');
    const up = wrap.querySelector('[data-vera-part="step-up"]');
    expect(up, `${ON}: a number input gets the stepper`).to.not.equal(null);
    input.focus();
    const seen = count(input);
    await press(up);
    expect(input.value, `${ON}: one step of 5`).to.equal('15');
    expect(seen, `${ON}: one input, one change`).to.deep.equal({ input: 1, change: 1 });
    expect(document.activeElement === input, `${ON}: focus stays in the input`).to.equal(true);
    await press(up);
    await press(up);
    expect(input.value, `${ON}: clamped at max`).to.equal('20');
    expect(seen, `${ON}: the step past max fired nothing`).to.deep.equal({ input: 2, change: 2 });
    await press(wrap.querySelector('[data-vera-part="step-down"]'));
    expect(input.value, `${ON}: step-down steps down`).to.equal('15');
    wrap.remove();
  });

  pressRow('held, it repeats after a pause; change fires once, at release (CONTROL: a short press steps once)', async () => {
    const wrap = await mount('<label>n <vera-input><input type="number" value="0"></vera-input></label>');
    const input = wrap.querySelector('input');
    const up = wrap.querySelector('[data-vera-part="step-up"]');
    const seen = count(input);
    await press(up);
    expect(input.value, 'CONTROL: a short press steps once').to.equal('1');
    await press(up, 900);
    expect(Number(input.value), `${ON}: held, it repeated`).to.be.above(3);
    expect(seen.change, `${ON}: one change per press`).to.equal(2);
    const after = input.value;
    /** A sentinel three repeat periods later: a repeat still running would have stepped by then. */
    let later = false;
    setTimeout(() => (later = true), 180);
    await until(() => later, 'the sentinel fired', 2000);
    expect(input.value, `${ON}: the repeat stopped at release`).to.equal(after);
    wrap.remove();
  });

  for (const off of ['disabled', 'readOnly'])
    it(`an input the page turns ${off} while a step is held stops stepping at once, and says change once (CONTROL: it was repeating)`, async () => {
      const wrap = await mount('<label>n <vera-input><input type="number" value="0"></vera-input></label>');
      const input = wrap.querySelector('input');
      const seen = count(input);
      const up = wrap.querySelector('[data-vera-part="step-up"]');
      await sendMouse({ type: 'move', position: center(up) });
      await sendMouse({ type: 'down' });
      await until(() => input.valueAsNumber >= 3, `${ON}: CONTROL: held, it repeats`, 3000);
      input[off] = true;
      const at = input.value;
      /** A sentinel five repeat periods later. */
      let past = false;
      setTimeout(() => (past = true), 300);
      await until(() => past, 'the sentinel fired', 2000);
      const later = input.value;
      await sendMouse({ type: 'up' });
      await sendMouse({ type: 'move', position: [0, 0] });
      expect(later, `${ON}: still ${at} 300 ms after ${off}`).to.equal(at);
      expect(seen.change, `${ON}: one change, for the steps before it`).to.equal(1);
      wrap.remove();
    });

  pressRow('a step is refused where min or max stops it: the part says so and the hold ends (CONTROL: below max it does not)', async () => {
    const wrap = await mount('<label>n <vera-input><input type="number" value="1" max="3"></vera-input></label>');
    const input = wrap.querySelector('input');
    const up = wrap.querySelector('[data-vera-part="step-up"]');
    expect(up.hasAttribute('data-limit'), `${ON}: CONTROL, at 1 of 3`).to.equal(false);
    await press(up, 900);
    expect(input.value, `${ON}: stopped at max`).to.equal('3');
    expect(up.hasAttribute('data-limit'), `${ON}: at max the part is marked`).to.equal(true);
    await press(wrap.querySelector('[data-vera-part="step-down"]'));
    expect(up.hasAttribute('data-limit'), `${ON}: a step down takes the mark off`).to.equal(false);
    input.value = '';
    input.value = '3';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(up.hasAttribute('data-limit'), `${ON}: typed to the limit, marked`).to.equal(true);
    wrap.remove();
  });

  pressRow('an input in a disabled fieldset steps nothing (CONTROL: once it is enabled, it steps)', async () => {
    const wrap = await mount('<fieldset disabled><label>n <vera-input><input type="number" value="1"></vera-input></label></fieldset>');
    const input = wrap.querySelector('input');
    const up = wrap.querySelector('[data-vera-part="step-up"]');
    await press(up);
    const off = input.value;
    wrap.querySelector('fieldset').disabled = false;
    await press(up);
    expect(input.value, 'CONTROL: enabled, it steps').to.equal(String(Number(off) + 1));
    expect(off, `${ON}: in the disabled fieldset`).to.equal('1');
    wrap.remove();
  });

  it('Shift+arrow is ten steps, with one input and one change, clamped at max; Alt is a tenth under step="any" alone (CONTROL: a plain arrow is one)', async () => {
    const wrap = await mount('<label>n <vera-input><input type="number" value="0" max="15"></vera-input></label><label>a <vera-input><input type="number" value="0.2" step="any"></vera-input></label>');
    const [whole, any] = wrap.querySelectorAll('input');
    whole.focus();
    await sendKeys({ press: 'ArrowUp' });
    expect(whole.value, 'CONTROL: one step').to.equal('1');
    const seen = count(whole);
    await sendKeys({ press: 'Shift+ArrowUp' });
    expect(whole.value, `${ON}: ten`).to.equal('11');
    expect(seen, `${ON}: one input, one change`).to.deep.equal({ input: 1, change: 1 });
    await sendKeys({ press: 'Shift+ArrowUp' });
    expect(whole.value, `${ON}: clamped`).to.equal('15');
    any.focus();
    await sendKeys({ press: 'Alt+ArrowUp' });
    expect(any.value, `${ON}: a tenth, and no rounding tail`).to.equal('0.3');
    wrap.remove();
  });

  pressRow('a disabled or read-only input steps nothing (CONTROL: an enabled one steps)', async () => {
    const wrap = await mount('<label>a <vera-input><input type="number" value="1" disabled></vera-input></label><label>b <vera-input><input type="number" value="1" readonly></vera-input></label><label>c <vera-input><input type="number" value="1"></vera-input></label>');
    const [disabled, readonly, enabled] = wrap.querySelectorAll('vera-input');
    for (const host of [disabled, readonly, enabled]) await press(host.querySelector('[data-vera-part="step-up"]'));
    expect(enabled.querySelector('input').value, 'CONTROL: enabled steps').to.equal('2');
    expect(disabled.querySelector('input').value, `${ON}: disabled`).to.equal('1');
    expect(readonly.querySelector('input').value, `${ON}: read-only`).to.equal('1');
    wrap.remove();
  });

  it("under the look the engine's spinner is hidden and the parts sit inside the box, each at least 24px, the box as tall as a text box (CONTROL: look none keeps the engine's)", async () => {
    const wrap = await mount('<div style="font-size: 16px"><vera-input><input type="number"></vera-input><vera-input><input></vera-input><vera-input data-vera-look="none"><input type="number"></vera-input></div>');
    const [number, text, off] = wrap.querySelectorAll('vera-input');
    expect(text.querySelector('[data-vera-part="stepper"]') === null, 'CONTROL: a text input gets no stepper').to.equal(true);
    expect(style(number.querySelector('input')).appearance, `${ON}: the spinner is hidden`).to.equal('textfield');
    expect(style(off.querySelector('input')).appearance, "CONTROL: look none keeps the engine's").to.not.equal('textfield');
    const box = number.getBoundingClientRect();
    for (const name of ['step-down', 'step-up']) {
      const r = number.querySelector(`[data-vera-part="${name}"]`).getBoundingClientRect();
      expect(r.width, `${ON}: ${name} is at least 24px wide`).to.be.at.least(24);
      expect(r.height, `${ON}: ${name} is at least 24px tall`).to.be.at.least(24);
      expect(r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom, `${ON}: ${name} sits inside the box`).to.equal(true);
    }
    expect(box.height, `${ON}: as tall as a text box`).to.be.closeTo(text.getBoundingClientRect().height, 0.5);
    wrap.remove();
  });

  it('each step part draws its glyph in the text color, one bar for step-down and two for step-up; the parts of an off input take its cursor (CONTROL: look none draws none)', async () => {
    const wrap = await mount('<vera-input><input type="number"></vera-input><vera-input><input type="number" disabled></vera-input><vera-input data-vera-look="none"><input type="number"></vera-input>');
    const [on, off, none] = wrap.querySelectorAll('vera-input');
    const bars = (host, name) => (style(host.querySelector(`[data-vera-part="${name}"]`)).backgroundImage.match(/gradient/g) ?? []).length;
    expect(bars(none, 'step-up'), 'CONTROL: look none draws no glyph').to.equal(0);
    expect(bars(on, 'step-down'), `${ON}: step-down, one bar`).to.equal(1);
    expect(bars(on, 'step-up'), `${ON}: step-up, two bars`).to.equal(2);
    expect(style(on.querySelector('[data-vera-part="step-up"]')).cursor, 'CONTROL: an enabled part is a pointer').to.equal('pointer');
    expect(style(off.querySelector('[data-vera-part="step-up"]')).cursor, `${ON}: a disabled input's part takes the box's cursor`).to.equal('not-allowed');
    wrap.remove();
  });

  it('the stepper is aria-hidden and never focused: the keyboard steps the input itself', async () => {
    const wrap = await mount('<label>n <vera-input><input type="number" value="1"></vera-input></label>');
    const stepper = wrap.querySelector('[data-vera-part="stepper"]');
    expect(stepper.getAttribute('aria-hidden'), `${ON}: aria-hidden`).to.equal('true');
    expect(stepper.querySelector('[tabindex]') === null, `${ON}: nothing in it is focusable`).to.equal(true);
    const input = wrap.querySelector('input');
    input.focus();
    await sendKeys({ press: 'ArrowUp' });
    expect(input.value, 'CONTROL: the keyboard steps the input').to.equal('2');
    wrap.remove();
  });
});
