/**
 * **The plain row of chips in the three engines**: its look held to the tag's, and one added later served by the start of an animation, with the arrows across its lines. The rest is the tag's
 * rows (`chip-group.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/chip-group/dist/development/vera-chip-group.js';
import '../../packages/components/chip-group/dist/development/vera-chip-group-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/chip-group/dist/vera-chip-group.css', import.meta.url).href, onload: resolve, onerror: reject }));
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
afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});
const look = (node, names, more = '') => names.map((name) => `${name}:${getComputedStyle(node, more)[name]}`).join(';');

const LIST = (id) => `<ul role="list" style="inline-size:120px">${['a', 'b', 'c'].map((name) => `<li data-vera-chip style="inline-size:50px">${name}<button type="button" id="${id}${name}" aria-label="Remove ${name}">x</button></li>`).join('')}</ul>`;

describe('the plain row of chips', () => {
  it('looks as the tag does, and one with look none does not (CONTROL)', async () => {
    const [tag, plain, none] = (await mount(`<vera-chip-group aria-label="T">${LIST('t')}</vera-chip-group><div data-vera-chip-group aria-label="P">${LIST('p')}</div><div data-vera-chip-group data-vera-look="none" aria-label="N">${LIST('n')}</div>`)).children;
    const read = (row) => [row, row.firstChild].map((node) => look(node, ['display', 'flexWrap', 'columnGap', 'height', 'width', 'listStyleType', 'paddingLeft', 'marginTop'])).join();
    expect(read(plain), ON).to.equal(read(tag));
    expect(read(none), `${ON}: CONTROL`).to.not.equal(read(tag));
  });

  it('one added later is one tab stop; Down goes to the line below', async () => {
    const row = (await mount(`<div data-vera-chip-group aria-label="P">${LIST('q')}</div>`)).firstChild;
    await until(() => row.getAttribute('role') === 'toolbar', `${ON}: served`, 4000);
    document.getElementById('qa').focus();
    await sendKeys({ press: 'ArrowDown' });
    expect(document.activeElement.id, ON).to.equal('qc');
  });
});
