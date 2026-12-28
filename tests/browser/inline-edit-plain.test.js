/**
 * **The plain inline edit in the three engines**: its look held to the tag's, at rest and in use, real keys and presses, and a value put back that the platform can undo. What the script
 * does at each event is `tests/inline-edit-plain.test.mjs`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/inline-edit/dist/development/vera-inline-edit.js';
import '../../packages/components/inline-edit/dist/development/vera-inline-edit-plain.js';
import { ON } from './engine.js';
import { MAC_WEBKIT } from './undo.js';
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
        /** One of the two has the focus at a time. */
        if (step === 'busy') {
          input.setAttribute('aria-busy', 'true');
          input.blur();
        }
        return look(input);
      });
      expect(looks[1], `${ON}: ${step}`).to.equal(looks[0]);
      seen.push(looks[1]);
    }
    expect(new Set(seen).size, `${ON}: CONTROL`).to.equal(3);
    both[1].removeAttribute('aria-busy');
    expect(both[1].outerHTML, ON).to.equal(written);
  });

  it('a button that names the field by aria-controls belongs to it: a press there that gives the focus back, and Tab to it, save nothing; leaving it saves (CONTROL: one that names nothing)', async () => {
    const wrap = await mount('<input id="iep" aria-label="T" value="old" data-vera-inline-edit><button type="button" id="date" aria-controls="iep">Date</button><button type="button" id="none">None</button>');
    const [field, date, none] = wrap.children;
    const log = [];
    wrap.addEventListener('inlineeditsave', (event) => log.push(event.detail.value));
    let pressed = 0;
    date.addEventListener('click', () => {
      pressed++;
      field.focus();
    });
    none.addEventListener('click', () => pressed++);
    const press = async (button) => {
      const { left, top, width, height } = button.getBoundingClientRect();
      const before = pressed;
      await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
      await until(() => pressed > before, () => `${ON}: CONTROL, the press`, 2000);
      await new Promise((resolve) => setTimeout(resolve, 50));
    };
    field.focus();
    field.select();
    await sendKeys({ type: 'one' });
    await press(date);
    expect([log, document.activeElement === field], ON).to.deep.equal([[], true]);
    date.focus();
    expect(log, `${ON}: in the button`).to.deep.equal([]);
    none.focus();
    expect(log.splice(0), `${ON}: left from the button`).to.deep.equal(['one']);
    field.focus();
    field.select();
    await sendKeys({ type: 'two' });
    await press(none);
    await until(() => log.length > 0, () => `${ON}: CONTROL, saved`, 2000);
    expect(log, ON).to.deep.equal(['two']);
  });

  it('a value typed over by hand in a field of the page is undone to another; WebKit on a Mac may undo nothing that shows (the PIN of the row below)', async () => {
    const field = (await mount('<input aria-label="T" value="old">')).firstChild;
    field.focus();
    field.select();
    await sendKeys({ type: 'one' });
    await sendKeys({ press: 'ControlOrMeta+a' });
    await sendKeys({ type: 'old' });
    expect(field.value, `${ON}: CONTROL`).to.equal('old');
    await sendKeys({ press: 'ControlOrMeta+z' });
    if (!MAC_WEBKIT) await until(() => field.value !== 'old', () => `${ON}: undone, of "${field.value}"`, 2000);
    else expect(field.value, ON).to.be.oneOf(['one', 'old']);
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
    const put = [];
    const heard = (event) => put.push([event.inputType, event.isTrusted]);
    field.addEventListener('input', heard);
    await sendKeys({ press: 'Escape' });
    field.removeEventListener('input', heard);
    expect(field.value, ON).to.equal('old');
    /** By the engine's own hand, which is what makes it one to undo. In WebKit on a Mac nothing else here can tell. */
    expect(put, ON).to.deep.equal([['insertText', true]]);
    await sendKeys({ press: 'ControlOrMeta+z' });
    /** On a Mac, Playwright's WebKit takes the typing back with it, as it does for a value typed over by hand: the pin. */
    if (!MAC_WEBKIT) await until(() => field.value !== 'old', () => `${ON}: undone, of "${field.value}"`, 2000);
    else expect(field.value, ON).to.be.oneOf(['one', 'old']);
    field.select();
    await sendKeys({ type: 'two' });
    await sendKeys({ press: 'Enter' });
    expect(log, ON).to.deep.equal(['two']);
    await sendKeys({ type: '!' });
    field.blur();
    expect(log, ON).to.deep.equal(['two', field.value]);
  });
});
