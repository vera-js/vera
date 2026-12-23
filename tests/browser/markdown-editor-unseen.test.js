/**
 * **`symbols="never"` in <vera-markdown-editor> in the three engines: what jsdom cannot answer.** Real keys over signs that take no room, by the editor's own reading of the
 * page. What each edit makes of the text is `tests/markdown-editor-unseen.test.mjs`'s.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { EditorView } from '@codemirror/view';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/markdown-editor/dist/development/vera-markdown-editor.js';
import { ON } from './engine.js';
import { until } from './until.js';

it('real keys: words written on in bold, over a space and Enter, taken out again, and an arrow over each letter; no sign is ever seen', async () => {
  const host = document.createElement('vera-markdown-editor');
  host.setAttribute('symbols', 'never');
  const field = Object.assign(document.createElement('textarea'), { rows: 6, cols: 40, value: '# Tea\n\na **b** c' });
  field.setAttribute('aria-label', 'Text');
  host.append(field);
  document.body.append(host);
  try {
    let there = false;
    /** It answers false until the element serves its textarea. */
    await until(() => {
      void host.ready().then((answer) => (there ||= answer));
      return there;
    }, `${ON}: the live editor`, 5000);
    const view = EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
    const text = () => [...view.contentDOM.querySelectorAll('.cm-line')].map((line) => line.textContent).join('\n');
    view.focus();
    view.dispatch({ selection: { anchor: 12 } });
    const reads = async (keys, want, sight) => {
      await sendKeys(keys);
      await until(() => field.value === want, () => `${ON}: ${JSON.stringify(want)}, and it is ${JSON.stringify(field.value)}`, 2000);
      expect(text(), `${ON}: ${want}`).to.equal(sight);
    };
    expect(text(), ON).to.equal('Tea\n\na b c');
    await reads({ type: ' x' }, '# Tea\n\na **b x** c', 'Tea\n\na b x c');
    await reads({ press: 'Enter' }, '# Tea\n\na **b x**\n c', 'Tea\n\na b x\n c');
    await reads({ press: 'Backspace' }, '# Tea\n\na **b x** c', 'Tea\n\na b x c');
    /** The space before the letter taken out stands outside the signs. */
    for (const [want, sight] of [['a **b**  c', 'a b  c'], ['a **b** c', 'a b c'], ['a  c', 'a  c']]) await reads({ press: 'Backspace' }, `# Tea\n\n${want}`, `Tea\n\n${sight}`);
    view.dispatch({ changes: { from: 7, to: 11, insert: 'a**bc**d' }, selection: { anchor: 7 } });
    const places = [];
    for (let i = 0; i < 4; i++) {
      const was = view.state.selection.main.head;
      await sendKeys({ press: 'ArrowRight' });
      await until(() => view.state.selection.main.head !== was, `${ON}: the arrow moved the caret from ${was}`, 2000);
      places.push(view.state.selection.main.head - 7);
    }
    expect(places, `${ON}: a letter a press`).to.deep.equal([1, 4, 5, 8]);
  } finally {
    host.remove();
  }
});
