/**
 * **The List View in a real engine**: the handle slid with a real pointer moves a block (top level, and an item into another list) in one step of
 * undo, the line shows where it goes first, and Escape puts it back. The rows and the keys are the jsdom file's.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor.js';
import { listView } from '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor-list-view.js';
import { ON } from './engine.js';
import { until } from './until.js';

const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';
const middle = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
};

let box;
/** The editor with a List View in a nav beside it; the plugins given before it loads. */
const place = async (html) => {
  /** The one rule of the look the line needs to be placed at all. */
  box.innerHTML = '<style>[data-vera-part="list-view-line"]{position:absolute;top:0;inset-inline-start:0;height:2px}</style><div style="display:flex;gap:1rem;align-items:flex-start"><nav aria-label="List View" style="width:14rem;position:relative"></nav></div>';
  const nav = box.querySelector('nav');
  const host = document.createElement('vera-rich-text-editor');
  host.setAttribute('load', 'eager');
  host.style.cssText = 'display:block;flex:1';
  host.plugins = [listView(nav)];
  const field = host.appendChild(document.createElement('textarea'));
  field.setAttribute('aria-label', 'Text');
  field.value = html;
  nav.after(host);
  await until(() => host.getAttribute('data-vera-state') === 'live', 'the load', 3000);
  await until(() => nav.querySelector('[data-vera-part="list-view-item"]') !== null, 'the rows', 2000);
  const items = () => [...nav.querySelectorAll('[data-vera-part="list-view-item"]')];
  const labels = () => items().map((item) => item.getAttribute('aria-label'));
  const line = () => nav.querySelector('[data-vera-part="list-view-line"]');
  return { host, field, nav, items, labels, line };
};
/** A row's handle taken and slid, in steps as a hand goes, to just below `to` (or above, with `above`); `end` says how it ends. */
const slide = async (from, to, { above = false, end = 'up' } = {}) => {
  const handle = from.querySelector('[data-vera-part="list-view-handle"]');
  const [hx, hy] = middle(handle);
  await sendMouse({ type: 'move', position: [hx, hy] });
  await sendMouse({ type: 'down' });
  const box2 = to.getBoundingClientRect();
  const ty = Math.round(above ? box2.top + 3 : box2.bottom - 3);
  const tx = Math.round(box2.left + box2.width / 2);
  for (let i = 1; i <= 6; i++) await sendMouse({ type: 'move', position: [Math.round(hx + ((tx - hx) * i) / 6), Math.round(hy + ((ty - hy) * i) / 6)] });
  if (end === 'up') await sendMouse({ type: 'up' });
};

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(async () => {
  await sendMouse({ type: 'up' }).catch(() => {});
  box.remove();
});

describe('rich-text-editor List View', () => {
  it('a row slid below another moves its block there, the line shown first, and one undo puts it back', async () => {
    const { host, field, items, labels, line } = await place('<p>one</p><p>two</p><p>three</p>');
    const before = field.value;
    await slide(items()[0], items()[2], { end: 'hold' });
    expect(line().hidden, `${ON}: the line shows where it goes`).to.equal(false);
    await sendMouse({ type: 'up' });
    await until(() => labels().join() === 'Paragraph: two,Paragraph: three,Paragraph: one', 'the block moved', 2000);
    expect(line().hidden, ON).to.equal(true);
    host.querySelector('[data-vera-part="editor"]').focus();
    await sendKeys({ press: `${MOD}+z` });
    /** The written value has a line between blocks; the one the page gave has none. */
    await until(() => field.value.replace(/\n/g, '') === before && labels().join() === 'Paragraph: one,Paragraph: two,Paragraph: three', 'one undo', 2000);
  });

  it('a list item slid below another list\'s item goes into that list', async () => {
    const { labels, items } = await place('<ul><li><p>a</p></li><li><p>b</p></li></ul><p>mid</p><ul><li><p>x</p></li></ul>');
    /** Rows: the first list, a, b, mid, the second list, x. */
    expect(labels(), `${ON}: CONTROL, the rows`).to.have.length(6);
    await slide(items()[2], items()[5]);
    await until(() => labels().join() === 'Bulleted list: a,Item: a,Paragraph: mid,Bulleted list: xb,Item: x,Item: b', 'the item in the other list', 2000);
  });

  it('the line lies under the row it goes by, from the nav\'s start side, in a right-to-left nav as in a left-to-right one', async () => {
    const offsets = [];
    for (const dir of ['ltr', 'rtl']) {
      const { nav, items, line } = await place('<p>one</p><ul><li><p>a</p></li><li><p>b</p></li></ul>');
      nav.dir = dir;
      /** A level-2 row is indented on its start side, so the line's ends show which side it was measured from. */
      nav.style.cssText += ';padding:0 8px';
      for (const item of items()) item.style.paddingInlineStart = `${Number(item.getAttribute('aria-level')) * 16}px`;
      /** Rows: one, the list, a, b. Item b slid above item a: between the items, where an item may go. */
      await slide(items()[3], items()[2], { above: true, end: 'hold' });
      expect(line().hidden, `${ON}: CONTROL, ${dir}: the line shows`).to.equal(false);
      const a = line().getBoundingClientRect();
      const b = items()[2].getBoundingClientRect();
      offsets.push(`${dir} ${Math.round(Math.abs(a.left - b.left))} ${Math.round(Math.abs(a.right - b.right))}`);
      await sendKeys({ press: 'Escape' });
      await sendMouse({ type: 'up' });
    }
    expect(offsets, ON).to.deep.equal(['ltr 0 0', 'rtl 0 0']);
  });

  it('a press on a far row brings its block into view, with the caret in it', async () => {
    const { host, items } = await place(`<p>first</p>${'<p>more</p>'.repeat(120)}<p>far</p>`);
    window.scrollTo(0, 0);
    const far = host.querySelector('[data-vera-part="editor"]').lastElementChild;
    expect(far.getBoundingClientRect().top > innerHeight, `${ON}: CONTROL, the block starts out of view`).to.equal(true);
    items().at(-1).click();
    await until(() => {
      const { top, bottom } = far.getBoundingClientRect();
      return top >= 0 && bottom <= innerHeight;
    }, 'the far block in view', 2000);
    expect(getSelection().anchorNode?.parentElement?.closest('p') === far, ON).to.equal(true);
  });

  it('Escape while held puts the block back, with the line gone', async () => {
    const { field, labels, items, line } = await place('<p>one</p><p>two</p><p>three</p>');
    const before = field.value;
    const order = labels().join();
    await slide(items()[0], items()[2], { end: 'hold' });
    expect(line().hidden, `${ON}: CONTROL, the row is held`).to.equal(false);
    await sendKeys({ press: 'Escape' });
    expect(line().hidden, ON).to.equal(true);
    await sendMouse({ type: 'up' });
    expect([labels().join(), field.value], ON).to.deep.equal([order, before]);
  });
});
