/**
 * **The plain kbd's look (`kbd.css`) in the three engines**, held to the tag's. What it writes is `tests/kbd-plain.test.mjs`'s, and how one added later is heard
 * `plain-text.test.js`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/kbd/dist/development/vera-kbd.js';
import '../../packages/components/kbd/dist/development/vera-kbd-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${new URL('../../packages/components/kbd/dist/vera-kbd.css', import.meta.url).href}">`);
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
const NAMES = ['display', 'fontFamily', 'fontSize', 'padding', 'margin', 'color', 'backgroundColor', 'borderTopWidth', 'borderBottomWidth', 'borderTopColor', 'borderTopStyle', 'borderRadius', 'whiteSpace'];
const look = (element) => NAMES.map((name) => `${name}:${getComputedStyle(element)[name]}`).join(';');
const spoken = (key) => getComputedStyle(key, '::before').content;

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});

describe('the plain kbd', () => {
  it('looks and is spoken as the tag is, combination and key, beside a tag in one page (CONTROL: with no look, not)', async () => {
    const wrap = await mount('<p><vera-kbd keys="Mod+K" platform="apple"></vera-kbd> <kbd data-vera-kbd data-vera-keys="Mod+K" data-vera-platform="apple">x</kbd> <kbd data-vera-kbd data-vera-look="none" data-vera-keys="Mod+K" data-vera-platform="apple">x</kbd></p>');
    const [tag, plain, bare] = [wrap.querySelector('[data-vera-part="combo"]'), ...wrap.querySelectorAll('[data-vera-keys]')];
    await until(() => bare.childElementCount === 2, `${ON}: heard`, 4000);
    expect(look(plain), ON).to.equal(look(tag));
    expect(look(plain.firstChild), ON).to.equal(look(tag.firstElementChild));
    expect(getComputedStyle(plain.firstChild).borderTopStyle, ON).to.equal('solid');
    expect(getComputedStyle(bare.firstChild).borderTopStyle, `${ON}: CONTROL`).to.equal('none');
    for (const combo of [plain, bare]) expect(spoken(combo.firstChild), ON).to.equal(spoken(tag.firstElementChild));
    expect(spoken(plain.firstChild), `${ON}: CONTROL`).to.contain('Command');
  });

  it('one key alone is a keycap with no script asked, hidden while it is hidden, and a <kbd> with no mark is the page\'s', async () => {
    const wrap = await mount('<p><kbd data-vera-kbd>Esc</kbd><kbd data-vera-kbd hidden>Esc</kbd><kbd>Esc</kbd></p>');
    const [key, hidden, own] = wrap.querySelectorAll('kbd');
    expect([key, hidden, own].map((node) => `${getComputedStyle(node).borderTopStyle} ${getComputedStyle(node).display}`), ON).to.deep.equal(['solid inline', 'none none', 'none inline']);
  });
});
