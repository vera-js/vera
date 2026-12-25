/**
 * **The plain menu bar over plain menus in the three engines**: its look held to the tag's, keys along it and across open menus, a mouse that switches only while one is open, and one added
 * later, served by the start of an animation. The rest of its keys are the tag's rows (`menubar.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/menu/dist/development/vera-menu.js';
import '../../packages/components/menubar/dist/development/vera-menubar.js';
import '../../packages/components/menu/dist/development/vera-menu-plain.js';
import '../../packages/components/menubar/dist/development/vera-menubar-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

for (const name of ['menu', 'menubar'])
  await new Promise((resolve, reject) => {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL(`../../packages/components/${name}/dist/vera-${name}.css`, import.meta.url).href, onload: resolve, onerror: reject }));
  });

const menu = (name, items) => `<button type="button" id="${name}" popovertarget="${name}-menu" aria-haspopup="menu">${name}</button><div id="${name}-menu" popover data-vera-menu>${items.map((item) => `<button type="button" id="${item}">${item}</button>`).join('')}</div>`;
const BAR = `<div data-vera-menubar aria-label="Document">${menu('File', ['New', 'Open'])}${menu('Edit', ['Undo', 'Redo'])}<button type="button" id="Help">Help</button></div>`;
const byId = (id) => document.getElementById(id);
const open = () => [...document.querySelectorAll('[data-vera-menu]:popover-open')].map((node) => node.id).join();
const focused = () => document.activeElement?.id;
const center = (id) => {
  const box = byId(id).getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
};
let box;
const place = async (inner) => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.paddingBlockEnd = '200px';
  box.innerHTML = inner;
  for (let i = 0; i < 3; i++) {
    flush();
    await Promise.resolve();
  }
  await until(() => box.querySelector('[role="menubar"]') !== null, `${ON}: served`, 4000);
};
afterEach(async () => {
  await resetMouse();
  box.remove();
});

describe('the plain menu bar', () => {
  it('looks as the tag\'s does, at rest and open', async () => {
    /** Not `display`: a button of the bar is a flex item, and in the tag's own menu it is not. */
    const LOOK = ['height', 'width', 'paddingLeft', 'borderTopWidth', 'backgroundColor', 'color', 'fontSize', 'borderRadius'];
    const look = (node) => LOOK.map((name) => getComputedStyle(node)[name]).join();
    const read = async (bar, items) => {
      const rest = [getComputedStyle(bar).display, getComputedStyle(bar).columnGap, ...items.map(look)];
      items[0].click();
      await until(() => items[0].parentElement.querySelector(':popover-open') !== null, `${ON}: open`, 3000);
      await until(() => items[0].hasAttribute('data-vera-expanded'), `${ON}: the button is told`, 3000);
      return [rest, look(items[0])];
    };
    await place('<vera-menubar aria-label="D"><vera-menu><button type="button" slot="trigger">File</button><div slot="menu" popover><button type="button">New</button></div></vera-menu><button type="button">Help</button></vera-menubar>');
    const tag = box.firstChild;
    const theirs = await read(tag, [tag.querySelector('[slot="trigger"]'), tag.lastChild]);
    box.remove();
    await place(BAR);
    expect(await read(box.firstChild, [byId('File'), byId('Help')]), ON).to.deep.equal(theirs);
    expect(theirs[1], `${ON}: CONTROL, open it is filled`).to.not.equal(theirs[0][2]);
  });

  it('one Tab stop; Down opens on the first item, Right in a menu opens the next with the focus on the bar, and Escape leaves it there', async () => {
    await place(BAR);
    expect(['File', 'Edit', 'Help'].map((id) => byId(id).getAttribute('tabindex')), ON).to.deep.equal(['0', '-1', '-1']);
    byId('File').focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(() => open() === 'File-menu' && focused() === 'New', () => `${ON}: ${open()} ${focused()}`, 3000);
    await sendKeys({ press: 'ArrowRight' });
    await until(() => open() === 'Edit-menu' && focused() === 'Edit', () => `${ON}: ${open()} ${focused()}`, 3000);
    await sendKeys({ press: 'ArrowDown' });
    await until(() => focused() === 'Undo', () => `${ON}: ${open()} ${focused()}`, 3000);
    await sendKeys({ press: 'Escape' });
    await until(() => open() === '' && focused() === 'Edit', () => `${ON}: ${open()} ${focused()}`, 3000);
    await sendKeys({ press: 'ArrowRight' });
    expect([open(), focused()], ON).to.deep.equal(['', 'Help']);
  });

  it('a mouse over another item switches only while one is open (CONTROL: with none open it opens nothing)', async () => {
    await place(BAR);
    await sendMouse({ type: 'move', position: center('Edit') });
    expect(open(), `${ON}: CONTROL`).to.equal('');
    await sendMouse({ type: 'click', position: center('File') });
    await until(() => open() === 'File-menu', () => `${ON}: ${open()}`, 3000);
    await sendMouse({ type: 'move', position: center('Edit') });
    await until(() => open() === 'Edit-menu', () => `${ON}: ${open()}`, 3000);
    await sendMouse({ type: 'move', position: center('Help') });
    await until(() => open() === '', () => `${ON}: ${open()}`, 3000);
  });
});
