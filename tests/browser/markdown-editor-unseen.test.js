/**
 * **`symbols="never"` in <vera-markdown-editor> in the three engines: what jsdom cannot answer.** Real keys over signs that take no room, by the editor's own reading of the
 * page. What each edit makes of the text is `tests/markdown-editor-unseen.test.mjs`'s.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { StateEffect, Transaction } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/markdown-editor/dist/development/vera-markdown-editor.js';
import { raw } from '../../packages/components/markdown-editor/dist/development/vera-markdown-editor-raw.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

/** The live editor over `value`, the caret at `at`: `reads` presses, and says what is saved and what is seen. */
const over = async (value, at, run, plugins = []) => {
  const host = document.createElement('vera-markdown-editor');
  host.plugins = plugins;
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

const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
/** What a plain box, with no editor in the page, hears by `keys` once a page has put "of the page" on the clipboard itself; null where no paste comes. */
const plainPaste = async (keys) => {
  const box = Object.assign(document.createElement('div'), { contentEditable: 'true', textContent: 'word' });
  document.body.append(box);
  let came = null;
  box.addEventListener('copy', (event) => {
    event.clipboardData.setData('text/plain', 'of the page');
    event.preventDefault();
  });
  box.addEventListener('paste', (event) => {
    came = event.clipboardData.getData('text/plain');
    event.preventDefault();
  });
  /** Heard after a paste would be. */
  let up = false;
  box.addEventListener('keyup', (event) => (up ||= event.key.toLowerCase() === 'v'));
  try {
    box.focus();
    getSelection().selectAllChildren(box);
    await sendKeys({ press: `${MOD}+c` });
    await sendKeys({ press: keys });
    await until(() => up || came !== null, `${ON}: CONTROL, ${keys} is heard`, 2000);
    return came;
  } finally {
    box.remove();
  }
};
it('a copy goes out with its looks and comes back with them, and as words where words are asked for', async function () {
  const PASTE = `${MOD}+v`;
  const PASTE_WORDS = `${MOD}+Shift+v`;
  /** Playwright's WebKit on Windows gives back nothing a page put there itself (docs/BROWSER-LEDGER.md). */
  if ((await plainPaste(PASTE)) !== 'of the page') {
    expect(ENGINE?.name, 'the one engine known to lose it').to.equal('WebKit');
    this.skip();
  }
  /** On a Mac, Playwright's Chromium and WebKit bring no paste for the second key, to any page (the same document). */
  const isWordsKeyHeard = (await plainPaste(PASTE_WORDS)) !== null;
  expect(isWordsKeyHeard || (MOD === 'Meta' && ENGINE?.name !== 'Firefox'), `${ON}: CONTROL, ${PASTE_WORDS} pastes`).to.equal(true);
  await over('a **bold** c', 4, async ({ view, reads }) => {
    view.dispatch({ selection: { anchor: 6, head: 11 } });
    await sendKeys({ press: `${MOD}+c` });
    view.dispatch({ selection: { anchor: 12 } });
    await reads({ press: PASTE }, 'a **bold** c**ld** ', 'a bold cld ');
    if (isWordsKeyHeard) await reads({ press: PASTE_WORDS }, 'a **bold** c**ld** ld ', 'a bold cld ld ');
  });
});

it('typed signs stay as typed, over a line too, and what is finished turns; one undo brings the signs back', () =>
  over('', 0, async ({ reads }) => {
    await reads({ type: '2*3*4' }, '2*3\\*4', '2*3*4');
    await reads({ press: 'Enter' }, '2*3\\*4\n\n', '2*3*4\n\n');
    await reads({ type: '2024. A <b> **bold**' }, '2*3\\*4\n\n2024\\. A \\<b> **bold**', '2*3*4\n\n2024. A <b> bold');
    await reads({ press: `${MOD}+z` }, '2*3\\*4\n\n2024\\. A \\<b> **bold\\*\\*', '2*3*4\n\n2024. A <b> **bold**');
    await reads({ type: ' x' }, '2*3\\*4\n\n2024\\. A \\<b> **bold\\*\\* x', '2*3*4\n\n2024. A <b> **bold** x');
  }));

/** What each makes of the text; `⏎` is Enter, `⇧` with Shift. */
for (const [keys, want] of [
  ['> said', '> said'],
  ['+ a', '+ a'],
  ['3. a', '3. a'],
  ['- [ ] do', '- [ ] do'],
  ['- [x] done', '- [x] done'],
  ['***', '***'],
  ['***⏎a', '***\n\na'],
  ['***b*** c', '***b*** c'],
  ['__b__ my__init__x', '__b__ my__init__x'],
  ['``b`c`` d', '``b`c`` d'],
  ['[a](https://b.example/c) d', '[a](https://b.example/c) d'],
  ['![a](/x.png) d', '![a](/x.png) d'],
  ['```js⏎a⏎*b*', '```js\na\n*b*\n```'],
  ['~~~⏎a', '~~~\na\n~~~'],
  /** The end typed by hand too: one end is saved, and what is written under it is no code. */
  ['```js⏎a*b*c⏎```', '```js\na*b*c\n```'],
  ['```js⏎a*b*c⏎```⏎x', '```js\na*b*c\n```\nx'],
  ['~~~⏎a⏎~~~⏎x', '~~~\na\n~~~\nx'],
  ['````⏎a⏎```⏎b⏎````⏎x', '````\na\n```\nb\n````\nx'],
  /** With a letter behind it, it is a line of the code, whose end is still there. */
  ['```⏎a⏎```js⏎b', '```\na\n```js\nb\n```'],
  ['```⏎a⏎``` js', '```\na\n``` js\n```'],
  ['| a | b |⏎| - | - |⏎| c | d |⏎| e | f |⏎x', '| a | b |\n| - | - |\n| c | d |\n| e | f |\n\nx'],
  ['| a | b |⇧| - | - |⇧| c | d |⇧| e | f |⇧x', '| a | b |\n| - | - |\n| c | d |\n| e | f |\n\nx'],
  ['<!-- note --> a', '\\<!-- note --> a'],
])
  it(`written by hand: ${keys}`, () =>
    over('', 0, async ({ view }) => {
      for (const [part] of keys.matchAll(/[⏎⇧]|[^⏎⇧]+/g)) {
        const { doc } = view.state;
        await sendKeys(part === '⏎' ? { press: 'Enter' } : part === '⇧' ? { press: 'Shift+Enter' } : { type: part });
        await until(() => view.state.doc !== doc, () => `${ON}: ${JSON.stringify(part)} is heard`, 2000);
        /** The table's entry comes to the first one: from there the keys are the cells'. */
        if (part === '| - | - |') await until(() => view.contentDOM.querySelector('[role="table"]') !== null, `${ON}: ./cells is there`, 5000);
      }
      await until(() => view.state.doc.toString() === want, () => `${ON}: ${JSON.stringify(want)}, and it is ${JSON.stringify(view.state.doc.toString())}`, 2000);
    }));

it('an end of code typed over the one there is a step of its own, what stands under it stays as it is, and one in the middle of the code takes nothing', () =>
  over('```\na\n\n```\n\nb *c*', 6, async ({ view }) => {
    const is = (want) => until(() => view.state.doc.toString() === want, () => `${ON}: ${JSON.stringify(want)}, and it is ${JSON.stringify(view.state.doc.toString())}`, 2000);
    await sendKeys({ type: '```' });
    await is('```\na\n```\n\nb *c*');
    expect(view.state.selection.main.head, `${ON}: the caret is behind the end`).to.equal(9);
    await sendKeys({ press: `${MOD}+z` });
    await is('```\na\n```\n```\n\nb *c*');
    /** Undone, a letter behind it brings no third one. */
    await sendKeys({ type: 'x' });
    await is('```\na\n```x\n```\n\nb *c*');
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: '```\n\na\n```' }, selection: { anchor: 4 } });
    await sendKeys({ type: '```' });
    await is('```\n```\na\n```');
  }));

