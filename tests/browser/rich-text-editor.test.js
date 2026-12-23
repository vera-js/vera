/**
 * **<vera-rich-text-editor> in the three engines: what jsdom cannot answer.** Real keys and what the textarea is told, focus after a press, the
 * host's states, a kept text, a paste that would run something, and the prompt. What each command makes of a document, and the checks on a
 * plugin, are `tests/rich-text-editor-live.test.mjs`'s.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';
import { outline } from '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor-outline.js';

const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';
const BUTTONS = '<button type="button" data-format="bold" aria-pressed="false">B</button><button type="button" data-format="heading" value="3" aria-pressed="false">H</button>';
const press = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
};

let box;
/** The editor in a form, with `html` in the textarea, loaded at once. */
const place = (html, attributes = '') => {
  box.innerHTML = `<form><vera-rich-text-editor load="eager" ${attributes}>${BUTTONS}<textarea aria-label="Text" rows="6"></textarea></vera-rich-text-editor></form>`;
  const host = box.querySelector('vera-rich-text-editor');
  const field = host.querySelector('textarea');
  field.value = html;
  return { host, field, bold: host.querySelector('[data-format="bold"]'), heading: host.querySelector('[data-format="heading"]') };
};
const settled = (host) => until(() => ['live', 'kept', 'failed'].includes(host.getAttribute('data-vera-state')), 'the load', 3000);
/** Which of the value's paragraphs has these words, whatever stands between them. */
const placeOf = (field, words) => [...new DOMParser().parseFromString(field.value, 'text/html').querySelectorAll('p')].findIndex((each) => each.textContent === words);
const editorOf = (host) => host.querySelector('[data-vera-part="editor"]');
/** The caret after the text `text`, by the engine's own selection. */
const caretAfter = (host, text) => {
  const editor = editorOf(host);
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const at = walker.currentNode.data.indexOf(text);
    if (at >= 0) {
      editor.focus();
      getSelection().collapse(walker.currentNode, at + text.length);
      return;
    }
  }
  throw new Error(`CONTROL: "${text}" is in the editor`);
};
const selectText = (host, text) => {
  const editor = editorOf(host);
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const at = walker.currentNode.data.indexOf(text);
    if (at >= 0) {
      editor.focus();
      getSelection().setBaseAndExtent(walker.currentNode, at, walker.currentNode, at + text.length);
      return;
    }
  }
  throw new Error(`CONTROL: "${text}" is in the editor`);
};
const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

