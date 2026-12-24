/** **The plain switch in the three engines**: `switch.css` and `role="switch"` on the page's own input, held to what `<vera-switch>` does. Correctness only. */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/switch/dist/development/vera-switch.js';
import '../../packages/components/switch/dist/development/vera-switch-plain.js';
import { ENGINE, ON } from './engine.js';

wire([renderer]);

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/switch/dist/vera-switch.css', import.meta.url).href}">`;
document.head.insertAdjacentHTML('beforeend', LINK);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};

const FORMS = {
  tag: (marks = '') => `<vera-switch><label><input type="checkbox" name="a" ${marks}> Wi-Fi</label></vera-switch>`,
  plain: (marks = '') => `<label><input type="checkbox" role="switch" data-vera-switch name="a" ${marks}> Wi-Fi</label>`,
};
const READ = ['appearance', 'inlineSize', 'blockSize', 'borderRadius', 'borderTopWidth', 'backgroundColor', 'backgroundImage', 'backgroundPosition', 'boxShadow', 'color', 'opacity', 'outlineStyle'];
const look = (input) => {
  const style = getComputedStyle(input);
  return READ.map((name) => style[name]);
};
/** No slide: each state is read where it ends. */
beforeEach(() => emulateMedia({ reducedMotion: 'reduce' }));
afterEach(async () => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
  await emulateMedia({ reducedMotion: null });
});

describe('the plain switch', () => {
  it('looks as the one in the tag does: off, on, disabled, and right to left', async () => {
    const seen = new Set();
    for (const marks of ['', 'checked', 'disabled', 'checked disabled'])
      for (const dir of ['ltr', 'rtl']) {
        const wrap = await mount(`<p dir="${dir}">${FORMS.tag(marks)}${FORMS.plain(marks)}</p>`);
        const [inTag, plain] = wrap.querySelectorAll('input');
        expect(look(plain), `${ON}: ${marks} ${dir}`).to.deep.equal(look(inTag));
        expect(look(plain)[0], `${ON}: CONTROL, it is ours`).to.equal('none');
        seen.add(look(plain).join());
      }
    expect(seen.size, `${ON}: CONTROL, off, on and disabled differ, each way`).to.be.at.least(6);
  });

  it('a press on its label and Space turn it, it is sent with its form, and it is at least 24 by 24 px', async () => {
    const wrap = await mount(`<form>${FORMS.plain()}</form>`);
    const input = wrap.querySelector('input');
    const sent = () => new FormData(wrap.firstElementChild).get('a');
    const { width, height } = input.getBoundingClientRect();
    expect(Math.min(width, height), ON).to.be.at.least(24);
    wrap.querySelector('label').click();
    expect([input.checked, sent()], ON).to.deep.equal([true, 'on']);
    input.focus();
    await sendKeys({ press: 'Space' });
    expect([input.checked, sent()], ON).to.deep.equal([false, null]);
  });

  it('data-vera-look="none" leaves the engine\'s own control', async () => {
    const wrap = await mount(FORMS.plain('data-vera-look="none"') + FORMS.plain());
    const [none, ours] = [...wrap.querySelectorAll('input')].map((input) => getComputedStyle(input).appearance);
    expect([none === 'none', ours], ON).to.deep.equal([false, 'none']);
  });

  it('is drawn in forced colors as the tag\'s is', async function () {
    if (ENGINE === 'webkit') return this.skip();
    await emulateMedia({ forcedColors: 'active' });
    try {
      expect(matchMedia('(forced-colors: active)').matches, `${ON}: CONTROL`).to.equal(true);
      for (const marks of ['', 'checked', 'disabled']) {
        const [inTag, plain] = (await mount(FORMS.tag(marks) + FORMS.plain(marks))).querySelectorAll('input');
        expect(look(plain), `${ON}: ${marks}`).to.deep.equal(look(inTag));
      }
    } finally {
      await emulateMedia({ forcedColors: null });
    }
    return undefined;
  });
});
