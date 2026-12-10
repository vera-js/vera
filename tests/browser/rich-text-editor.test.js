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
   * ProseMirror reads a paste in a document of its own, where a picture loads nothing: this row holds the engine to that, and it holds with our
   * cleaning taken out (planted, Chromium, Windows). The cleaning's own rows are tests/markup-check.test.mjs's.
   */
  it('a pasted picture\'s handler does not run, where the same HTML in the page runs it (Chromium and WebKit; Firefox pins why not)', async () => {
    const html = '<p>t</p><img src="data:," onerror="window.__veraRan = (window.__veraRan ?? 0) + 1">';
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
    /** An absence is read after a sentinel of the same kind, put in later, has fired. */
    const sentinel = document.body.appendChild(document.createElement('img'));
    sentinel.onerror = () => (window.__veraSentinel = true);
    sentinel.src = 'data:,';
    await until(() => window.__veraSentinel === true, 'the sentinel', 2000);
    sentinel.remove();
    expect(window.__veraRan, ON).to.equal(1);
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
