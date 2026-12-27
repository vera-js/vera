/**
 * **A field's name never costs a word of the text.** `form.nextSibling` is the field of that name where there is one, so whoever walks on from the form walks into its
 * own fields. A form with such a field is held whole; one whose fields are called anything else is edited, by a plugin that reads forms. Real engines only: jsdom gives
 * no field in place of a form's own property.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor.js';
import { ON } from './engine.js';
import { until } from './until.js';

/** A plugin of a page's that makes a form a block, and a field one of its words. */
const FORMS = {
  name: 'forms',
  elements: ['form', 'input'],
  nodes: {
    form: { group: 'block', content: 'block+', parseDOM: [{ tag: 'form' }], toDOM: () => ['form', 0] },
    field: { group: 'inline', inline: true, atom: true, parseDOM: [{ tag: 'input' }], toDOM: () => ['input'] },
  },
};

let box;
const place = async (html, { plugins = [FORMS], around = (editor) => editor } = {}) => {
  box.innerHTML = around('<vera-rich-text-editor load="eager"><textarea aria-label="Text" rows="6"></textarea></vera-rich-text-editor>');
  const host = box.querySelector('vera-rich-text-editor');
  const field = host.querySelector('textarea');
  const at = document.createComment('');
  host.replaceWith(at);
  host.plugins = plugins;
  field.value = html;
  at.replaceWith(host);
  await until(() => ['live', 'kept', 'failed'].includes(host.getAttribute('data-vera-state')), 'the load', 3000);
  return { host, field, state: host.getAttribute('data-vera-state'), editor: host.querySelector('[data-vera-part="editor"]') };
};
const caretAfter = (editor, text) => {
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const at = walker.currentNode.data.indexOf(text);
    if (at < 0) continue;
    editor.focus();
    getSelection().collapse(walker.currentNode, at + text.length);
    return;
  }
  throw new Error(`CONTROL: "${text}" is in the editor`);
};
const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const typeAfter = async (editor, text) => {
  caretAfter(editor, text);
  await frame();
  await sendKeys({ type: 'x' });
};
const timesIn = (text, word) => text.split(word).length - 1;
const fields = (...names) => names.map((name) => `<input name="${name}">`).join('');
const formOf = (...names) => `<p>before</p>\n<form><p>inside${fields(...names)}</p></form>\n<p>after</p>`;

/** One field stands in as itself, two as a list of both. */
const HELD = [
  ['nextSibling'],
  ['nextSibling', 'nextSibling'],
  ['childNodes', 'childNodes'],
  ['childNodes'],
  ['firstChild', 'firstChild'],
  ['nodeType'],
  ['nodeName'],
  ['parentNode'],
  ['attributes', 'attributes'],
  ['cloneNode'],
  ['localName'],
];

beforeEach(() => (box = document.body.appendChild(document.createElement('div'))));
afterEach(() => box.remove());

describe('rich-text-editor, a field named as a property of the platform', () => {
  for (const names of HELD)
    it(`${names.join(' and ')}: the form is held, and every word is there once, in the editor and in the value`, async () => {
      const text = formOf(...names);
      const { field, state, editor } = await place(text);
      expect(state, ON).to.equal('live');
      expect(['before', 'inside', 'after'].map((word) => timesIn(editor.textContent, word)), `${ON}: ${editor.textContent}`).to.deep.equal([1, 1, 1]);
      expect([editor.querySelectorAll('[data-vera-part="held"]').length, editor.querySelectorAll('form').length], `${ON}: held, not drawn`).to.deep.equal([1, 0]);
      await typeAfter(editor, 'after');
      await until(() => field.value === text.replace('after', 'afterx'), () => `the letter, in ${field.value}`, 2000);
    });

  for (const name of ['name', 'title', 'given'])
    it(`${name}: the form is edited, and comes back as it was`, async () => {
      const text = formOf(name);
      const { field, editor } = await place(text);
      expect([editor.querySelectorAll('[data-vera-part="held"]').length, editor.querySelectorAll('form').length], ON).to.deep.equal([0, 1]);
      await typeAfter(editor, 'inside');
      await until(() => field.value === text.replace('inside', 'insidex'), () => `the letter, in ${field.value}`, 2000);
    });

  it('a field that stands outside the form it is of holds the form too', async () => {
    const text = `<form id="f"><p>inside</p></form>\n<p>after<input form="f" name="nextSibling"></p>`;
    const { field, editor } = await place(text);
    expect(editor.querySelectorAll('[data-vera-part="held"]').length, ON).to.equal(1);
    await typeAfter(editor, 'after');
    await until(() => field.value === text.replace('after', 'afterx'), () => `the letter, in ${field.value}`, 2000);
  });

  it('a handler on a form keeps the textarea, whatever its fields are called (CONTROL: no handler, the editor)', async () => {
    for (const names of [['attributes', 'attributes'], ['given']]) {
      const text = `<form onsubmit="go()"><p>inside${fields(...names)}</p></form>`;
      const { field, state } = await place(text);
      expect([state, field.value], `${ON}: ${names}`).to.deep.equal(['kept', text]);
      expect((await place(text.replace(' onsubmit="go()"', ''))).state, `${ON}: ${names}`).to.equal('live');
    }
  });

  it('a data-vd-untrusted above the editor is seen past a form, whatever its fields are called (CONTROL: no marker, the editor)', async () => {
    const text = '<p data-vd-tip="a">one</p>';
    for (const names of [['parentNode', 'parentNode'], ['hasAttribute'], ['closest'], ['getRootNode'], ['given']]) {
      const around = (editor) => `<div data-vd-untrusted><form>${fields(...names)}${editor}</form></div>`;
      expect((await place(text, { around })).state, `${ON}: ${names}`).to.equal('kept');
      expect((await place(text, { around: (editor) => around(editor).replace(' data-vd-untrusted', '') })).state, `${ON}: ${names}`).to.equal('live');
    }
  });

  it('a paste keeps its words, whatever its fields and pictures are called', async () => {
    const paste = async (html, plugins) => {
      const { field, editor } = await place('<p>one</p>', { plugins });
      caretAfter(editor, 'one');
      await frame();
      const data = new DataTransfer();
      data.setData('text/html', html);
      const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
      /** Firefox makes the event with no data of ours. */
      if (event.clipboardData?.types.length !== data.types.length) Object.defineProperty(event, 'clipboardData', { value: data });
      editor.dispatchEvent(event);
      await until(() => field.value !== '<p>one</p>', () => `the paste of ${html}`, 2000);
      return ['before', 'inside', 'after'].map((word) => timesIn(field.value, word)).join();
    };
    for (const names of [['given'], ['nextSibling'], ['childNodes', 'childNodes'], ['nodeType'], ['nodeName'], ['removeAttribute']]) {
      /** The form is asked to give its handler up, before any field of it has been read. */
      expect(await paste(formOf(...names).replace('<form>', '<form onsubmit="go()">'), [FORMS]), `${ON}: ${names}`).to.equal('1,1,1');
    }
    expect(await paste('<p>before</p><img name="body" src="data:,"><p>inside</p><p>after</p>', []), `${ON}: a picture named body`).to.equal('1,1,1');
  });
});
