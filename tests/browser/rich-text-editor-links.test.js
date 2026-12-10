/**
 * **The link card in a real engine**: the page's card floats under the link the caret is in, with its address, and goes when the caret
 * leaves; its Unlink takes a link a bold word splits, whole; link-edit chooses the whole link; Escape in the card goes back to the text.
 * Right to left, and an English address in right-to-left text, the card is under the link too, on one line and wrapped. The paste and the link run are the jsdom file's.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor.js';
import { ON } from './engine.js';
import { until } from './until.js';

const CARD =
  '<div data-vera-part="link-card" hidden><a data-vera-part="link-address">address</a><button type="button" data-format="link-edit">Edit</button><button type="button" data-format="link">Unlink</button></div>';

let box;
const place = async (html, attributes = '') => {
  box.innerHTML = `<vera-rich-text-editor load="eager"${attributes}>${CARD}<textarea aria-label="Text" rows="6"></textarea></vera-rich-text-editor>`;
  const host = box.querySelector('vera-rich-text-editor');
  const field = host.querySelector('textarea');
  field.value = html;
  await until(() => host.getAttribute('data-vera-state') === 'live', 'the load', 3000);
  const editor = host.querySelector('[data-vera-part="editor"]');
  const card = host.querySelector('[data-vera-part="link-card"]');
  /** The caret one letter into `text`, by the page's own selection. */
  const caretIn = (text) => {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const at = walker.currentNode.data.indexOf(text);
      if (at >= 0) {
        editor.focus();
        getSelection().collapse(walker.currentNode, at + 1);
        return;
      }
    }
    throw new Error(`CONTROL: "${text}" is in the editor`);
  };
  const shown = () => card.matches(':popover-open') && card.getBoundingClientRect().height > 0;
  return { host, field, editor, card, caretIn, shown };
};

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

