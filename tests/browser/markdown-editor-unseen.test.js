/**
 * **`symbols="never"` in <vera-markdown-editor> in the three engines: what jsdom cannot answer.** Real keys over signs that take no room, by the editor's own reading of the
 * page. What each edit makes of the text is `tests/markdown-editor-unseen.test.mjs`'s.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { EditorView } from '@codemirror/view';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/markdown-editor/dist/development/vera-markdown-editor.js';
import { ON } from './engine.js';
import { until } from './until.js';

/** The live editor over `value`, the caret at `at`: `reads` presses, and says what is saved and what is seen. */
const over = async (value, at, run) => {
  const host = document.createElement('vera-markdown-editor');
  host.setAttribute('symbols', 'never');
  const field = Object.assign(document.createElement('textarea'), { rows: 6, cols: 40, value });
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
    view.dispatch({ selection: { anchor: at } });
    const reads = async (keys, want, sight) => {
      await sendKeys(keys);
      await until(() => field.value === want, () => `${ON}: ${JSON.stringify(want)}, and it is ${JSON.stringify(field.value)}`, 2000);
      expect(text(), `${ON}: ${want}`).to.equal(sight);
    };
    await run({ view, text, reads });
  } finally {
    host.remove();
  }
};

it('real keys: words written on in bold, over a space and Enter, taken out again, and an arrow over each letter; no sign is ever seen', () =>
  over('# Tea\n\na **b** c', 12, async ({ view, text, reads }) => {
    expect(text(), ON).to.equal('Tea\n\na b c');
    await reads({ type: ' x' }, '# Tea\n\na **b x** c', 'Tea\n\na b x c');
    await reads({ press: 'Enter' }, '# Tea\n\na **b x**\n\n c', 'Tea\n\na b x\n\n c');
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
  }));

it('what lines begin with is drawn, words under words, and the keys take it whole', () =>
  over(`- one ${'more words '.repeat(12)}\n- two\n\n> said\n\n---\n\nend`, 0, async ({ view, text, reads }) => {
    const long = `one ${'more words '.repeat(12)}`;
    const part = (name) => [...view.contentDOM.querySelectorAll(`[data-vera-part="${name}"]`)];
    expect(text(), ON).to.equal(`•${long}\n•two\n\nsaid\n\n\n\nend`);
    expect(part('bullet').map((bullet) => bullet.getAttribute('aria-hidden')), `${ON}: a bullet is not read`).to.deep.equal(['true', 'true']);
    const [line, rule] = [view.contentDOM.querySelector('.cm-line'), part('divider')[0].getBoundingClientRect()];
    expect(rule.width > line.clientWidth / 2 && rule.height > 0, `${ON}: the line across is ${rule.width} by ${rule.height}`).to.equal(true);
    /** The words of an item's second row begin where those of its first do. */
    const range = document.createRange();
    range.selectNodeContents(line);
    range.setStartAfter(part('bullet')[0]);
    const rows = [...range.getClientRects()].filter(({ width }) => width > 0);
    const [top, below] = [rows[0], rows.find(({ top: its }) => its > rows[0].bottom - 2)];
    expect(below !== undefined && Math.abs(below.left - top.left) < 1, `${ON}: ${top.left} over ${below?.left}`).to.equal(true);
    const two = view.state.doc.line(2).from;
    /** There is no place before a bullet. */
    view.dispatch({ selection: { anchor: two } });
    const rest = '\n\n> said\n\n---\n\nend';
    const seen = '\n\nsaid\n\n\n\nend';
    await reads({ type: 'x' }, `- ${long}\n- xtwo${rest}`, `•${long}\n•xtwo${seen}`);
    await reads({ press: 'Backspace' }, `- ${long}\n- two${rest}`, `•${long}\n•two${seen}`);
    view.dispatch({ selection: { anchor: view.state.doc.line(4).from } });
    await reads({ press: 'Backspace' }, `- ${long}\n- two\n\nsaid\n\n---\n\nend`, `•${long}\n•two${seen}`);
    view.dispatch({ selection: { anchor: view.state.doc.line(6).to } });
    await reads({ press: 'Backspace' }, `- ${long}\n- two\n\nsaid\n\n\n\nend`, `•${long}\n•two${seen}`);
    expect(part('divider').length, `${ON}: the line across is gone`).to.equal(0);
  }));

it('Enter begins a paragraph over a gap that up, down and a press pass, in the column they came from', () =>
  over('some words', 10, async ({ view, reads }) => {
    await reads({ press: 'Enter' }, 'some words\n\n', 'some words\n\n');
    await reads({ type: 'more words' }, 'some words\n\nmore words', 'some words\n\nmore words');
    const gap = view.contentDOM.querySelector('[data-vera-gap]').getBoundingClientRect();
    const line = view.contentDOM.querySelector('.cm-line').getBoundingClientRect();
    expect(gap.height > 0 && gap.height < line.height / 2, `${ON}: the gap is ${gap.height} under a line of ${line.height}`).to.equal(true);
    const goes = async (act, want) => {
      await act();
      await until(() => view.state.selection.main.head === want, () => `${ON}: the caret at ${want}, and it is at ${view.state.selection.main.head}`, 2000);
    };
    view.dispatch({ selection: { anchor: 4 } });
    await goes(() => sendKeys({ press: 'ArrowDown' }), 16);
    await goes(() => sendKeys({ press: 'ArrowUp' }), 4);
    await goes(() => sendMouse({ type: 'click', position: [Math.round(gap.left + 4), Math.round(gap.top + gap.height / 2)] }), 12);
    await reads({ press: 'Backspace' }, 'some wordsmore words', 'some wordsmore words');
    await reads({ press: 'Shift+Enter' }, 'some words\nmore words', 'some words\nmore words');
  }));

it('bold pressed with nothing chosen is for the words typed next, over a space and Enter; canceled at the press, they are plain', () =>
  over('a ', 2, async ({ view, reads }) => {
    const bold = /Mac/.test(navigator.platform) ? 'Meta+b' : 'Control+b';
    await sendKeys({ press: bold });
    await reads({ type: 'b c' }, 'a **b c**', 'a b c');
    await sendKeys({ press: bold });
    await reads({ type: ' d' }, 'a **b c** d', 'a b c d');
    await sendKeys({ press: bold });
    await reads({ press: 'Enter' }, 'a **b c** d\n\n', 'a b c d\n\n');
    await reads({ type: 'e' }, 'a **b c** d\n\n**e**', 'a b c d\n\ne');
    await reads({ press: 'Enter' }, 'a **b c** d\n\n**e**\n\n', 'a b c d\n\ne\n\n');
    view.dom.closest('vera-markdown-editor').addEventListener('beforeformat', (event) => event.preventDefault());
    await sendKeys({ press: bold });
    await reads({ type: 'f' }, 'a **b c** d\n\n**e**\n\nf', 'a b c d\n\ne\n\nf');
  }));

it('a copy goes out with its looks and comes back with them, and as words where words are asked for', () =>
  over('a **bold** c', 4, async ({ view, reads }) => {
    const mod = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
    view.dispatch({ selection: { anchor: 6, head: 11 } });
    await sendKeys({ press: `${mod}+c` });
    view.dispatch({ selection: { anchor: 12 } });
    await reads({ press: `${mod}+v` }, 'a **bold** c**ld** ', 'a bold cld ');
    await reads({ press: `${mod}+Shift+v` }, 'a **bold** c**ld** ld ', 'a bold cld ld ');
  }));