describe('rich-text-editor', () => {
  it('loads into the textarea\'s place, and a real key is written to it as HTML with one input', async () => {
    const { host, field } = place('<p>one</p>');
    await settled(host);
    expect(host.getAttribute('data-vera-state'), ON).to.equal('live');
    expect(editorOf(host)?.getAttribute('contenteditable'), ON).to.equal('true');
    let inputs = 0;
    field.addEventListener('input', () => inputs++);
    caretAfter(host, 'one');
    await frame();
    await sendKeys({ type: 'x' });
    await until(() => field.value === '<p>onex</p>', 'the letter in the value', 2000);
    expect(inputs, ON).to.equal(1);
  });

  it('a press on a button runs its command, leaves focus in the editor, and its aria-pressed follows', async () => {
    const { host, field, bold } = place('<p>one two</p>');
    await settled(host);
    selectText(host, 'two');
    await frame();
    await press(bold);
    await until(() => field.value === '<p>one <strong>two</strong></p>', 'bold', 2000);
    expect(document.activeElement === editorOf(host), `${ON}: focus stays`).to.equal(true);
    await until(() => bold.getAttribute('aria-pressed') === 'true', 'aria-pressed', 2000);
  });

  it('Mod-B and Mod-Z by real keys', async () => {
    const { host, field } = place('<p>one two</p>');
    await settled(host);
    selectText(host, 'one');
    await frame();
    await sendKeys({ press: `${MOD}+b` });
    await until(() => field.value === '<p><strong>one</strong> two</p>', 'bold', 2000);
    await sendKeys({ press: `${MOD}+z` });
    await until(() => field.value === '<p>one two</p>', 'undone', 2000);
  });

  it('a text with what may not be in the editor stays in the textarea, says why, and hides the buttons; lossy opens it', async () => {
    const lossy = '<p>a</p><iframe src="about:blank"></iframe>';
    const kept = place(lossy);
    await settled(kept.host);
    expect(kept.host.getAttribute('data-vera-state'), ON).to.equal('kept');
    expect(kept.host.getAttribute('data-kept-note'), ON).to.be.a('string').and.not.equal('');
    expect(kept.field.getAttribute('aria-description'), ON).to.equal(kept.host.getAttribute('data-kept-note'));
    expect(kept.bold.hidden && kept.heading.hidden, `${ON}: the buttons are hidden`).to.equal(true);
    expect(editorOf(kept.host), ON).to.equal(null);
    expect(kept.field.value, ON).to.equal(lossy);
    /** CONTROL: the same text with lossy is opened. */
    const open = place(lossy, 'lossy');
    await settled(open.host);
    expect(open.host.getAttribute('data-vera-state'), ON).to.equal('live');
  });

  /**
   * Our cleaning runs on a paste: the text of a raw-text element (`iframe`, `xmp`) is what it removes and what the schema alone keeps, since
   * ProseMirror's parser reads an element it does not know by its children. Red with the cleaning taken out (planted, Chromium and WebKit,
   * Windows). A picture's handler does not run either way: ProseMirror reads a paste in a document of its own.
   */
  it('a paste is cleaned: a raw-text element\'s text does not come in, and a picture\'s handler does not run (Chromium and WebKit; Firefox pins why not)', async () => {
    const html = '<p>t</p><iframe>evil-iframe</iframe><xmp>evil-xmp</xmp><img src="data:," onerror="window.__veraRan = (window.__veraRan ?? 0) + 1">';
    const data = new DataTransfer();
    data.setData('text/html', html);
    const carried = new ClipboardEvent('paste', { clipboardData: data }).clipboardData?.getData('text/html') ?? '';
    if (ENGINE?.name === 'Firefox') {
      /**
       * A paste made by a script carries no data in Firefox (the event's DataTransfer reads empty), so the editor's paste cannot be driven there
       * without the system clipboard. Red the day it carries it: then this row measures Firefox too.
       */
      expect(carried, ON).to.equal('');
      return;
    }
    expect(carried, `${ON}: CONTROL, the event carries the HTML`).to.equal(html);
    window.__veraRan = 0;
    /** CONTROL: the HTML in a live document runs its handler. */
    const control = document.body.appendChild(document.createElement('div'));
    control.innerHTML = html;
    await until(() => window.__veraRan === 1, 'CONTROL: the handler runs in the page', 2000);
    control.remove();
    const { host, field } = place('<p>one</p>');
    await settled(host);
    caretAfter(host, 'one');
    await frame();
    editorOf(host).dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    await until(() => field.value !== '<p>one</p>' && field.value.includes('t<'), 'the paste is in', 2000);
    expect(field.value.includes('evil'), `${ON}: ${field.value}`).to.equal(false);
    /** An absence is read after a sentinel of the same kind, put in later, has fired. */
    const sentinel = document.body.appendChild(document.createElement('img'));
    sentinel.onerror = () => (window.__veraSentinel = true);
    sentinel.src = 'data:,';
    await until(() => window.__veraSentinel === true, 'the sentinel', 2000);
    sentinel.remove();
    expect(window.__veraRan, ON).to.equal(1);
  });

  it('a block\'s handle stays while the pointer goes from the block to it, and a press on it selects the block', async () => {
    const { host } = place('<p>one</p><p>two</p><p>three</p>');
    /** The gutter the look reserves: the tools sit in it, inside the element. */
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    const second = editorOf(host).children[1];
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [Math.round(left + width / 2), Math.round(top + height / 2)];
    };
    await sendMouse({ type: 'move', position: middle(second) });
    await until(() => handle() !== null && !handle().hidden && second.getAttribute('data-vera-block') === 'hovered', 'the handle on the hovered block', 2000);
    /** Out of the text and across the gutter, in steps, as a hand goes. */
    const [, y] = middle(second);
    const [toX] = middle(handle());
    for (let x = Math.round(second.getBoundingClientRect().left) - 1; x >= toX; x -= 4) await sendMouse({ type: 'move', position: [x, y] });
    await sendMouse({ type: 'move', position: middle(handle()) });
    expect(handle().hidden, `${ON}: the handle is still there`).to.equal(false);
    await press(handle());
    await until(() => second.getAttribute('data-vera-block') === 'selected', 'the block selected', 2000);
    /** CONTROL: the pointer leaving the element lets the block go. */
    await sendMouse({ type: 'move', position: [2, 2] });
    await until(() => editorOf(host).querySelector('[data-vera-block="hovered"]') === null, 'the hover let go', 2000);
  });

  it('Shift and a press on a handle chooses every block from the chosen one to it, and Turn into takes them all (CONTROL: a press alone chooses one)', async () => {
    const { host, field } = place('<p>one</p><p>two</p><p>three</p><p>four</p>');
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    const blocks = [...editorOf(host).children];
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [Math.round(left + width / 2), Math.round(top + height / 2)];
    };
    const pressHandleOf = async (block, shift) => {
      await sendMouse({ type: 'move', position: middle(block) });
      await until(() => handle() !== null && !handle().hidden && block.getAttribute('data-vera-block') === 'hovered', 'the handle on the block', 2000);
      const [, y] = middle(block);
      const [toX] = middle(handle());
      for (let x = Math.round(block.getBoundingClientRect().left) - 1; x >= toX; x -= 4) await sendMouse({ type: 'move', position: [x, y] });
      if (shift) await sendKeys({ down: 'Shift' });
      try {
        await press(handle());
      } finally {
        if (shift) await sendKeys({ up: 'Shift' });
      }
    };
    await pressHandleOf(blocks[1], false);
    await until(() => blocks[1].getAttribute('data-vera-block') === 'selected', 'CONTROL: the second block chosen alone', 2000);
    await pressHandleOf(blocks[3], true);
    await until(() => getSelection().toString().replace(/\s+/g, ' ').trim() === 'two three four', 'two to four chosen', 2000);
    expect(host.format('turn', 'heading-2'), `${ON}: turned`).to.equal(true);
    await until(() => field.value === '<p>one</p>\n<h2>two</h2>\n<h2>three</h2>\n<h2>four</h2>', 'three headings, one left a paragraph', 2000);
  });

  it('a block dragged by its handle below another moves there in one step, and one undo puts it back', async () => {
    const { host, field } = place('<p>one</p>\n<p>two</p>\n<p>three</p>');
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    const [first, , third] = editorOf(host).children;
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [Math.round(left + width / 2), Math.round(top + height / 2)];
    };
    await sendMouse({ type: 'move', position: middle(first) });
    await until(() => handle() !== null && !handle().hidden && first.getAttribute('data-vera-block') === 'hovered', 'the handle on the first block', 2000);
    const [hx, hy] = middle(handle());
    await sendMouse({ type: 'move', position: [hx, hy] });
    await sendMouse({ type: 'down' });
    const below = third.getBoundingClientRect().bottom + 2;
    for (let y = hy; y <= below; y += 6) await sendMouse({ type: 'move', position: [hx + 40, Math.round(y)] });
    await sendMouse({ type: 'move', position: [hx + 40, Math.round(below)] });
    await until(() => !host.querySelector('[data-vera-part="drop-line"]').hidden, 'the line where it would go', 2000);
    await sendMouse({ type: 'up' });
    await until(() => field.value === '<p>two</p>\n<p>three</p>\n<p>one</p>', 'moved below three', 2000);
    await sendKeys({ press: `${MOD}+z` });
    await until(() => field.value === '<p>one</p>\n<p>two</p>\n<p>three</p>', 'one undo, back', 2000);
  });

  it("a quote in a list's item has its own handle, and dragged by it below the list it leaves the list (CONTROL: a top paragraph's handle is its own)", async () => {
    const { host } = place('<ol><li><p>soak</p><blockquote><p>ten minutes</p></blockquote></li><li><p>flatten</p></li></ol><p>after</p>');
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    const editor = editorOf(host);
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [Math.round(left + width / 2), Math.round(top + height / 2)];
    };
    const after = editor.lastElementChild;
    await sendMouse({ type: 'move', position: middle(after) });
    await until(() => after.getAttribute('data-vera-block') === 'hovered', `${ON}: CONTROL, a top paragraph is its own block`, 2000);
    const quote = editor.querySelector('ol blockquote');
    await sendMouse({ type: 'move', position: middle(quote.firstElementChild) });
    await until(() => quote.getAttribute('data-vera-block') === 'hovered' && editor.querySelector('ol').getAttribute('data-vera-block') !== 'hovered', `${ON}: the quote is hovered, not the list`, 2000);
    await until(() => handle() !== null && !handle().hidden && Math.abs(handle().getBoundingClientRect().top - quote.getBoundingClientRect().top) < quote.getBoundingClientRect().height, `${ON}: the handle beside the quote`, 2000);
    const [hx, hy] = middle(handle());
    await sendMouse({ type: 'move', position: [hx, hy] });
    await sendMouse({ type: 'down' });
    const below = after.getBoundingClientRect().bottom + 2;
    for (let y = hy; y <= below; y += 6) await sendMouse({ type: 'move', position: [hx + 40, Math.round(y)] });
    await sendMouse({ type: 'move', position: [hx + 40, Math.round(below)] });
    await until(() => !host.querySelector('[data-vera-part="drop-line"]').hidden, 'the line where it would go', 2000);
    await sendMouse({ type: 'up' });
    await until(() => editor.querySelector('ol blockquote') === null && editor.lastElementChild.tagName === 'BLOCKQUOTE', `${ON}: out of the list, below the paragraph`, 2000);
    await sendMouse({ type: 'move', position: [2, 2] });
  });

  /** A right-to-left editor's gutter is on its right, its start side, where the look reserves the room. */
  const gutterOf = async (html, dir) => {
    const { host, field } = place(html);
    if (dir !== undefined) host.setAttribute('dir', dir);
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const plus = () => host.querySelector('[data-vera-part="inserter"]');
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [Math.round(left + width / 2), Math.round(top + height / 2)];
    };
    const hover = async (block) => {
      await sendMouse({ type: 'move', position: middle(block) });
      await until(() => handle() !== null && !handle().hidden && block.getAttribute('data-vera-block') === 'hovered', 'the handle on the hovered block', 2000);
    };
    return { host, field, handle, plus, middle, hover };
  };

  it('in a right-to-left editor the handle is 2px past the block\'s right and the + further out, inside the element, with an element no style positions (CONTROL: left to right, 2px before its left)', async () => {
    for (const dir of ['rtl', 'ltr']) {
      const { host, handle, plus, hover } = await gutterOf('<p>one</p><p>two</p>', dir);
      const block = editorOf(host).children[1];
      await hover(block);
      const at = block.getBoundingClientRect();
      const [h, p, own] = [handle(), plus(), host].map((node) => node.getBoundingClientRect());
      if (dir === 'rtl') {
        expect(Math.abs(h.left - at.right - 2) < 1 && p.left >= h.right && p.right <= own.right, `${ON}: rtl handle ${h.left}..${h.right}, + ${p.left}..${p.right}, block right ${at.right}, element right ${own.right}`).to.equal(true);
      } else {
        expect(Math.abs(at.left - 2 - h.right) < 1 && p.right <= h.left && p.left >= own.left, `${ON}: CONTROL: ltr handle ${h.left}..${h.right}, + ${p.left}..${p.right}, block left ${at.left}`).to.equal(true);
      }
      host.remove();
    }
  });

  it('a right-to-left paragraph in a left-to-right editor keeps the editor\'s left gutter', async () => {
    const { host, handle, hover } = await gutterOf('<p>one</p><p dir="rtl">שתיים</p>');
    const block = editorOf(host).children[1];
    await hover(block);
    const at = block.getBoundingClientRect();
    const h = handle().getBoundingClientRect();
    expect(h.right <= at.left, `${ON}: handle ${h.left}..${h.right}, block ${at.left}..${at.right}`).to.equal(true);
  });

  /** Its text has no line break between the blocks, as the page wrote it: the two that stay have none after it, and the one that moved stands on a line of its own. */
  it('in a right-to-left editor a block dragged by its handle below another moves there in one step', async () => {
    const { host, field, handle, middle, hover } = await gutterOf('<p>one</p><p>two</p><p>three</p>', 'rtl');
    const [first, , third] = editorOf(host).children;
    await hover(first);
    const [hx, hy] = middle(handle());
    await sendMouse({ type: 'move', position: [hx, hy] });
    await sendMouse({ type: 'down' });
    /** Let go however the row ends: a held button would carry into the rows after it. */
    try {
      const below = third.getBoundingClientRect().bottom + 2;
      for (let y = hy; y <= below; y += 6) await sendMouse({ type: 'move', position: [hx - 40, Math.round(y)] });
      await sendMouse({ type: 'move', position: [hx - 40, Math.round(below)] });
      await until(() => !host.querySelector('[data-vera-part="drop-line"]').hidden, 'the line where it would go', 2000);
    } finally {
      await sendMouse({ type: 'up' });
    }
    await until(() => field.value === '<p>two</p><p>three</p>\n<p>one</p>', 'moved below three', 2000);
  });

  it('a document changed mid-drag ends the drag, and letting go moves nothing', async () => {
    const { host, field } = place('<p>one</p>\n<p>two</p>\n<p>three</p>');
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    const [first, , third] = editorOf(host).children;
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [Math.round(left + width / 2), Math.round(top + height / 2)];
    };
    caretAfter(host, 'three');
    await sendMouse({ type: 'move', position: middle(first) });
    await until(() => handle() !== null && !handle().hidden && first.getAttribute('data-vera-block') === 'hovered', 'the handle on the first block', 2000);
    const [hx, hy] = middle(handle());
    await sendMouse({ type: 'move', position: [hx, hy] });
    await sendMouse({ type: 'down' });
    const below = Math.round(third.getBoundingClientRect().bottom + 2);
    for (let y = hy; y <= below; y += 6) await sendMouse({ type: 'move', position: [hx + 40, Math.round(y)] });
    let changed = '';
    try {
      await until(() => editorOf(host).querySelector('[data-vera-block="lifted"]') !== null, 'CONTROL: the block is lifted', 2000);
      /**
       * The page changes the document under the drag, at the caret's block: the element's own command, which needs neither focus nor the
       * page's selection. Not a key sent while the button is held (Playwright's WebKit on Linux did not deliver it, CI 2026-12-10), and not
       * insertText, which acts where the focus is: in a full run WebKit took it and nothing came in. The block it lands on is the one the
       * selection is on, which the press on the handle may have moved to the lifted block (a gate on WebKit timed out waiting for "three"),
       * so the row asks that the document changed, not where.
       */
      const before = field.value;
      expect(host.format('heading', '3'), `${ON}: CONTROL, the command ran`).to.equal(true);
      await until(() => field.value !== before, 'the change in', 2000);
      changed = field.value;
      await until(() => editorOf(host).querySelector('[data-vera-block="lifted"]') === null, 'the drag ended', 2000);
    } finally {
      await sendMouse({ type: 'up' });
    }
    await frame();
    /** One heading among the three, in their order: the command's change, and letting go moved nothing. */
    expect(changed.match(/<h3>/g)?.length, `${ON}: CONTROL, one block a heading (${changed})`).to.equal(1);
    expect(field.value.replace(/h3/g, 'p'), ON).to.equal('<p>one</p>\n<p>two</p>\n<p>three</p>');
    expect(field.value, ON).to.equal(changed);
  });

  it('a document change that takes the editor down mid-drag ends it with nothing thrown or said', async () => {
    const { host, field } = place('<p>one</p>\n<p>two</p>\n<p>three</p>');
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    const [first, , third] = editorOf(host).children;
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [Math.round(left + width / 2), Math.round(top + height / 2)];
    };
    caretAfter(host, 'three');
    await sendMouse({ type: 'move', position: middle(first) });
    await until(() => handle() !== null && !handle().hidden && first.getAttribute('data-vera-block') === 'hovered', 'the handle on the first block', 2000);
    const [hx, hy] = middle(handle());
    await sendMouse({ type: 'move', position: [hx, hy] });
    await sendMouse({ type: 'down' });
    const below = Math.round(third.getBoundingClientRect().bottom + 2);
    for (let y = hy; y <= below; y += 6) await sendMouse({ type: 'move', position: [hx + 40, Math.round(y)] });
    try {
      await until(() => editorOf(host).querySelector('[data-vera-block="lifted"]') !== null, 'CONTROL: the block is lifted', 2000);
    } catch (error) {
      await sendMouse({ type: 'up' });
      throw error;
    }
    /** The page answers the change by taking the editor away, in the same task as the change: the drag's stop comes after. */
    const thrown = [];
    const said = [];
    const onError = (event) => thrown.push(String(event.message ?? event.reason));
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onError);
    const { error, warn } = console;
    console.error = (...args) => said.push(args.join(' '));
    console.warn = (...args) => said.push(args.join(' '));
    try {
      field.addEventListener('input', () => host.remove(), { once: true });
      /** The change is the element's own command, as in the row above. */
      host.format('heading', '3');
      await until(() => !host.isConnected, 'CONTROL: the editor was taken down', 2000);
      await frame();
      await frame();
    } finally {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onError);
      console.error = error;
      console.warn = warn;
      await sendMouse({ type: 'up' });
    }
    expect([thrown, said], ON).to.deep.equal([[], []]);
  });

  it('a block held at the bottom edge scrolls the page, and lands past what was seen', async function () {
    /** Its own waits come to more than the runner's five seconds, after some fifty moves of the mouse: a busy machine reached that limit first, and the row could not say what it waited for. */
    this.timeout(15000);
    const { host, field } = place(Array.from({ length: 60 }, (_, i) => `<p>p${i}</p>`).join(''));
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    window.scrollTo(0, 0);
    await frame();
    const first = editorOf(host).children[0];
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const { left, top, width, height } = first.getBoundingClientRect();
    await sendMouse({ type: 'move', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
    await until(() => handle() !== null && !handle().hidden, 'the handle on the first block', 2000);
    const box = handle().getBoundingClientRect();
    const [hx, hy] = [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
    await sendMouse({ type: 'move', position: [hx, hy] });
    await sendMouse({ type: 'down' });
    const bottom = innerHeight - 6;
    for (let y = hy; y <= bottom; y += 12) await sendMouse({ type: 'move', position: [hx + 40, Math.round(y)] });
    const seenBefore = [...editorOf(host).children].filter((node) => node.getBoundingClientRect().top < innerHeight).length;
    try {
      /** CONTROL: the page itself scrolled, from the top, before where the block lands is read. */
      await until(() => scrollY > 1.5 * innerHeight, 'the page scrolled while held at the edge', 3500);
    } finally {
      await sendMouse({ type: 'up' });
    }
    await until(() => !field.value.startsWith('<p>p0</p>'), 'the block moved', 2000);
    const at = placeOf(field, 'p0');
    expect(at > seenBefore, `${ON}: landed at ${at}, ${seenBefore} were seen`).to.equal(true);
    window.scrollTo(0, 0);
  });

  it('a block held at the bottom edge of a scrolled pane scrolls the pane, and lands past its fold', async function () {
    this.timeout(15000);
    /** A row before that went red mid-drag leaves the button down: let it go first. */
    await sendMouse({ type: 'up' });
    const { host, field } = place(Array.from({ length: 60 }, (_, i) => `<p>p${i}</p>`).join(''));
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    /** The pane, as a CMS lays an editor out: a fixed height, scrolled by itself, with the page short of a scroll. */
    const pane = host.closest('form');
    pane.style.cssText = 'display: block; height: 400px; overflow-y: auto';
    try {
      await settled(host);
      window.scrollTo(0, 0);
      pane.scrollTop = 0;
      await frame();
      const first = editorOf(host).children[0];
      const handle = () => host.querySelector('[data-vera-part="handle"]');
      const { left, top, width, height } = first.getBoundingClientRect();
      await sendMouse({ type: 'move', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
      await until(() => handle() !== null && !handle().hidden, 'the handle on the first block', 2000);
      const box = handle().getBoundingClientRect();
      const [hx, hy] = [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
      await sendMouse({ type: 'move', position: [hx, hy] });
      await sendMouse({ type: 'down' });
      const fold = pane.getBoundingClientRect().bottom;
      for (let y = hy; y <= fold - 6; y += 12) await sendMouse({ type: 'move', position: [hx + 40, Math.round(y)] });
      const seenBefore = [...editorOf(host).children].filter((node) => node.getBoundingClientRect().top < fold).length;
      /** CONTROL: the pane scrolled, from its top, before where the block lands is read. */
      await until(() => pane.scrollTop > 800, 'the pane scrolled while held at its edge', 3500);
      await sendMouse({ type: 'up' });
      await until(() => !field.value.startsWith('<p>p0</p>'), 'the block moved', 2000);
      const at = placeOf(field, 'p0');
      expect(at > seenBefore, `${ON}: landed at ${at}, ${seenBefore} were seen`).to.equal(true);
    } finally {
      pane.style.cssText = '';
      window.scrollTo(0, 0);
    }
  });

  it('an editor given a height of its own scrolls its own blocks when one is held at its bottom edge', async function () {
    this.timeout(15000);
    /** A row before that went red mid-drag leaves the button down: let it go first. */
    await sendMouse({ type: 'up' });
    const { host, field } = place(Array.from({ length: 60 }, (_, i) => `<p>p${i}</p>`).join(''));
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    /** A form's editor box: the editor capped, nothing around it scrolled. */
    const editor = editorOf(host);
    editor.style.maxHeight = '400px';
    editor.style.overflowY = 'auto';
    window.scrollTo(0, 0);
    editor.scrollTop = 0;
    await frame();
    const first = editor.children[0];
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const { left, top, width, height } = first.getBoundingClientRect();
    await sendMouse({ type: 'move', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
    await until(() => handle() !== null && !handle().hidden, 'the handle on the first block', 2000);
    const box = handle().getBoundingClientRect();
    const [hx, hy] = [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
    await sendMouse({ type: 'move', position: [hx, hy] });
    await sendMouse({ type: 'down' });
    const fold = editor.getBoundingClientRect().bottom;
    for (let y = hy; y <= fold - 6; y += 12) await sendMouse({ type: 'move', position: [hx + 40, Math.round(y)] });
    const seenBefore = [...editor.children].filter((node) => node.getBoundingClientRect().top < fold).length;
    /** CONTROL: the editor scrolled, from its top, before where the block lands is read. */
    await until(() => editor.scrollTop > 800, 'the editor scrolled while held at its edge', 3500);
    await sendMouse({ type: 'up' });
    await until(() => !field.value.startsWith('<p>p0</p>'), 'the block moved', 2000);
    const at = placeOf(field, 'p0');
    expect(at > seenBefore, `${ON}: landed at ${at}, ${seenBefore} were seen`).to.equal(true);
  });

  it('held at an edge with nothing left to scroll, the drag asks for no frames until the pointer moves', async () => {
    /** A row before that went red mid-drag leaves the button down: let it go first. */
    await sendMouse({ type: 'up' });
    const { host } = place('<p>one</p><p>two</p><p>three</p>');
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    /** The page at its end: nothing below to bring in. */
    window.scrollTo(0, document.documentElement.scrollHeight);
    await frame();
    const first = editorOf(host).children[0];
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const { left, top, width, height } = first.getBoundingClientRect();
    await sendMouse({ type: 'move', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
    await until(() => handle() !== null && !handle().hidden, 'the handle on the first block', 2000);
    const box = handle().getBoundingClientRect();
    const [hx, hy] = [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
    await sendMouse({ type: 'move', position: [hx, hy] });
    await sendMouse({ type: 'down' });
    for (let y = hy; y <= innerHeight - 6; y += 24) await sendMouse({ type: 'move', position: [hx + 40, Math.round(y)] });
    await sendMouse({ type: 'move', position: [hx + 40, innerHeight - 6] });
    await until(() => editorOf(host).querySelector('[data-vera-block="lifted"]') !== null, 'CONTROL: the block is lifted', 2000);
    /** Counted after the pointer stops, over about 30 frames. */
    const asked = { count: 0 };
    const own = window.requestAnimationFrame;
    window.requestAnimationFrame = (callback) => {
      asked.count++;
      return own.call(window, callback);
    };
    try {
      /** CONTROL: the counter hears a frame asked for the same way. */
      window.requestAnimationFrame(() => {});
      await new Promise((resolve) => setTimeout(resolve, 500));
    } finally {
      window.requestAnimationFrame = own;
    }
    expect(asked.count >= 1, 'CONTROL: the counter counts').to.equal(true);
    await sendMouse({ type: 'up' });
    window.scrollTo(0, 0);
    expect(asked.count - 1 <= 2, `${ON}: ${asked.count - 1} frames asked for while held still at the end`).to.equal(true);
  });

  it('a Turn into control: its item for the block\'s kind is checked and named in the label as the caret moves; a press turns the block; the label\'s words come back at the end', async () => {
    const { host, field } = place('<h1>one</h1><p>two</p><ul><li><p>three</p></li></ul>');
    const group = document.createElement('span');
    group.innerHTML =
      '<span data-vera-part="turn-label">Turn into</span><span role="radiogroup" aria-label="Turn into">' +
      [['paragraph', 'Text'], ['heading-1', 'Title'], ['quote', 'Quote'], ['bullets', 'Bulleted list']].map(([value, words]) => `<button type="button" role="radio" aria-checked="false" data-format="turn" value="${value}">${words}</button>`).join('') +
      '</span>';
    host.prepend(group);
    await settled(host);
    const label = group.querySelector('[data-vera-part="turn-label"]');
    const checked = () => [...group.querySelectorAll('[aria-checked="true"]')].map((item) => item.getAttribute('value'));
    for (const [text, kind, words] of [['one', 'heading-1', 'Title'], ['two', 'paragraph', 'Text'], ['three', 'bullets', 'Bulleted list']]) {
      caretAfter(host, text);
      await until(() => checked().join() === kind, `${kind} checked`, 2000);
      expect(label.textContent, `${ON}: ${kind}`).to.equal(words);
    }
    caretAfter(host, 'two');
    await until(() => checked().join() === 'paragraph', 'CONTROL: on the paragraph', 2000);
    await press(group.querySelector('[value="quote"]'));
    await until(() => field.value.includes('<blockquote><p>two</p></blockquote>'), 'the paragraph turned into a quote', 2000);
    await until(() => label.textContent === 'Quote', 'the label says so', 2000);
    host.remove();
    await frame();
    expect(label.textContent, `${ON}: the page's words back`).to.equal('Turn into');
  });

  it('Enter three times at the end of a code block leaves it: the code keeps its text, and a paragraph after it has the caret', async () => {
    const { host, field } = place('<pre><code>let a = 1;</code></pre>');
    await settled(host);
    caretAfter(host, 'let a = 1;');
    await sendKeys({ press: 'Enter' });
    await sendKeys({ press: 'Enter' });
    await until(() => field.value === '<pre><code>let a = 1;\n\n</code></pre>', 'CONTROL: two Enters are new lines in the code', 2000);
    await sendKeys({ press: 'Enter' });
    await until(() => field.value === '<pre><code>let a = 1;</code></pre>\n<p></p>', 'out of the code, its empty lines gone', 2000);
    await sendKeys({ type: 'b' });
    await until(() => field.value === '<pre><code>let a = 1;</code></pre>\n<p>b</p>', 'typing goes on in the paragraph', 2000);
  });

  it('a slash in a code block is a slash: the / list does not open', async () => {
    const { host, field } = place('<pre><code>a</code></pre>');
    await settled(host);
    caretAfter(host, 'a');
    await sendKeys({ type: '/' });
    await until(() => field.value === '<pre><code>a/</code></pre>', 'the slash is in the code', 2000);
    await frame();
    const menu = host.querySelector('[data-vera-part="inserter-menu"]');
    expect(menu === null || menu.hidden, `${ON}: no list`).to.equal(true);
  });

  it('the prompt is on the empty block the caret is in, never in the value', async () => {
    const { host, field } = place('<p>one</p><p></p>');
    await settled(host);
    const empty = editorOf(host).children[1];
    expect(empty.hasAttribute('data-placeholder'), `${ON}: none before focus`).to.equal(false);
    editorOf(host).focus();
    getSelection().collapse(empty, 0);
    await until(() => empty.getAttribute('data-placeholder') === 'Type / for blocks', 'the prompt', 2000);
    expect(empty.getAttribute('data-vera-part'), ON).to.equal('placeholder');
    expect(field.value, ON).to.equal('<p>one</p><p></p>');
  });
});

/**
 * **toolbar="floating"**, with the rule the look writes (position-area against the engine's anchor) standing in for the look: the engine's part is
 * the popover, the stand-in on the selection's box and the custom property naming it.
 */
describe('rich-text-editor: the outline', () => {
  it('a press on a heading far below puts it in view with the caret at its start and focus in the editor (CONTROL: out of view before)', async () => {
    const nav = box.appendChild(document.createElement('nav'));
    nav.setAttribute('aria-label', 'Outline');
    nav.style.position = 'fixed';
    nav.style.top = '0';
    nav.style.right = '0';
    /** The plugins are read as the element is set up: given before it is in the page. */
    const host = document.createElement('vera-rich-text-editor');
    host.setAttribute('load', 'eager');
    host.plugins = [outline(nav)];
    const field = host.appendChild(document.createElement('textarea'));
    field.setAttribute('aria-label', 'Text');
    const filler = Array.from({ length: 80 }, (_, index) => `<p>line ${index}</p>`).join('');
    field.value = `<h2>near</h2>${filler}<h2>far away</h2><p>end</p>`;
    box.append(host);
    await settled(host);
    await until(() => nav.querySelectorAll('[data-vera-part="outline-item"]').length === 2, 'the two headings listed', 2000);
    window.scrollTo(0, 0);
    const far = [...editorOf(host).querySelectorAll('h2')].find((heading) => heading.textContent === 'far away');
    expect(far.getBoundingClientRect().top > innerHeight, `${ON}: CONTROL: out of view before, at ${far.getBoundingClientRect().top}`).to.equal(true);
    await press(nav.querySelectorAll('[data-vera-part="outline-item"]')[1]);
    await until(() => document.activeElement === editorOf(host), 'focus in the editor', 2000);
    await frame();
    const { top, bottom } = far.getBoundingClientRect();
    expect(top >= 0 && bottom <= innerHeight, `${ON}: in view, at ${top}..${bottom} of ${innerHeight}`).to.equal(true);
    const selection = getSelection();
    expect(far.contains(selection.anchorNode) && selection.anchorOffset === 0, `${ON}: the caret at the start of the heading`).to.equal(true);
    expect(nav.querySelectorAll('[data-vera-part="outline-item"]')[1].getAttribute('aria-current'), `${ON}: it is the current one`).to.equal('location');
  });
});

describe('rich-text-editor: the floating toolbar', () => {
  let sheet;
  before(() => {
    sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent =
      '[data-vera-part="toolbar"]:popover-open { position-anchor: var(--_vera-rich-text-editor-anchor); position-area: top; position-try-fallbacks: flip-block; inset: auto; margin: 0 0 6px; }';
  });
  after(() => sheet.remove());

  const floating = (html, { attributes = 'toolbar="floating"', toolbar = '' } = {}) => {
    box.innerHTML = `<form><vera-rich-text-editor load="eager" ${attributes}><div role="toolbar" aria-label="Formatting" ${toolbar}>${BUTTONS}</div><textarea aria-label="Text" rows="6"></textarea></vera-rich-text-editor></form>`;
    const host = box.querySelector('vera-rich-text-editor');
    host.querySelector('textarea').value = html;
    return { host, bar: host.querySelector('[role="toolbar"]') };
  };
  const isOpen = (node) => node.matches(':popover-open');
  /** The selected word's box, as the engine draws it. */
  const wordBox = () => getSelection().getRangeAt(0).getBoundingClientRect();

  it('is shown above a selected word, centered on it, and hidden when the selection is empty', async () => {
    const { host, bar } = floating('<p>one two three</p>');
    host.style.display = 'block';
    host.style.margin = '120px 200px';
    await settled(host);
    await frame();
    expect([bar.getAttribute('data-vera-part'), bar.getAttribute('popover'), isOpen(bar)], `${ON}: at rest`).to.deep.equal(['toolbar', 'manual', false]);
    selectText(host, 'two');
    await until(() => isOpen(bar), 'the toolbar shown on the selection', 2000);
    await frame();
    const word = wordBox();
    const at = bar.getBoundingClientRect();
    const stand = host.querySelector('[data-vera-part="selection-anchor"]');
    const anchor = stand?.getBoundingClientRect();
    const seen = `the bar ${JSON.stringify(at)}, the anchor ${JSON.stringify(anchor)} written at ${stand?.style.top}, position-area ${CSS.supports('position-area', 'top')}`;
    expect(Math.abs(at.bottom + 6 - word.top) < 2, `${ON}: its bottom ${at.bottom} + 6 at the word's top ${word.top}; ${seen}`).to.equal(true);
    expect(Math.abs(at.left + at.width / 2 - (word.left + word.width / 2)) < 2, `${ON}: centered on the word; ${seen}`).to.equal(true);
    caretAfter(host, 'three');
    await until(() => !isOpen(bar), 'hidden with nothing selected', 2000);
  });

  /**
   * A behavior check, not the instrument for the write that hides the closed toolbar: once the page has shown a popover, Playwright's WebKit
   * 27 on Windows lays closed ones out of the flow by itself, so this row stays green with that write taken out of the close (measured).
   * The first row, the first open on its page, is the one that is red without it.
   */
  it('a second selection after the first is let go is placed as well as the first (the closed toolbar is out of the flow again)', async () => {
    const { host, bar } = floating('<p>one two three</p><p>four five six</p>');
    host.style.display = 'block';
    host.style.margin = '120px 200px';
    await settled(host);
    selectText(host, 'two');
    await until(() => isOpen(bar), 'CONTROL: shown on the first selection', 2000);
    caretAfter(host, 'three');
    await until(() => !isOpen(bar), 'CONTROL: hidden with nothing selected', 2000);
    await frame();
    expect(bar.getBoundingClientRect().height, `${ON}: closed, it takes no room`).to.equal(0);
    selectText(host, 'five');
    await until(() => isOpen(bar), 'shown on the second selection', 2000);
    await frame();
    const word = wordBox();
    const at = bar.getBoundingClientRect();
    expect(Math.abs(at.bottom + 6 - word.top) < 2, `${ON}: its bottom ${at.bottom} + 6 at the second word's top ${word.top}`).to.equal(true);
  });

  it('is not shown for a block selected whole by its handle, and is for a word (CONTROL)', async () => {
    const { host, bar } = floating('<p>one two three</p><p>four</p>');
    host.style.display = 'block';
    host.style.margin = '120px 200px';
    host.style.paddingInlineStart = '4rem';
    await settled(host);
    const first = editorOf(host).children[0];
    const handle = () => host.querySelector('[data-vera-part="handle"]');
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [Math.round(left + width / 2), Math.round(top + height / 2)];
    };
    /** From outside, so the move into the block is a move: the pointer may already be where an earlier row left it. */
    await sendMouse({ type: 'move', position: [2, 2] });
    await sendMouse({ type: 'move', position: middle(first) });
    await until(() => handle() !== null && !handle().hidden && first.getAttribute('data-vera-block') === 'hovered', 'the handle on the first block', 2000);
    /** Out of the text and across the gutter, in steps, as a hand goes (the handle row's way). */
    const [, y] = middle(first);
    const [toX] = middle(handle());
    for (let x = Math.round(first.getBoundingClientRect().left) - 1; x >= toX; x -= 4) await sendMouse({ type: 'move', position: [x, y] });
    await sendMouse({ type: 'move', position: middle(handle()) });
    await press(handle());
    await until(() => first.getAttribute('data-vera-block') === 'selected', 'CONTROL: the block selected whole', 2000);
    await frame();
    await frame();
    expect(isOpen(bar), `${ON}: not shown for a block`).to.equal(false);
    selectText(host, 'two');
    await until(() => isOpen(bar), 'CONTROL: shown for a word', 2000);
  });

  it('a selection across lines puts it over the text column, not at the far left', async () => {
    const { host, bar } = floating('<p>one</p><p>two</p>');
    host.style.display = 'block';
    host.style.width = '480px';
    host.style.margin = '120px 200px';
    await settled(host);
    const [a, b] = editorOf(host).children;
    editorOf(host).focus();
    /** From the end of the first line to the start of the next: the two ends alone are at the far left. */
    getSelection().setBaseAndExtent(a.firstChild, 3, b.firstChild, 0);
    await until(() => isOpen(bar), 'the toolbar shown', 2000);
    await frame();
    const column = editorOf(host).getBoundingClientRect();
    const at = bar.getBoundingClientRect();
    const middle = at.left + at.width / 2;
    expect(middle > column.left + column.width / 3 && middle < column.right - column.width / 3, `${ON}: its center ${middle} in the middle third of ${column.left}..${column.right}`).to.equal(true);
  });

  it('Alt+F10 goes to a fixed toolbar\'s first control, and Escape in it comes back to the editor', async () => {
    const { host, bar } = floating('<p>one two</p>', { attributes: '' });
    await settled(host);
    caretAfter(host, 'one');
    await sendKeys({ press: 'Alt+F10' });
    await until(() => document.activeElement === bar.querySelector('button'), 'the first control focused', 2000);
    await sendKeys({ press: 'Escape' });
    await until(() => document.activeElement === editorOf(host), 'back in the editor', 2000);
  });

  it('Alt+F10 enters a roving toolbar at its tabindex="0" control, as Tab does (CONTROL: with no tabindex, at the first)', async () => {
    for (const roving of [true, false]) {
      const { host, bar } = floating('<p>one two</p>', { attributes: '' });
      bar.insertAdjacentHTML('beforeend', '<button type="button" data-format="italic" aria-pressed="false">I</button>');
      const buttons = [...bar.querySelectorAll('button')];
      expect(buttons.length >= 3, `${ON}: CONTROL: three buttons to choose from`).to.equal(true);
      if (roving) for (const [index, button] of buttons.entries()) button.tabIndex = index === 2 ? 0 : -1;
      await settled(host);
      caretAfter(host, 'one');
      await sendKeys({ press: 'Alt+F10' });
      const to = buttons[roving ? 2 : 0];
      await until(() => document.activeElement === to, roving ? 'the remembered (third) control focused' : 'CONTROL: the first control focused', 2000);
      host.remove();
    }
  });

  it('Escape that a control in the toolbar used keeps focus there (CONTROL: an unused Escape comes back)', async () => {
    const { host, bar } = floating('<p>one two</p>', { attributes: '' });
    await settled(host);
    const button = bar.querySelector('button');
    const used = (event) => { if (event.key === 'Escape') event.preventDefault(); };
    button.addEventListener('keydown', used);
    caretAfter(host, 'one');
    await sendKeys({ press: 'Alt+F10' });
    await until(() => document.activeElement === button, 'the first control focused', 2000);
    await sendKeys({ press: 'Escape' });
    await frame();
    expect(document.activeElement === button, `${ON}: a used Escape stays`).to.equal(true);
    button.removeEventListener('keydown', used);
    await sendKeys({ press: 'Escape' });
    await until(() => document.activeElement === editorOf(host), 'CONTROL: back in the editor', 2000);
  });

  it('Alt+F10 reaches a floating toolbar while it is shown, and does nothing while it is hidden (CONTROL)', async () => {
    const { host, bar } = floating('<p>one two three</p>');
    host.style.display = 'block';
    host.style.margin = '120px 200px';
    await settled(host);
    caretAfter(host, 'one');
    await frame();
    await sendKeys({ press: 'Alt+F10' });
    await frame();
    expect(document.activeElement === editorOf(host), `${ON}: CONTROL: hidden, nothing to reach`).to.equal(true);
    selectText(host, 'two');
    await until(() => isOpen(bar), 'CONTROL: shown on the selection', 2000);
    await sendKeys({ press: 'Alt+F10' });
    await until(() => document.activeElement === bar.querySelector('button'), 'the first control focused', 2000);
    await frame();
    expect(isOpen(bar), `${ON}: still shown with focus in it`).to.equal(true);
  });

  it('stays while Tab takes focus into it from a selection', async () => {
    const { host, bar } = floating('<p>one two three</p>');
    host.style.display = 'block';
    host.style.margin = '120px 200px';
    await settled(host);
    selectText(host, 'two');
    await until(() => isOpen(bar), 'CONTROL: the toolbar shown', 2000);
    await sendKeys({ press: 'Shift+Tab' });
    await until(() => bar.contains(document.activeElement), 'CONTROL: focus in the toolbar', 2000);
    await frame();
    expect(isOpen(bar), `${ON}: still shown with focus in it`).to.equal(true);
  });

  it('in a scrolled pane, is hidden while the selection is scrolled out and shown at it again when it is back', async () => {
    const { host, bar } = floating(Array.from({ length: 40 }, (_, i) => `<p>p${i} word${i}</p>`).join(''));
    host.style.display = 'block';
    host.style.paddingInlineStart = '4rem';
    const pane = host.closest('form');
    pane.style.cssText = 'display: block; height: 240px; overflow-y: auto; margin-top: 120px';
    try {
      await settled(host);
      pane.scrollTop = 0;
      selectText(host, 'word2');
      await until(() => isOpen(bar), 'CONTROL: the toolbar shown on the selection', 2000);
      pane.scrollTop = 600;
      await until(() => !isOpen(bar), 'hidden with the selection out of the pane', 2000);
      pane.scrollTop = 0;
      await until(() => isOpen(bar), 'shown again with the selection back', 2000);
      await frame();
      const word = wordBox();
      const at = bar.getBoundingClientRect();
      expect(Math.abs(at.bottom + 6 - word.top) < 2, `${ON}: back at the word: ${at.bottom} + 6, ${word.top}`).to.equal(true);
    } finally {
      pane.style.cssText = '';
    }
  });

  it('back at rest when floating is taken off: no popover, nothing of ours in its style', async () => {
    const { host, bar } = floating('<p>one two three</p>');
    host.style.display = 'block';
    host.style.margin = '120px 200px';
    await settled(host);
    selectText(host, 'two');
    await until(() => isOpen(bar), 'CONTROL: the toolbar shown', 2000);
    host.removeAttribute('toolbar');
    await until(() => !bar.hasAttribute('popover'), 'the popover given back', 2000);
    expect([isOpen(bar), bar.getAttribute('style') ?? '', bar.getBoundingClientRect().height > 0], ON).to.deep.equal([false, '', true]);
  });

  it('a toolbar the page made a popover stays as the page has it, and development says so (CONTROL: without floating it says nothing)', async () => {
    const said = [];
    const { warn } = console;
    console.warn = (...args) => said.push(args.join(' '));
    try {
      const quiet = floating('<p>one two</p>', { attributes: '', toolbar: 'popover' });
      await settled(quiet.host);
      selectText(quiet.host, 'two');
      await frame();
      await frame();
      expect(said, 'CONTROL').to.deep.equal([]);
      const { host, bar } = floating('<p>one two</p>', { toolbar: 'popover' });
      await settled(host);
      selectText(host, 'two');
      await until(() => said.length > 0, 'the note', 2000);
      expect([bar.getAttribute('popover'), isOpen(bar), said.length, /rich-text-editor-own-popover/.test(said[0])], ON).to.deep.equal(['', false, 1, true]);
    } finally {
      console.warn = warn;
    }
  });
});

describe('rich-text-editor wiring after the first paint', () => {
  /** The editor without load="eager", in view: the page's textarea until it is wired. */
  const plain = () => {
    box.innerHTML = `<vera-rich-text-editor>${BUTTONS}<textarea aria-label="Text" rows="4"></textarea></vera-rich-text-editor>`;
    return box.querySelector('vera-rich-text-editor');
  };
  const frame = () => new Promise((done) => requestAnimationFrame(() => done()));

  it('its first paint has what a page styles (loading, the toolbar part), and an editor in view then loads', async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = '[data-vera-state="loading"] { outline: 3px solid rgb(1, 2, 3) } [data-vera-part="toolbar"] { outline: 2px solid rgb(4, 5, 6) }';
    try {
      box.innerHTML = `<vera-rich-text-editor><div role="toolbar" aria-label="Formatting">${BUTTONS}</div><textarea aria-label="Text" rows="4"></textarea></vera-rich-text-editor>`;
      const host = box.querySelector('vera-rich-text-editor');
      const toolbar = host.querySelector('[role="toolbar"]');
      expect(host.getAttribute('data-vera-state'), `${ON}: loading from the insertion task`).to.equal('loading');
      await frame();
      /** CONTROL: the sheet applies, and only where the attributes are: the box around the editor has none. */
      expect(getComputedStyle(box).outlineColor !== 'rgb(1, 2, 3)', `${ON}: CONTROL, the rule is the attribute's`).to.equal(true);
      expect([getComputedStyle(host).outlineColor, getComputedStyle(toolbar).outlineColor], `${ON}: the page's rules in the first frame`).to.deep.equal(['rgb(1, 2, 3)', 'rgb(4, 5, 6)']);
      await settled(host);
      expect(host.getAttribute('data-vera-state'), `${ON}: in view, it loads`).to.equal('live');
    } finally {
      sheet.remove();
    }
  });

  it('ready() right after insertion wires it at once and loads', async () => {
    const host = plain();
    const loading = host.ready();
    expect(host.getAttribute('data-vera-state'), `${ON}: wired by the call`).to.equal('loading');
    expect(await loading, ON).to.equal(true);
    expect(host.getAttribute('data-vera-state'), ON).to.equal('live');
  });

  it('removed before its first paint, it is never wired', async () => {
    const host = plain();
    /** The CONTROL: one inserted with it and kept is wired, so the wait was long enough. */
    const kept = box.appendChild(document.createElement('vera-rich-text-editor'));
    kept.innerHTML = '<textarea aria-label="Kept" rows="2"></textarea>';
    host.remove();
    await until(() => kept.getAttribute('data-vera-state') !== null, 'the kept one wired', 2000);
    expect([host.hasAttribute('data-vera-state'), host.hasAttribute('data-vera-rich-text-editor')], `${ON}: nothing of ours on a host that left`).to.deep.equal([false, false]);
  });
});

/** A same-origin frame's document is another window's, as a pop-out's is. */
const elsewhere = async (host) => {
  const frame = box.appendChild(document.createElement('iframe'));
  frame.contentDocument.body.append(host);
  expect(host.ownerDocument === frame.contentDocument, 'CONTROL: it moved').to.equal(true);
};

it('a form around the editor hears one input a letter, from the textarea', async () => {
  const { host, field } = place('<p>one</p>');
  await settled(host);
  const heard = [];
  const native = [];
  field.form.addEventListener('input', ({ target }) => heard.push(target === field));
  editorOf(host).addEventListener('input', ({ target }) => native.push(target === editorOf(host)));
  caretAfter(host, 'one');
  await frame();
  await sendKeys({ type: 'ab' });
  await until(() => field.value === '<p>oneab</p>', 'the letters', 3000);
  expect(heard, ON).to.deep.equal([true, true]);
  expect(native.every(Boolean) && native.length > 0, `${ON}: CONTROL: the engine sent its own`).to.equal(true);
});

it('an input that a page put among the editor\'s words is heard by the form around it (CONTROL: it says it is editable, as the editor does)', async () => {
  const { host, field } = place('<p>one</p>');
  await settled(host);
  const heard = [];
  field.form.addEventListener('input', ({ target }) => heard.push(target.localName));
  const input = document.createElement('input');
  editorOf(host).querySelector('p').append(input);
  const isEditable = input.isContentEditable;
  /** Before the editor sees it there and draws its paragraph again. */
  input.dispatchEvent(new Event('input', { bubbles: true }));
  editorOf(host).dispatchEvent(new Event('input', { bubbles: true }));
  expect([isEditable, editorOf(host).isContentEditable, heard], ON).to.deep.equal([true, true, ['input']]);
  input.remove();
});

it('moved to another window, undo goes on there', async () => {
  const { host, field } = place('<p>one</p>');
  await settled(host);
  const before = editorOf(host);
  selectText(host, 'one');
  await frame();
  expect(host.format('bold'), `${ON}: CONTROL`).to.equal(true);
  expect(field.value, `${ON}: CONTROL`).to.equal('<p><strong>one</strong></p>');
  await elsewhere(host);
  await until(() => host.getAttribute('data-vera-state') === 'live' && editorOf(host) !== null && editorOf(host) !== before, 'the editor there', 5000);
  expect([host.format('undo'), field.value], ON).to.deep.equal([true, '<p>one</p>']);
  expect(host.querySelectorAll('[data-vera-part="editor"]').length, `${ON}: no empty box is left of the one before`).to.equal(1);
});

it('a script writes while the editor has focus: the next key keeps both, and undo takes one back at a time', async () => {
  const { host, field } = place('<p>one two</p>');
  await settled(host);
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  caretAfter(host, 'one');
  await frame();
  field.value = '<p>one two three</p>';
  await sendKeys({ press: 'X' });
  await until(() => editorOf(host).textContent === 'oneX two three', 'both', 3000);
  expect([field.value, inputs], ON).to.deep.equal(['<p>oneX two three</p>', 1]);
  await sendKeys({ press: `${MOD}+z` });
  expect(field.value, `${ON}: the script's goes`).to.equal('<p>oneX two</p>');
  await sendKeys({ press: `${MOD}+z` });
  expect(field.value, `${ON}: then the letter`).to.equal('<p>one two</p>');
});

it('a text from a script with what may not be in the editor: the textarea takes its place back with it, and the focus', async () => {
  const { host, field } = place('<p>one</p>');
  await settled(host);
  caretAfter(host, 'one');
  await frame();
  const page = '<p>one</p><iframe src="about:blank"></iframe>';
  field.value = page;
  await sendKeys({ press: 'X' });
  await until(() => host.getAttribute('data-vera-state') === 'kept', 'kept', 3000);
  expect([field.value, editorOf(host), document.activeElement === field], ON).to.deep.equal([page, null, true]);
});

it('writing the value makes no custom element: it is written in a document no window shows', async () => {
  let made = 0;
  customElements.define(
    'x-made-by-writing',
    class extends HTMLElement {
      constructor() {
        super();
        made++;
      }
    }
  );
  const { host, field } = place('');
  host.remove();
  host.plugins = [{ name: 'made', elements: ['x-made-by-writing'], nodes: { made: { group: 'block', content: 'inline*', parseDOM: [{ tag: 'x-made-by-writing' }], toDOM: () => ['x-made-by-writing', 0] } } }];
  const text = '<p>one</p>\n<x-made-by-writing>two</x-made-by-writing>';
  field.value = text;
  box.append(host);
  await settled(host);
  expect(host.getAttribute('data-vera-state'), ON).to.equal('live');
  /** The CONTROL: the editor itself draws one of each. */
  const drawn = made;
  expect(drawn, `${ON}: CONTROL: drawn in the editor`).to.be.greaterThan(0);
  caretAfter(host, 'two');
  await frame();
  await sendKeys({ type: 'x' });
  await until(() => field.value === text.replace('two', 'twox'), 'the letter in the value', 2000);
  expect(made, `${ON}: none made to write it`).to.equal(drawn);
});

it('an attribute of any name comes back with a real key, and a style shows only what may be shown, by this engine\'s own parser', async () => {
  const names = '@click="go()" :class="{ a: 1 }" x-on:click.prevent="" data-vd-motion="fade" id="own" hidden=""';
  const { host, field } = place(`<p class="a" style="position:fixed;COLOR:Red;background:url(/x.png)" ${names}>one</p>`);
  await settled(host);
  expect(host.getAttribute('data-vera-state'), ON).to.equal('live');
  const shown = editorOf(host).querySelector('p');
  expect([...shown.attributes].map(({ name }) => name).sort(), ON).to.deep.equal(['class', 'style']);
  expect([shown.style.color, shown.style.position, shown.style.backgroundImage], ON).to.deep.equal(['red', '', '']);
  caretAfter(host, 'one');
  await frame();
  await sendKeys({ type: 'x' });
  await until(() => field.value.includes('onex'), 'the letter in the value', 2000);
  expect(field.value, ON).to.equal(`<p class="a" style="position:fixed;COLOR:Red;background:url(/x.png)" ${names}>onex</p>`);
});

it('a directive kernel on the page starts nothing in the editor, the small one and the engine', async () => {
  const started = [];
  /** The two spell a directive's start their own way: the small kernel's is `init`. */
  const probe = (name, start) => ({ name, value: 'literal', [start]: (element) => void started.push(`${name} ${element.id}`) });
  const [small, engine] = await Promise.all([
    import('../../packages/directives/dist/development/vera-directives-core.js'),
    import('../../packages/directives/dist/development/vera-directives.js'),
  ]);
  small.wireDirectives(probe('rte-small', 'init'));
  engine.wireDirectives(probe('rte-engine', 'setup'));
  const both = (id) => `<p id="${id}" data-vd-rte-small="1" data-vd-rte-engine="1">${id}</p>`;
  const { host, field } = place(both('inside'));
  await settled(host);
  expect(host.getAttribute('data-vera-state'), ON).to.equal('live');
  caretAfter(host, 'inside');
  await frame();
  await sendKeys({ type: 'x' });
  await until(() => field.value === both('inside').replace('>inside', '>insidex'), 'the letter in the value', 2000);
  /** The CONTROL, put in after the editor was drawn and written in: once it has started, whatever was before it had its turn. */
  box.insertAdjacentHTML('beforeend', both('beside'));
  await until(() => started.includes('rte-small beside') && started.includes('rte-engine beside'), 'the two beside it', 3000);
  expect(started.sort(), ON).to.deep.equal(['rte-engine beside', 'rte-small beside']);
});

it('a div and a span of the page\'s are written in by real keys, and Enter twice leaves the div', async () => {
  const { host, field } = place('<div class="card" id="d"><p>one <span class="s">two</span></p></div>\n<p>end</p>');
  await settled(host);
  expect(host.getAttribute('data-vera-state'), ON).to.equal('live');
  caretAfter(host, 'tw');
  await frame();
  await sendKeys({ type: 'x' });
  await until(() => field.value === '<div class="card" id="d"><p>one <span class="s">twxo</span></p></div>\n<p>end</p>', 'the letter in the span', 2000);
  caretAfter(host, 'twxo');
  await frame();
  await sendKeys({ press: 'Enter' });
  await until(() => field.value.includes('</span></p><p></p></div>'), 'a paragraph in the div', 2000);
  await sendKeys({ press: 'Enter' });
  await until(() => field.value === '<div class="card" id="d"><p>one <span class="s">twxo</span></p></div>\n<p></p>\n<p>end</p>', 'the paragraph after it', 2000);
});

it('Enter by a real key in the middle of a block leaves its id and the comment before it on the first half', async () => {
  const { host, field } = place('<p>a</p>\n<!--more-->\n<p class="c" id="i">one two</p>');
  await settled(host);
  caretAfter(host, 'one');
  await frame();
  await sendKeys({ press: 'Enter' });
  await until(() => field.value === '<p>a</p>\n<!--more-->\n<p class="c" id="i">one</p>\n\n<p class="c"> two</p>', () => `the two halves, in ${field.value}`, 2000);
  await sendKeys({ type: 'x' });
  await until(() => field.value.endsWith('<p class="c">x two</p>'), () => `the caret in the second, in ${field.value}`, 2000);
});

/** Whether what a page puts on the clipboard by itself comes back at a paste: with WebKit on Windows it is empty, in a page with nothing of ours too. */
const pageClipboard = async () => {
  const area = box.appendChild(document.createElement('textarea'));
  const onCopy = (event) => {
    event.preventDefault();
    event.clipboardData.setData('text/plain', 'given');
  };
  area.value = 'words';
  area.focus();
  area.select();
  document.addEventListener('copy', onCopy, { once: true });
  await sendKeys({ press: `${MOD}+c` });
  let pasted;
  area.addEventListener('paste', (event) => (pasted = event.clipboardData.getData('text/plain')), { once: true });
  await sendKeys({ press: `${MOD}+v` });
  await until(() => pasted !== undefined, 'CONTROL: a paste is heard', 2000);
  area.remove();
  expect(['given', ''], `${ON}: CONTROL, never the words themselves`).to.include(pasted);
  return pasted === 'given';
};
it('a cut and a paste by real keys and the real clipboard bring back what the page had on the words, and a second paste no second id', async function () {
  if (!(await pageClipboard())) return this.skip();
  const { host, field } = place('<p>one <b class="b" id="j">two</b></p>\n<p>end</p>');
  await settled(host);
  selectText(host, 'two');
  await frame();
  await sendKeys({ press: `${MOD}+x` });
  await until(() => field.value === '<p>one </p>\n<p>end</p>', () => `the cut, in ${field.value}`, 2000);
  caretAfter(host, 'end');
  await frame();
  await sendKeys({ press: `${MOD}+v` });
  await until(() => field.value === '<p>one </p>\n<p>end<b class="b" id="j">two</b></p>', () => `the paste, in ${field.value}`, 2000);
  await sendKeys({ press: `${MOD}+v` });
  /** Right after the first, the same words with the same marks are one run. */
  await until(() => field.value === '<p>one </p>\n<p>end<b class="b" id="j">twotwo</b></p>', () => `the second paste, in ${field.value}`, 2000);
  caretAfter(host, 'one ');
  await frame();
  await sendKeys({ press: `${MOD}+v` });
  await until(() => field.value === '<p>one <b class="b">two</b></p>\n<p>end<b class="b" id="j">twotwo</b></p>', () => `the third, elsewhere, in ${field.value}`, 2000);
});

it('a table, a picture in a sentence and a comment are held by this engine too: none is live, a letter beside them leaves them as they were', async () => {
  const text = '<p>one <img src="/no-such.png" alt="a"> two <!-- c --> three</p>\n<table id="held-table" class="t"><tbody><tr><td>cell</td></tr></tbody></table>\n<p>end</p>';
  const { host, field } = place(text);
  await settled(host);
  expect(host.getAttribute('data-vera-state'), ON).to.equal('live');
  const held = () => [...editorOf(host).querySelectorAll('[data-vera-part="held"]')];
  expect(held().map((node) => [node.textContent, node.isContentEditable]), ON).to.deep.equal([['<img>', false], ['<!-- c -->', false], ['<table> cell', false]]);
  expect(editorOf(host).querySelector('img:not([class^="ProseMirror"]), table, #held-table'), ON).to.equal(null);
  caretAfter(host, 'three');
  await frame();
  await sendKeys({ type: 'x' });
  await until(() => field.value === text.replace('three', 'threex'), () => `the letter, in ${field.value}`, 2000);
  /** Beside the picture, the caret there by this engine's own selection. */
  caretAfter(host, 'one ');
  await frame();
  await sendKeys({ type: 'y' });
  await until(() => field.value === text.replace('three', 'threex').replace('one ', 'one y'), () => `the letter before the picture, in ${field.value}`, 2000);
});

it('an arrow key goes past what is held among words, and Backspace takes it out', async () => {
  const { host, field } = place('<p>one<!-- c -->two</p>');
  await settled(host);
  caretAfter(host, 'one');
  await frame();
  /** On it, or past it: an engine may stop once more at a node that is one place wide. */
  await sendKeys({ press: 'ArrowRight' });
  await frame();
  await sendKeys({ press: 'ArrowRight' });
  await frame();
  await sendKeys({ press: 'ArrowRight' });
  await frame();
  await sendKeys({ type: 'x' });
  await until(() => /^<p>one<!-- c -->t?w?xt?w?o<\/p>$/.test(field.value), () => `a letter past the comment, in ${field.value}`, 2000);
  caretAfter(host, 'one');
  await frame();
  await sendKeys({ press: 'Delete' });
  await sendKeys({ press: 'Delete' });
  await until(() => !field.value.includes('<!--'), () => `the comment taken out, in ${field.value}`, 2000);
});

it('a pre that begins with an empty line reads back with it by this engine\'s own parser', async () => {
  const text = '<pre>\n\nx</pre>\n<p>end</p>';
  const first = place(text);
  await settled(first.host);
  caretAfter(first.host, 'end');
  await frame();
  await sendKeys({ type: '!' });
  await until(() => first.field.value === text.replace('end', 'end!'), () => `the letter, in ${first.field.value}`, 2000);
  const second = place(first.field.value);
  await settled(second.host);
  caretAfter(second.host, 'x');
  await frame();
  await sendKeys({ type: 'y' });
  await until(() => second.field.value === text.replace('x<', 'xy<').replace('end', 'end!'), () => `the letter in the pre, in ${second.field.value}`, 2000);
});

it('a block nobody changed is written in the page\'s own characters by this engine too, after an undo as well', async () => {
  const text = "<P CLASS=lead>one &mdash; two</P><p title='a \"b\"'>three</p>\n\n<table>\n<tr><td>cell</td></tr>\n</table>\n<p>end</p>\n";
  const { host, field } = place(text);
  await settled(host);
  caretAfter(host, 'end');
  await frame();
  await sendKeys({ type: 'x' });
  await until(() => field.value === text.replace('end', 'endx'), () => `the letter, in ${field.value}`, 2000);
  caretAfter(host, 'three');
  await frame();
  await sendKeys({ type: 'y' });
  await until(() => field.value === text.replace('end', 'endx').replace("<p title='a \"b\"'>three", '\n<p title="a &quot;b&quot;">threey'), () => `the second, in ${field.value}`, 2000);
  await sendKeys({ press: `${MOD}+z` });
  await until(() => field.value === text.replace('end', 'endx'), () => `an undo, in ${field.value}`, 2000);
});

it('a directive in the text stays with it and never on an element of the editor; under a data-vd-untrusted it keeps the textarea', async () => {
  const text = '<p data-vd-tip="a" id="tipped">one</p>\n<p>end</p>';
  const open = place(text);
  await settled(open.host);
  expect(open.host.getAttribute('data-vera-state'), ON).to.equal('live');
  expect(editorOf(open.host).querySelector('[data-vd-tip], [id="tipped"]'), ON).to.equal(null);
  caretAfter(open.host, 'end');
  await frame();
  await sendKeys({ type: 'x' });
  await until(() => open.field.value === text.replace('end', 'endx'), () => `the letter, in ${open.field.value}`, 2000);
  const kept = place(text, 'data-vd-untrusted');
  await settled(kept.host);
  expect(kept.host.getAttribute('data-vera-state'), ON).to.equal('kept');
  expect(kept.field.value, ON).to.equal(text);
});

it('an element in one of its own kind, which some parsers drop, costs no word and writes none twice', async () => {
  for (const html of ['<form><form>A</form>B</form>C', '<select><option>A</option><select><option>B</option></select></select>C']) {
    const { host, field } = place(html);
    await settled(host);
    const wordsOf = (text) => new DOMParser().parseFromString(text, 'text/html').body.textContent.replace(/\s/g, '');
    const words = wordsOf(html);
    expect(words.endsWith('C'), `${ON}: CONTROL`).to.equal(true);
    caretAfter(host, 'C');
    await frame();
    await sendKeys({ type: 'z' });
    await until(() => field.value.includes('z'), 'the letter', 3000);
    expect(wordsOf(field.value), `${ON}: ${html}`).to.equal(`${words}z`);
    host.remove();
  }
});
