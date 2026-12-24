/**
 * **The tree README's file browser, run as it is written**: the block itself, with its imports handed in, so a change of the recipe is what is
 * tested. Which item a menu's action takes, and that a new file in a closed branch can be named.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '@vera-components/menu/plain';
import { moveInto, rename } from '@vera-components/tree/plain';
import { until } from './until.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** The looks, which the README has the page link: the menu's has its place too. */
await Promise.all(['menu', 'tree'].map((name) => new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL(`../../packages/components/${name}/dist/vera-${name}.css`, import.meta.url).href, onload: resolve, onerror: reject }));
})));

let code;
const item = (path) => document.querySelector(`li[data-path="${path}"]`);
const menu = () => document.querySelector('#files-menu');
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + 30), Math.round(box.top + Math.min(box.height, 20) / 2)];
};
const shows = (open) => until(() => menu().matches(':popover-open') === open, `${ON}: the menu is ${open ? 'open' : 'closed'}`, 3000);
const rightClick = async (node) => {
  await sendMouse({ type: 'click', button: 'right', position: center(node) });
  await shows(true);
};
const choose = async (value) => {
  menu().querySelector(`[value="${value}"]`).click();
  await shows(false);
  await frame();
  await frame();
};

const before = async () => {
  const text = await (await fetch(new URL('../../packages/components/tree/README.md', import.meta.url))).text();
  const block = text.slice(text.indexOf('**A file browser**')).match(/```js\n([\s\S]*?)```/)[1];
  code = block.replace(/^import .*$/gm, '');
  expect(/menuaction/.test(code) && !/^import/m.test(code), `${ON}: CONTROL, the recipe was found`).to.equal(true);
};
beforeEach(async () => {
  if (code === undefined) await before();
  new Function('moveInto', 'rename', code)(moveInto, rename);
  await until(() => item('src')?.getAttribute('role') === 'treeitem', `${ON}: the tree is served`, 3000);
});
afterEach(async () => {
  await sendMouse({ type: 'up' }).catch(() => {});
  document.body.innerHTML = '';
});

it('Delete by the keys takes the item with focus, and not the one last right-clicked', async () => {
  await rightClick(item('src'));
  await sendKeys({ press: 'Escape' });
  await shows(false);
  item('README.md').focus();
  await sendKeys({ press: 'Shift+F10' });
  await shows(true);
  await choose('delete');
  expect([item('README.md'), item('src') !== null], `${ON}: README.md goes and src stays`).to.deep.equal([null, true]);
});

it('Delete by a right-click takes the item under it, though another has focus (CONTROL)', async () => {
  item('src').focus();
  await rightClick(item('README.md').firstElementChild);
  await choose('delete');
  expect([item('README.md'), item('src') !== null], ON).to.deep.equal([null, true]);
});

it('a new file in a closed branch opens it, and its field has focus; Escape takes it away again', async () => {
  item('src').focus();
  await sendKeys({ press: 'ArrowLeft' });
  expect(item('src').getAttribute('aria-expanded'), `${ON}: CONTROL, closed`).to.equal('false');
  await rightClick(item('src').firstElementChild);
  await choose('file');
  await until(() => document.activeElement?.localName === 'input', `${ON}: the field has focus`, 2000);
  expect(item('src').contains(document.activeElement), ON).to.equal(true);
  await sendKeys({ press: 'Escape' });
  await until(() => item('src').querySelectorAll('li').length === 1, `${ON}: it is gone`, 2000);
});