for (const [value, at, keys, want, caret] of [
  /** Behind the end of code that is there, a letter begins a paragraph under it; what stands right under it stays one of its own. */
  ['~~~js\na\n~~~', 11, 'xy', '~~~js\na\n~~~\nxy', 14],
  ['~~~\na\n~~~\nb *c*', 9, 'x', '~~~\na\n~~~\nx\n\nb *c*', 11],
  ['~~~\na\n~~~\n\nb', 9, 'x', '~~~\na\n~~~\nx\n\nb', 11],
  ['~~~\na\n~~~', 9, ' x', '~~~\na\n~~~\nx', 11],
  ['> ~~~\n> a\n> ~~~', 15, 'x', '> ~~~\n> a\n> ~~~\n> x', 19],
  ['- ~~~\n  a\n  ~~~', 15, 'x', '- ~~~\n  a\n  ~~~\n  x', 19],
  /** A line of the code, the line that begins it, and an end in the middle of a longer one are no such end. */
  ['~~~~\na\n~~~\nb\n~~~~', 10, 'x', '~~~~\na\n~~~x\nb\n~~~~', 11],
  ['~~~\na\n~~~', 3, 'js', '~~~js\na\n~~~', 5],
  ['~~~\na\n    ~~~\n~~~', 13, 'x', '~~~\na\n    ~~~x\n~~~', 14],
  /** An end just typed by hand, over none: as typed. */
  ['~~~\na\n\nb\n~~~', 6, '~~~js', '~~~\na\n~~~js\nb\n~~~', 11],
])
  it(`typed at ${at} of ${JSON.stringify(value)}: ${keys}`, () =>
    over(value, at, async ({ view }) => {
      await sendKeys({ type: keys });
      await until(() => view.state.doc.toString() === want, () => `${ON}: ${JSON.stringify(want)}, and it is ${JSON.stringify(view.state.doc.toString())}`, 2000);
      expect(view.state.selection.main.head, `${ON}: the caret`).to.equal(caret);
    }));