describe('rich-text-editor link card', () => {
  it('floats under the link the caret is in, with its address, and goes when the caret leaves it', async () => {
    const { card, caretIn, shown } = await place('<p>plain <a href="https://www.example.com/page/">the link</a> after</p>');
    expect(shown(), `${ON}: CONTROL, no card before the caret is in a link`).to.equal(false);
    caretIn('the link');
    await until(shown, 'the card', 2000);
    const address = card.querySelector('a');
    expect([address.getAttribute('href'), address.textContent], ON).to.deep.equal(['https://www.example.com/page/', 'example.com/page']);
    const link = document.querySelector('vera-rich-text-editor a[href]:not([data-vera-part])').getBoundingClientRect();
    const placed = card.getBoundingClientRect();
    expect(placed.top >= link.bottom - 1 || placed.bottom <= link.top + 1, `${ON}: the card is beside the link, not on it`).to.equal(true);
    caretIn('after');
    await until(() => !shown(), 'the card gone', 2000);
  });

  it('Unlink takes a link a bold word splits, whole', async () => {
    const { field, card, caretIn, shown } = await place('<p>a <a href="https://a.b/">foo <strong>bar</strong> baz</a> b</p>');
    caretIn('foo');
    await until(shown, 'the card', 2000);
    card.querySelector('[data-format="link"]').click();
    await until(() => field.value === '<p>a foo <strong>bar</strong> baz b</p>', 'the whole link gone', 2000);
  });

  it('Edit chooses the whole link; Escape in the card goes back to the text', async () => {
    const { editor, card, caretIn, shown } = await place('<p>a <a href="https://a.b/">foo <strong>bar</strong> baz</a> b</p>');
    caretIn('baz');
    await until(shown, 'the card', 2000);
    card.querySelector('button').focus();
    expect(card.contains(document.activeElement), `${ON}: CONTROL, the focus is in the card`).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await until(() => editor.contains(document.activeElement) || document.activeElement === editor, 'the focus back in the text', 2000);
    card.querySelector('[data-format="link-edit"]').click();
    await until(() => getSelection().toString() === 'foo bar baz', 'the whole link chosen', 2000);
  });

  /**
   * The card's anchor spans the link's lowest line, where the link is drawn there: read from the link's own boxes, in English left to
   * right, Hebrew right to left, and an English address in a right-to-left editor (its line runs left to right inside the paragraph, so
   * its end is drawn where a right-to-left link's start would be), each on one line and wrapped. English left to right is the CONTROL
   * that the instrument reads the anchor.
   */
  const LONG = { en: 'a long link that goes on over two lines or more', he: 'קישור ארוך שממשיך על פני שתי שורות או יותר' };
  for (const [dir, words] of [['ltr', 'en'], ['rtl', 'he'], ['rtl', 'en']])
    for (const wrapped of [false, true])
      it(`${dir}, ${words}${wrapped ? ', wrapped' : ''}: the card's anchor spans the link's lowest line`, async () => {
        box.style.width = wrapped ? '14em' : '';
        const text = wrapped ? LONG[words] : LONG[words].split(' ').slice(0, 2).join(' ');
        /** The editor's text is dir=auto, so a paragraph takes its direction from its first letter: a right-to-left one opens in Hebrew. */
        const [before, after] = dir === 'rtl' ? ['לפני', 'אחרי'] : ['x', 'y'];
        const { host, editor, caretIn, shown } = await place(`<p>${before} <a href="https://a.b/">${text}</a> ${after}</p>`, ` dir="${dir}"`);
        expect(getComputedStyle(editor.querySelector('p')).direction, `${ON}: CONTROL, the paragraph's direction`).to.equal(dir);
        caretIn(text.slice(0, 4));
        await until(shown, 'the card', 2000);
        const boxes = [...editor.querySelector('a[href]').getClientRects()].filter((line) => line.width > 0);
        const lowest = boxes.reduce((low, line) => (line.top > low.top ? line : low));
        const last = boxes.filter((line) => line.bottom > lowest.top);
        const want = [Math.min(...last.map((line) => line.left)), Math.max(...last.map((line) => line.right))];
        expect(boxes.some((line) => line.bottom <= lowest.top), `${ON}: CONTROL, the link is ${wrapped ? '' : 'not '}wrapped`).to.equal(wrapped);
        await until(() => {
          const anchor = host.querySelector('[data-vera-part="selection-anchor"]:popover-open')?.getBoundingClientRect();
          if (anchor !== undefined && Math.abs(anchor.left - want[0]) <= 2 && Math.abs(anchor.right - want[1]) <= 2) return true;
          throw new Error(`the anchor at [${anchor === undefined ? 'none' : [anchor.left, anchor.right].map(Math.round)}]`);
        }, `${ON}: the anchor at [${want.map(Math.round)}]`, 2000);
      });
});

describe('rich-text-editor link options', () => {
  it("the card's new-tab and rel buttons say what the link has, and change it", async () => {
    const { field, card, caretIn, shown } = await place('<p>a <a href="https://a.b/" rel="sponsored">foo</a> b</p>');
    card.insertAdjacentHTML('beforeend', '<button type="button" data-format="link-new-tab" aria-pressed="false">Tab</button><button type="button" data-format="link-rel" value="nofollow" aria-pressed="false">Nofollow</button><button type="button" data-format="link-rel" value="sponsored" aria-pressed="false">Sponsored</button>');
    const pressed = (selector) => card.querySelector(selector).getAttribute('aria-pressed');
    caretIn('foo');
    await until(shown, 'the card', 2000);
    await until(() => pressed('[value="sponsored"]') === 'true', 'sponsored on: the served rel', 2000);
    expect([pressed('[data-format="link-new-tab"]'), pressed('[value="nofollow"]')], `${ON}: CONTROL, the others off`).to.deep.equal(['false', 'false']);
    card.querySelector('[data-format="link-new-tab"]').click();
    await until(() => field.value === '<p>a <a href="https://a.b/" rel="sponsored" target="_blank">foo</a> b</p>', 'a new tab', 2000);
    card.querySelector('[value="nofollow"]').click();
    await until(() => field.value === '<p>a <a href="https://a.b/" rel="nofollow sponsored" target="_blank">foo</a> b</p>', 'nofollow on', 2000);
    await until(() => pressed('[value="nofollow"]') === 'true' && pressed('[data-format="link-new-tab"]') === 'true', 'both pressed', 2000);
  });
});
