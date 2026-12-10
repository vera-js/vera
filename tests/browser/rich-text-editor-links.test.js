/**
 * **The link card in a real engine**: the page's card floats under the link the caret is in, with its address, and goes when the caret
 * leaves; its Unlink takes a link a bold word splits, whole; link-edit chooses the whole link; Escape in the card goes back to the text.
 * Right to left, the card is under the link too, on one line and wrapped. The paste and the link run are the jsdom file's.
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
   * The card's anchor spans the link's last line: on one line the link itself, its ends in either order; wrapped, from the editor's edge
   * on the side the host's direction starts to the link's end. Left to right is the CONTROL that the instrument reads the anchor.
   */
  for (const dir of ['ltr', 'rtl'])
    for (const wrapped of [false, true])
      it(`${dir}${wrapped ? ', wrapped' : ''}: the card's anchor spans the link's last line`, async () => {
        box.style.width = wrapped ? '14em' : '';
        const text = wrapped ? 'a long link that goes on over two lines or more' : 'the link';
        const { host, editor, caretIn, shown } = await place(`<p>x <a href="https://a.b/">${text}</a> y</p>`, ` dir="${dir}"`);
        caretIn(text.slice(0, 4));
        await until(shown, 'the card', 2000);
        const link = editor.querySelector('a[href]');
        const lines = link.getClientRects();
        expect(lines.length > 1, `${ON}: CONTROL, the link is ${wrapped ? '' : 'not '}wrapped`).to.equal(wrapped);
        const last = lines[lines.length - 1];
        const edge = editor.getBoundingClientRect();
        const want = !wrapped ? [last.left, last.right] : dir === 'rtl' ? [last.left, edge.right] : [edge.left, last.right];
        await until(() => {
          const anchor = host.querySelector('[data-vera-part="selection-anchor"]:popover-open')?.getBoundingClientRect();
          return anchor !== undefined && Math.abs(anchor.left - want[0]) <= 2 && Math.abs(anchor.right - want[1]) <= 2;
        }, `${ON}: the anchor at [${want.map(Math.round)}]`, 2000);
        box.style.width = '';
      });
});
