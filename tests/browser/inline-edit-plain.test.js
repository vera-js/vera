/**
 * **The plain inline edit in the three engines**: its look held to the tag's, at rest and in use, real keys and presses, and a value put back that the platform can undo. What the script
 * does at each event is `tests/inline-edit-plain.test.mjs`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/inline-edit/dist/development/vera-inline-edit.js';
import '../../packages/components/inline-edit/dist/development/vera-inline-edit-plain.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${new URL('../../packages/components/inline-edit/dist/vera-inline-edit.css', import.meta.url).href}">`);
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
const LOOK = ['height', 'width', 'paddingLeft', 'borderTopWidth', 'borderTopColor', 'borderBottomStyle', 'borderBottomColor', 'borderRadius', 'backgroundColor', 'color', 'fontSize', 'outlineStyle', 'opacity'];
const look = (node) => LOOK.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div' && !node.hasAttribute('data-vera-announce')) node.remove();
});

describe('the plain inline edit', () => {
  it('looks as the tag does, at rest, focused and busy, with nothing written on it', async () => {
    const wrap = await mount('<vera-inline-edit><input aria-label="T" value="Report"></vera-inline-edit><input aria-label="T" value="Report" data-vera-inline-edit>');
    const both = [...wrap.querySelectorAll('input')];
    const written = both[1].outerHTML;
    const seen = [];
    for (const step of ['rest', 'focus', 'busy']) {
      const looks = both.map((input) => {
        if (step === 'focus') input.focus();
        if (step === 'busy') input.setAttribute('aria-busy', 'true');
        return look(input);
      });
      expect(looks[1], `${ON}: ${step}`).to.equal(looks[0]);
      seen.push(looks[1]);
    }
    expect(new Set(seen).size, `${ON}: CONTROL`).to.equal(3);
    both[1].removeAttribute('aria-busy');
    expect(both[1].outerHTML, ON).to.equal(written);
  });

  it('typed, Escape puts it back so that the platform can undo that, Enter saves and does not submit, and Tab saves too', async () => {
    const form = (await mount('<form><input aria-label="T" value="old" data-vera-inline-edit><button>Go</button></form>')).firstChild;
    const field = form.firstChild;
    const log = [];
    form.addEventListener('submit', (event) => (event.preventDefault(), log.push('submit')));
    form.addEventListener('inlineeditsave', (event) => log.push(event.detail.value));
    field.focus();
    field.select();
    await sendKeys({ type: 'one' });
    await sendKeys({ press: 'Escape' });
    expect(field.value, ON).to.equal('old');
    await sendKeys({ press: ENGINE.name === 'WebKit' && navigator.platform.startsWith('Mac') ? 'Meta+Z' : 'Control+Z' });
    await until(() => field.value !== 'old', () => `${ON}: undone, of "${field.value}"`, 2000);
    field.select();
    await sendKeys({ type: 'two' });
    await sendKeys({ press: 'Enter' });
    expect(log, ON).to.deep.equal(['two']);
    await sendKeys({ type: '!' });
    field.blur();
    expect(log, ON).to.deep.equal(['two', field.value]);
  });
});