/** What the same keys give in an empty line under the block, so a sign as the first letter is a letter there or begins a heading, a quote or a look, as it would. */
for (const keys of ['# b', '#b', '> b', '>b', '- b', '1. b', '*b* c', '**b** c', '|b', '\\b'])
  it(`typed behind an end of code, and in an empty line under it, the same: ${keys}`, async () => {
    const came = [];
    for (const [value, at] of [['~~~\na\n~~~', 9], ['~~~\na\n~~~\n', 10]])
      await over(value, at, async ({ view }) => {
        await sendKeys({ type: keys });
        await until(() => view.state.doc.toString().endsWith(keys.at(-1)), () => `${ON}: ${JSON.stringify(view.state.doc.toString())}`, 2000);
        came.push([view.state.doc.toString(), view.state.selection.main.head]);
      });
    expect(came[0], ON).to.deep.equal(came[1]);
    expect(came[0][0].startsWith('~~~\na\n~~~\n'), `${ON}: ${JSON.stringify(came[0][0])}`).to.equal(true);
  });

/** CodeMirror takes a made composition by its own event's name; the word is looked at a moment after its end, and the caret can be elsewhere by then. */
const composed = (value, at, words, after, want, caret, then = async () => {}) =>
  over(value, at, async ({ view }) => {
    let looked = false;
    view.dispatch({ effects: StateEffect.appendConfig.of(EditorView.updateListener.of(({ transactions }) => (looked ||= transactions.some((each) => each.annotation(Transaction.userEvent) === 'input.type.signs')))) });
    let to = at;
    for (const insert of words) {
      view.dispatch({ changes: { from: at, to, insert }, selection: { anchor: at + insert.length }, userEvent: 'input.type.compose' });
      to = at + insert.length;
    }
    const written = value.slice(0, at) + words.at(-1) + value.slice(at);
    expect(view.state.doc.toString(), `${ON}: while it is written nothing moves`).to.equal(written);
    view.contentDOM.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: words.at(-1) }));
    after(view);
    await until(() => looked, `${ON}: the word was looked at`, 2000);
    expect([view.state.doc.toString(), view.state.selection.main.head], ON).to.deep.equal([want, caret]);
    await then(view);
  });
