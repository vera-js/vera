/**
 * **The plain table of contents in the three engines**: its look held to the tag's, and one added later follows the scroll. Which link is current in each case is the tag's rows
 * (`toc.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/toc/dist/development/vera-toc.js';
import '../../packages/components/toc/dist/development/vera-toc-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/toc/dist/vera-toc.css', import.meta.url).href, onload: resolve, onerror: reject }));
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

const LIST = '<ol><li><a href="#t0">Zero</a><ol><li><a href="#t1">One</a></li></ol></li><li><a href="#t2">Two</a></li></ol>';
const VIEW = `<div id="view" style="block-size:200px;overflow:auto;position:relative">${[300, 300, 600].map((height, i) => `<section style="block-size:${height}px"><h2 id="t${i}" style="margin:0">${i}</h2></section>`).join('')}</div>`;
const current = (nav) => [...nav.querySelectorAll('[aria-current="true"]')].map((link) => link.textContent).join();

describe('the plain table of contents', () => {
  it('looks as the tag does', async () => {
    const [tag, plain] = (await mount(`<vera-toc><nav aria-label="T">${LIST}</nav></vera-toc><nav aria-label="P" data-vera-toc>${LIST}</nav>${VIEW}`)).children;
    await until(() => current(tag) === 'Zero' && current(plain) === 'Zero', () => `${ON}: "${current(tag)}" "${current(plain)}"`, 4000);
    const read = (nav) => [...nav.querySelectorAll('ol,a')].map((node) => look(node, ['display', 'height', 'width', 'paddingLeft', 'listStyleType', 'borderLeftColor', 'color', 'textDecorationLine'])).join();
    expect(read(plain), ON).to.equal(read(tag.firstChild));
  });

  it('one added later follows the scroll', async () => {
    const wrap = await mount(`<nav aria-label="P" data-vera-toc>${LIST}</nav>${VIEW}`);
    await until(() => current(wrap.firstChild) === 'Zero', () => `${ON}: "${current(wrap.firstChild)}"`, 4000);
    wrap.lastChild.scrollTop = 300;
    await until(() => current(wrap.firstChild) === 'One', () => `${ON}: "${current(wrap.firstChild)}"`, 4000);
  });
});
