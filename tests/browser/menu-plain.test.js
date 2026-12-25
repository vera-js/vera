/**
 * **The plain menu in the three engines**: its look and place held to the tag's, opened by keys, a press and no script, a context menu at the pointer and by the keyboard, submenus by keys and
 * a resting mouse, a button in a toolbar, items replaced while it is open, and a shadow root. What the script writes and says is `tests/menu-plain.test.mjs`'s.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/menu/dist/development/vera-menu.js';
import '../../packages/components/toolbar/dist/development/vera-toolbar.js';
import { adopt, show } from '../../packages/components/menu/dist/development/vera-menu-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const SHEET = new URL('../../packages/components/menu/dist/vera-menu.css', import.meta.url).href;
const link = (into) =>
  new Promise((resolve, reject) => {
    const node = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: SHEET, onload: resolve, onerror: reject });
    into.append(node);
  });
await link(document.head);

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'padding:40px;display:flow-root';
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
const byId = (id) => document.getElementById(id);
const isOpen = (id) => byId(id).matches(':popover-open');
const focused = () => document.activeElement?.getAttribute('value') ?? document.activeElement?.id ?? '';
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
};
const SUB = '<button type="button" id="p-share" value="share" popovertarget="p-sub" aria-haspopup="menu">Share</button><div id="p-sub" popover data-vera-menu><button type="button" value="mail">By mail</button></div>';
const ITEMS = '<button type="button" value="new">New <kbd>F2</kbd></button><button type="button" value="off" disabled>Off</button><hr><button type="button" role="menuitemcheckbox" aria-checked="true" value="wrap">Wrap</button>';
const PLAIN = (more = '') => `<button type="button" id="p-go" popovertarget="p-menu" aria-haspopup="menu">Go</button><div id="p-menu" popover data-vera-menu aria-label="Acts">${ITEMS}${more}</div>`;

describe('the plain menu', () => {
  it('looks as the tag\'s does and opens in the same place', async () => {
    const read = async (trigger, menu) => {
      trigger.click();
      await until(() => menu.matches(':popover-open') && getComputedStyle(menu).opacity === '1' && menu.getAnimations({ subtree: true }).length === 0, `${ON}: open`, 3000);
      const [from, at] = [trigger.getBoundingClientRect(), menu.getBoundingClientRect()];
      const look = (node, more = '') => ['display', 'height', 'width', 'paddingLeft', 'borderTopWidth', 'backgroundColor', 'color', 'fontSize', 'opacity', 'marginLeft'].map((name) => getComputedStyle(node, more)[name]).join();
      return [at.left - from.left, at.top - from.bottom, look(menu), ...[...menu.children].map((node) => `${look(node)} ${getComputedStyle(node, '::before').content}`), look(menu.querySelector('kbd'))];
    };
    const tag = (await mount(`<vera-menu><button type="button" slot="trigger">Go</button><div slot="menu" aria-label="Acts">${ITEMS}</div></vera-menu>`)).firstChild;
    const theirs = await read(tag.firstChild, tag.lastChild);
    tag.parentNode.remove();
    await mount(PLAIN());
    expect(await read(byId('p-go'), byId('p-menu')), ON).to.deep.equal(theirs);
  });

  it('ArrowDown and Enter open it at the first item, ArrowUp at the last, a press on the menu itself; Escape gives the focus back, and nothing was written before', async () => {
    const wrap = await mount(PLAIN());
    const written = wrap.innerHTML;
    byId('p-go').focus();
    expect(wrap.innerHTML, ON).to.equal(written);
    for (const [key, first] of [['ArrowDown', 'new'], ['ArrowUp', 'wrap'], ['Enter', 'new']]) {
      await sendKeys({ press: key });
      await until(() => isOpen('p-menu') && focused() === first, () => `${ON}: ${key}: "${focused()}"`, 3000);
      await sendKeys({ press: 'Escape' });
      await until(() => !isOpen('p-menu') && focused() === 'p-go', () => `${ON}: back: "${focused()}"`, 3000);
    }
    await sendMouse({ type: 'click', position: center(byId('p-go')) });
    await until(() => isOpen('p-menu') && focused() === 'p-menu', () => `${ON}: pressed: "${focused()}"`, 3000);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'ArrowDown' });
    expect(focused(), `${ON}: past the disabled one`).to.equal('wrap');
  });

  it('one we open has the focus at once: an ArrowDown in the same task is its own, and its toggle takes nothing back', async () => {
    await mount(PLAIN('<button type="button" value="last">Last</button>'));
    const done = new Promise((resolve) => byId('p-menu').addEventListener('toggle', () => setTimeout(resolve, 0), { once: true }));
    show(byId('p-menu'));
    const first = focused();
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    const second = focused();
    expect([first, second !== first && second !== ''], `${ON}: the first, then another (${second})`).to.deep.equal(['new', true]);
    await done;
    expect(focused(), `${ON}: and still, after the toggle`).to.equal(second);
  });

  it('in our toolbar ArrowRight is the toolbar\'s and ArrowDown the menu\'s; a key the page took opens nothing', async () => {
    await mount(`<vera-toolbar aria-label="Bar"><button type="button" value="bold">B</button>${PLAIN()}<button type="button" value="last">L</button></vera-toolbar>`);
    byId('p-go').focus();
    await sendKeys({ press: 'ArrowRight' });
    expect([focused(), isOpen('p-menu')], ON).to.deep.equal(['last', false]);
    byId('p-go').focus();
    byId('p-go').addEventListener('keydown', (event) => event.preventDefault(), { once: true });
    await sendKeys({ press: 'ArrowDown' });
    expect(isOpen('p-menu'), `${ON}: taken`).to.equal(false);
    await sendKeys({ press: 'ArrowDown' });
    await until(() => isOpen('p-menu') && focused() === 'new', () => `${ON}: "${focused()}"`, 3000);
  });

  it('a right press opens a context menu at the pointer, on another target it opens there, and the key opens it at what has the focus', async () => {
    await mount(`<div id="p-x" tabindex="0" style="height:60px" data-vera-context-menu="p-menu">x<button type="button" id="p-in">in</button></div><div id="p-y" style="height:60px" data-vera-context-menu="p-menu">y</div>${PLAIN()}`);
    const log = [];
    byId('p-menu').addEventListener('beforemenuopen', (event) => log.push(event.detail.target.id));
    const place = () => {
      const { left, top } = byId('p-menu').getBoundingClientRect();
      return [Math.round(left), Math.round(top)];
    };
    const at = async (id) => {
      const box = byId(id).getBoundingClientRect();
      /** The second further to the start: the first one's menu is open over its middle. */
      const [x, y] = [Math.round(box.left + box.width / (id === 'p-y' ? 4 : 2)), Math.round(box.top + box.height / 2)];
      await sendMouse({ type: 'click', button: 'right', position: [x, y] });
      await until(() => log.at(-1) === id && isOpen('p-menu'), () => `${ON}: ${id}: ${log}`, 3000);
      if (CSS.supports('position-anchor', '--a')) expect(place(), `${ON}: ${id}`).to.deep.equal([x, y + 4]);
    };
    await at('p-x');
    /** Beside the menu that is open. */
    await at('p-y');
    expect(log, ON).to.deep.equal(['p-x', 'p-y']);
    await sendKeys({ press: 'Escape' });
    await until(() => !isOpen('p-menu'), `${ON}: closed`, 3000);
    byId('p-in').focus();
    await sendKeys({ press: 'Shift+F10' });
    await until(() => isOpen('p-menu') && focused() === 'new', () => `${ON}: by the key: "${focused()}"`, 3000);
    const box = byId('p-in').getBoundingClientRect();
    if (CSS.supports('position-anchor', '--a')) expect(place(), `${ON}: at the button in it`).to.deep.equal([Math.round(box.left), Math.round(box.bottom + 4)]);
  });

  it('a submenu: ArrowRight goes in, ArrowLeft comes out, a resting mouse opens it beside its item, and a choice closes both', async () => {
    await mount(PLAIN(SUB));
    const log = [];
    byId('p-menu').addEventListener('menuaction', (event) => log.push(event.detail.value));
    byId('p-go').focus();
    await sendKeys({ press: 'ArrowUp' });
    await until(() => focused() === 'share', () => `${ON}: "${focused()}"`, 3000);
    await sendKeys({ press: 'ArrowRight' });
    await until(() => isOpen('p-sub') && focused() === 'mail', () => `${ON}: in: "${focused()}"`, 3000);
    await sendKeys({ press: 'ArrowLeft' });
    await until(() => !isOpen('p-sub') && focused() === 'share', () => `${ON}: out: "${focused()}"`, 3000);
    await sendMouse({ type: 'move', position: center(byId('p-share')) });
    await until(() => isOpen('p-sub'), `${ON}: resting`, 3000);
    if (CSS.supports('position-anchor', '--a')) expect(byId('p-sub').getBoundingClientRect().left, `${ON}: beside`).to.be.at.least(byId('p-share').getBoundingClientRect().right);
    byId('p-sub').firstChild.click();
    await until(() => !isOpen('p-sub') && !isOpen('p-menu') && focused() === 'p-go', () => `${ON}: closed: "${focused()}"`, 3000);
    expect(log, ON).to.deep.equal(['mail']);
  });

  it('items replaced while it is open are walked, and the focus of the one that went is the menu\'s', async () => {
    await mount(PLAIN());
    byId('p-go').focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(() => focused() === 'new', () => `${ON}: "${focused()}"`, 3000);
    byId('p-menu').innerHTML = '<button type="button" value="a">A</button><button type="button" value="b">B</button>';
    await until(() => focused() === 'p-menu', () => `${ON}: "${focused()}"`, 2000);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'ArrowDown' });
    expect([focused(), byId('p-menu').lastChild.getAttribute('role')], ON).to.deep.equal(['b', 'menuitem']);
  });

  it('in a shadow root, after adopt(root): opened by a key, and Escape gives the focus back', async () => {
    const host = (await mount('<p></p>')).firstChild;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = PLAIN();
    await link(root);
    adopt(root);
    root.getElementById('p-go').focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(() => root.activeElement?.getAttribute('value') === 'new', () => `${ON}: "${root.activeElement?.outerHTML}"`, 3000);
    await sendKeys({ press: 'Escape' });
    await until(() => root.activeElement?.id === 'p-go', () => `${ON}: "${root.activeElement?.outerHTML}"`, 3000);
  });
});
