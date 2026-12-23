/**
 * **Typographic signs in <vera-markdown-editor> (`./typography`) in the three engines: what jsdom cannot answer.** Real keys through the editor's own
 * reading of the page, and a composition. What becomes what is `tests/markdown-editor-typography.test.mjs`'s.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { EditorView } from '@codemirror/view';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/markdown-editor/dist/development/vera-markdown-editor.js';
import { typography } from '../../packages/components/markdown-editor/dist/development/vera-markdown-editor-typography.js';
import { ON } from './engine.js';
import { until } from './until.js';

const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';

it('real keys: quotes by the language, dashes and an ellipsis; Backspace gives back, one undo does too, and code and a composition stay', async () => {
  const box = document.body.appendChild(document.createElement('div'));
  box.lang = 'de';
  const host = document.createElement('vera-markdown-editor');
  const field = Object.assign(document.createElement('textarea'), { rows: 6, cols: 40 });
  field.setAttribute('aria-label', 'Text');
  host.append(field);
  host.plugins = [typography()];
  box.append(host);
  try {
    let there = false;
    /** It answers false until the element serves its textarea. */
    await until(() => {
      void host.ready().then((answer) => (there ||= answer));
      return there;
    }, `${ON}: the live editor`, 5000);
    const view = EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
    view.focus();
    const reads = async (keys, want) => {
      await sendKeys(keys);
      await until(() => field.value === want, () => `${ON}: ${JSON.stringify(want)}, and it is ${JSON.stringify(field.value)}`, 2000);
    };
    await reads({ type: '"so" -- `"a"` ...' }, '„so“ – `"a"` …');
    await reads({ press: 'Backspace' }, '„so“ – `"a"` ...');
    await reads({ type: ' "' }, '„so“ – `"a"` ... „');
    await reads({ press: `${MOD}+z` }, '„so“ – `"a"` ... "');
    const { contentDOM } = view;
    contentDOM.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }));
    const from = view.state.selection.main.head;
    const insert = () => view.state.update({ changes: { from, insert: '"' }, selection: { anchor: from + 1 }, userEvent: 'input.type' });
    const taken = () => view.state.facet(EditorView.inputHandler).some((handler) => handler(view, from, from, '"', insert));
    expect([view.compositionStarted, taken()], ON).to.deep.equal([true, false]);
    contentDOM.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '' }));
    await until(() => !view.compositionStarted && taken(), `${ON}: CONTROL: the same sign after the composition`, 2000);
    expect(field.value, ON).to.equal('„so“ – `"a"` ... "“');
  } finally {
    box.remove();
  }
});
