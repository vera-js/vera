/**
 * **The plain input in the three engines**: its look held to the tag's, when a clear button shows with no event, undo after a clear, the busy mark, an input alone and one added later. What
 * the script does at each event is `tests/input-plain.test.mjs`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/input/dist/development/vera-input.js';
import '../../packages/components/input/dist/development/vera-input-plain.js';
import { stepper } from '../../packages/components/input/dist/development/vera-input-stepper.js';
import '../../packages/components/input/dist/development/vera-input-plain-stepper.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

wire([renderer, stepper]);

document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${new URL('../../packages/components/input/dist/vera-input.css', import.meta.url).href}">`);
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
const CLEAR = '<button type="button" data-vera-part="clear" aria-label="Clear" tabindex="-1"></button>';
const REVEAL = '<button type="button" data-vera-part="reveal" aria-label="Show password" aria-pressed="false"></button>';
const BOX = ['display', 'height', 'width', 'paddingLeft', 'paddingRight', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'backgroundColor', 'color', 'fontSize', 'opacity', 'outlineStyle'];
const INNER = ['height', 'borderTopWidth', 'paddingLeft', 'backgroundColor', 'fontSize', 'fontFamily'];
const BUTTON = ['display', 'width', 'height', 'borderTopWidth', 'backgroundColor', 'cursor'];
const look = (node, names) => names.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');
const shows = (node) => getComputedStyle(node).display !== 'none';

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div' && !node.hasAttribute('data-vera-announce')) node.remove();
});

describe('the plain input', () => {
  it('looks as the tag does: the box, the input in it and its buttons, in each size and state', async () => {
    const seen = new Set();
    for (const [scale, state] of [['', ''], ['sm', ''], ['lg', 'disabled'], ['', 'aria-invalid="true"']]) {
      const INPUT = `type="password" aria-label="P" value="a" placeholder="b" ${state}`;
      const [tag, box] = (await mount(`<vera-input scale="${scale}" clearable reveal><input ${INPUT}></vera-input><span data-vera-input-box="${scale}"><input ${INPUT} data-vera-input>${REVEAL}${CLEAR}</span>`)).children;
      const why = `${ON}: "${scale}" ${state}`;
      expect(look(box, BOX), why).to.equal(look(tag, BOX));
      expect(look(box.querySelector('input'), INNER), why).to.equal(look(tag.querySelector('input'), INNER));
      for (const name of ['reveal', 'clear']) expect(look(box.querySelector(`[data-vera-part="${name}"]`), BUTTON), `${why}: ${name}`).to.equal(look(tag.querySelector(`[data-vera-part="${name}"]`), BUTTON));
      seen.add(look(box, BOX));
    }
    expect(seen.size, `${ON}: CONTROL, they differ`).to.equal(4);
  });

  it('the clear button shows by the value, the page\'s own write too, with no event; cleared, the platform undoes it', async () => {
    const [input, button] = (await mount(`<span data-vera-input-box><input aria-label="Q" placeholder=" " data-vera-input>${CLEAR}</span>`)).firstChild.children;
    expect(shows(button), `${ON}: CONTROL`).to.equal(false);
    input.value = 'x';
    expect(shows(button), ON).to.equal(true);
    input.readOnly = true;
    expect(shows(button), `${ON}: read-only`).to.equal(false);
    input.readOnly = false;
    input.value = '';
    input.focus();
    await sendKeys({ type: 'abc' });
    button.click();
    expect([input.value, shows(button), document.activeElement === input], ON).to.deep.equal(['', false, true]);
    await sendKeys({ press: ENGINE.name === 'WebKit' && navigator.platform.startsWith('Mac') ? 'Meta+Z' : 'Control+Z' });
    await until(() => input.value !== '', () => `${ON}: undone, of "${input.value}"`, 2000);
  });

  it('a busy input has a turning mark in its box, and an input alone is its own box (CONTROL: idle, and with no look, neither)', async () => {
    const wrap = await mount('<span data-vera-input-box><input aria-label="a" data-vera-input></span><input aria-label="b" data-vera-input="lg"><input aria-label="c" data-vera-input data-vera-look="none"><input aria-label="d">');
    const [box, alone, none, own] = wrap.children;
    const mark = () => getComputedStyle(box, '::after');
    expect(mark().content, `${ON}: CONTROL`).to.equal('none');
    box.firstChild.setAttribute('aria-busy', 'true');
    expect([mark().content, mark().animationName, mark().width], ON).to.deep.equal(['""', 'vera-input-turn', getComputedStyle(box).fontSize]);
    expect([alone.getBoundingClientRect().height, getComputedStyle(alone).borderTopWidth], ON).to.deep.equal([2.25 * 1.125 * parseFloat(getComputedStyle(wrap).fontSize), '1px']);
    expect(look(none, BOX), `${ON}: CONTROL`).to.equal(look(own, BOX));
  });

  it('the page\'s own stepper looks as the tag\'s does, in place of the browser\'s (CONTROL: with none in the box, the browser\'s stays)', async () => {
    const INPUT = 'type="number" aria-label="N" value="3" max="3"';
    const STEPPER = '<span data-vera-part="stepper" aria-hidden="true"><span data-vera-part="step-down"></span><span data-vera-part="step-up"></span></span>';
    const [tag, box, without] = (await mount(`<vera-input><input ${INPUT}></vera-input><span data-vera-input-box><input ${INPUT} data-vera-input>${STEPPER}</span><span data-vera-input-box><input ${INPUT} data-vera-input></span>`)).children;
    const STEP = [...BUTTON, 'backgroundImage', 'opacity', 'borderRadius'];
    for (const name of ['step-down', 'step-up']) {
      const [theirs, ours] = [tag, box].map((node) => node.querySelector(`[data-vera-part="${name}"]`));
      ours.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
      expect(look(ours, STEP), `${ON}: ${name}`).to.equal(look(theirs, STEP));
    }
    const native = (node) => getComputedStyle(node.querySelector('input')).appearance;
    expect([native(tag), native(box)], ON).to.deep.equal(['textfield', 'textfield']);
    expect(native(without), `${ON}: CONTROL`).to.not.equal('textfield');
  });

  it('one added later says its key and shows its hint', async () => {
    const [input, hint] = (await mount('<span data-vera-input-box><input aria-label="Q" data-vera-input data-vera-shortcut="/"><kbd data-vera-part="shortcut" hidden>/</kbd></span>')).firstChild.children;
    await until(() => input.getAttribute('aria-keyshortcuts') === '/' && !hint.hidden, `${ON}: the key is said`, 4000);
    await sendKeys({ press: '/' });
    expect([document.activeElement === input, input.value], ON).to.deep.equal([true, '']);
  });
});