const BLOCK = '~~~\na\n~~~';
for (const [name, ...row] of [
  ['goes under it when it is done, and one undo takes it back', BLOCK, 9, ['n', 'に'], () => {}, `${BLOCK}\nに`, 11, async (view) => {
    await sendKeys({ press: `${MOD}+z` });
    await until(() => view.state.doc.toString() === BLOCK, () => `${ON}: undone, and it is ${JSON.stringify(view.state.doc.toString())}`, 2000);
  }],
  ['goes under it alone, with the caret put further down meanwhile', `${BLOCK}\n\nb c`, 9, ['に'], (view) => view.dispatch({ selection: { anchor: 14 } }), `${BLOCK}\nに\n\nb c`, 15],
  ['goes under it, with the caret put further up meanwhile', BLOCK, 9, ['に'], (view) => view.dispatch({ selection: { anchor: 5 } }), `${BLOCK}\nに`, 5],
  ['given up again leaves the text as it was', BLOCK, 9, ['n', ''], () => {}, BLOCK, 9],
  ['stays where it is when the end before it was taken out meanwhile', BLOCK, 9, ['に'], (view) => view.dispatch({ changes: { from: 8, to: 10 }, userEvent: 'delete.backward' }), '~~~\na\n~~', 8],
])
  it(`a word that an input method wrote behind an end of code ${name}`, () => composed(...row));

it('one undo takes a letter typed behind an end of code back, and its line with it', () =>
  over('~~~\na\n~~~', 9, async ({ view }) => {
    const is = (want) => until(() => view.state.doc.toString() === want, () => `${ON}: ${JSON.stringify(want)}, and it is ${JSON.stringify(view.state.doc.toString())}`, 2000);
    await sendKeys({ type: 'x' });
    await is('~~~\na\n~~~\nx');
    await sendKeys({ press: `${MOD}+z` });
    await is('~~~\na\n~~~');
  }));

it('a table is typed in as one: rows and cells to a screen reader, an arrow goes from cell to cell, and a bar is a letter', () =>
  over('a\n\n| b | c |\n| - | - |\n| d | e |', 0, async ({ view }) => {
    const { contentDOM: box } = view;
    await until(() => box.querySelector('[role="table"]') !== null, `${ON}: ./cells is there`, 5000);
    const cells = [...box.querySelectorAll('[role="table"] > [role="row"] > :is([role="columnheader"], [role="cell"])')];
    expect(cells.map((cell) => [cell.getAttribute('role'), cell.textContent.trim()]), ON).to.deep.equal([['columnheader', 'b'], ['columnheader', 'c'], ['cell', 'd'], ['cell', 'e']]);
    /** One under the other, and not a line of text with bars. */
    const left = (index) => Math.round(cells[index].getBoundingClientRect().left);
    expect([left(0), left(1)], ON).to.deep.equal([left(2), left(3)]);
    const { doc } = view.state;
    view.dispatch({ selection: { anchor: doc.toString().indexOf('d') + 1 } });
    await sendKeys({ press: 'ArrowRight' });
    await until(() => view.state.selection.main.head === doc.toString().indexOf('e'), `${ON}: the next cell`, 2000);
    await sendKeys({ type: 'f|' });
    await until(() => view.state.doc.toString().endsWith('| d | f\\|e |'), () => `${ON}: ${view.state.doc}`, 2000);
  }));

