/**
 * **<vera-rich-text-editor> in the three engines: what jsdom cannot answer.** Real keys and what the textarea is told, focus after a press, the
 * host's states, a kept text, a paste that would run something, and the prompt. What each command makes of a document, and the checks on a
 * plugin, are `tests/rich-text-editor-live.test.mjs`'s.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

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

  it('a text the editor would lose part of stays in the textarea, says why, and hides the buttons; lossy opens it', async () => {
    const lossy = '<p>a</p><video src="https://example.invalid/v.mp4"></video>';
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

  it('a block dragged by its handle below another moves there in one step, and one undo puts it back', async () => {
    const { host, field } = place('<p>one</p><p>two</p><p>three</p>');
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

  it('a document changed mid-drag ends the drag, and letting go moves nothing', async () => {
    const { host, field } = place('<p>one</p><p>two</p><p>three</p>');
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
    await until(() => editorOf(host).querySelector('[data-vera-block="lifted"]') !== null, 'CONTROL: the block is lifted', 2000);
    /** Focus stays in the editor during a drag: a key changes the document under it. */
    await sendKeys({ type: 'X' });
    await until(() => field.value.includes('threeX'), 'the letter in', 2000);
    await until(() => editorOf(host).querySelector('[data-vera-block="lifted"]') === null, 'the drag ended', 2000);
    await sendMouse({ type: 'up' });
    await frame();
    expect(field.value, ON).to.equal('<p>one</p>\n<p>two</p>\n<p>threeX</p>');
  });

  it('a document change that takes the editor down mid-drag ends it with nothing thrown or said', async () => {
    const { host, field } = place('<p>one</p><p>two</p><p>three</p>');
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
    await until(() => editorOf(host).querySelector('[data-vera-block="lifted"]') !== null, 'CONTROL: the block is lifted', 2000);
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
      await sendKeys({ type: 'X' });
      await until(() => !host.isConnected, 'CONTROL: the editor was taken down', 2000);
      await frame();
      await frame();
    } finally {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onError);
      console.error = error;
      console.warn = warn;
    }
    await sendMouse({ type: 'up' });
    expect([thrown, said], ON).to.deep.equal([[], []]);
  });

  it('a block held at the bottom edge scrolls the page, and lands past what was seen', async () => {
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
    /** CONTROL: the page itself scrolled, from the top, before where the block lands is read. */
    await until(() => scrollY > 1.5 * innerHeight, 'the page scrolled while held at the edge', 3500);
    await sendMouse({ type: 'up' });
    await until(() => !field.value.startsWith('<p>p0</p>'), 'the block moved', 2000);
    const order = field.value.split('\n');
    expect(order.indexOf('<p>p0</p>') > seenBefore, `${ON}: landed at ${order.indexOf('<p>p0</p>')}, ${seenBefore} were seen`).to.equal(true);
    window.scrollTo(0, 0);
  });

  it('a block held at the bottom edge of a scrolled pane scrolls the pane, and lands past its fold', async () => {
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
      const order = field.value.split('\n');
      expect(order.indexOf('<p>p0</p>') > seenBefore, `${ON}: landed at ${order.indexOf('<p>p0</p>')}, ${seenBefore} were seen`).to.equal(true);
    } finally {
      pane.style.cssText = '';
      window.scrollTo(0, 0);
    }
  });

  it('an editor given a height of its own scrolls its own blocks when one is held at its bottom edge', async () => {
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
    const order = field.value.split('\n');
    expect(order.indexOf('<p>p0</p>') > seenBefore, `${ON}: landed at ${order.indexOf('<p>p0</p>')}, ${seenBefore} were seen`).to.equal(true);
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