/** Presses at each height of a box, `x` from its left edge: the editor finds a place by the line heights it holds, and those can differ from the page's. */
const pressed = async (view, box, x, want, name) => {
  for (const y of [0.1, 0.5, 0.9]) {
    view.dispatch({ selection: { anchor: 0 } });
    const { left, top, height } = box.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(left + x), Math.round(top + height * y)] });
    await until(() => view.state.selection.main.empty && view.state.selection.main.head === want, () => `${ON}: before ${name}, pressed at ${y} of its height, and it is ${view.state.selection.main.head}`, 2000);
  }
};
const lineOf = (view, words) => [...view.contentDOM.querySelectorAll('.cm-line')].find((line) => line.textContent === words);

it('a press anywhere in a cell puts the caret in that cell, and one in a line under the table in that line; a double click takes a word, a drag goes from cell to cell', async () => {
  /** There before the first draw: @codemirror/view 6.44.2 held the rows at a wrong height then, and not where it came later. */
  await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-cells.js');
  await over('a\n\n| bb | cc |\n| - | - |\n| dd | ee |\n| ff | gg |\n\nhh\nii', 0, async ({ view }) => {
    const { contentDOM: box } = view;
    await until(() => box.querySelector('[role="table"]') !== null, `${ON}: ./cells is there`, 5000);
    const doc = view.state.doc.toString();
    /** Each line ends where the editor holds that it ends: a row is higher than its text, and there is room over the table and under it, held as part of the line after it. */
    const off = () => [...box.querySelectorAll('.cm-line')].map((line) => Math.round(view.lineBlockAt(view.posAtDOM(line)).bottom + view.documentTop - line.getBoundingClientRect().bottom));
    /** Measured in a frame after the first draw: before it they are guesses. */
    await until(() => off().every((each) => each === 0), () => `${ON}: how far each line is from its place: ${off().join(' ')}`, 2000);
    const cellOf = (word) => [...box.querySelectorAll('[role="columnheader"], [role="cell"]')].find((each) => each.textContent.trim() === word);
    for (const word of ['bb', 'cc', 'dd', 'ee', 'ff', 'gg']) await pressed(view, cellOf(word), 4, doc.indexOf(word), word);
    for (const word of ['hh', 'ii']) await pressed(view, lineOf(view, word), 1, doc.indexOf(word), word);
    const chosen = () => view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to);
    const inside = (word) => {
      const { left, top, height } = cellOf(word).getBoundingClientRect();
      return [Math.round(left + 12), Math.round(top + height / 2)];
    };
    /** The runner's mouse counts each press as a first one, so the second press is an event of ours. */
    const [clientX, clientY] = inside('dd');
    for (const type of ['mousedown', 'mouseup']) cellOf('dd').dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 2, clientX, clientY }));
    await until(() => chosen() === 'dd', () => `${ON}: the word, and it is ${JSON.stringify(chosen())}`, 2000);
    view.dispatch({ selection: { anchor: 0 } });
    await sendMouse({ type: 'move', position: inside('ee') });
    await sendMouse({ type: 'down' });
    await sendMouse({ type: 'move', position: inside('gg') });
    await sendMouse({ type: 'up' });
    const rowsOf = () => [view.state.selection.main.anchor, view.state.selection.main.head].map((at) => view.state.doc.lineAt(at).text);
    await until(() => rowsOf().join() === '| dd | ee |,| ff | gg |', () => `${ON}: from ee to gg, and it is ${JSON.stringify(rowsOf())}`, 2000);
  });
});

it('a stretch of the page\'s own is typed as it is, the caret goes over it in a step, and Backspace takes it whole', () =>
  over(
    '',
    0,
    async ({ view, reads }) => {
      await reads({ type: '{{ 2*3*4 }} *a*' }, '{{ 2*3*4 }} *a*', '{{ 2*3*4 }} a');
      view.dispatch({ selection: { anchor: 0 } });
      await sendKeys({ press: 'ArrowRight' });
      await until(() => view.state.selection.main.head === 11, () => `${ON}: behind it, and it is ${view.state.selection.main.head}`, 2000);
      await reads({ press: 'Backspace' }, ' *a*', ' a');
    },
    [raw({ opens: '{{', end: (text, from) => (text.includes('}}', from) ? text.indexOf('}}', from) + 2 : null) })],
  ));
