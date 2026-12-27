/**
 * **<vera-code-editor> in the three engines: what jsdom cannot answer.** Real keys, where Tab goes, the contrast of the colors, a long text, and a
 * textarea whose form and limits are still its own. The live module alone is `tests/code-editor-live.test.mjs`'s.
 */
import { expect } from '@esm-bundle/chai';
import { undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/code-editor/dist/development/vera-code-editor.js';
import { ON } from './engine.js';
import { heard, readTwice } from './late-runner.js';
import { ODD } from './odd-texts.js';
import { until } from './until.js';

const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';
let box;
beforeEach(() => {
  box = document.createElement('div');
  document.body.append(box);
});
afterEach(() => box.remove());

const place = async (text = '', attributes = '', more = '', before = () => {}) => {
  box.innerHTML = `<form><vera-code-editor ${attributes}><textarea name="code" aria-label="Code" rows="6" cols="40" ${more}></textarea></vera-code-editor><button type="button" id="after">After</button></form>`;
  const host = box.querySelector('vera-code-editor');
  const field = host.querySelector('textarea');
  field.value = text;
  before(host);
  await until(() => typeof host.ready === 'function', 'the element', 3000);
  let there = false;
  for (let i = 0; i < 100 && !there; i++) {
    there = await host.ready();
    if (!there) await new Promise((resolve) => setTimeout(resolve, 20));
  }
  expect(there, `${ON}: the live editor is there`).to.equal(true);
  return { host, field, view: EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]')) };
};

/** The frame goes with the element in it, so no callback of the element's comes: its window's `pagehide` is all there is to hear. */
it('an editor in a frame the page takes out ends there: no error at each frame after (CONTROL: it was live in the frame)', async () => {
  const { host } = await place('one\ntwo');
  const frame = box.appendChild(document.createElement('iframe'));
  frame.contentDocument.body.append(host);
  await until(() => host.querySelector('[data-vera-part="editor"] .cm-content'), 'the editor in the frame', 3000);
  expect(host.ownerDocument === frame.contentDocument, 'CONTROL: it is there').to.equal(true);
  const errors = [];
  const hear = (event) => (errors.push(event.message), event.preventDefault(), event.stopImmediatePropagation());
  window.addEventListener('error', hear, true);
  try {
    frame.remove();
    /** Each frame reports once where the editor lives on: ten are ten errors. */
    for (let i = 0; i < 10; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(errors, ON).to.deep.equal([]);
    expect(host.querySelector('[data-vera-part="editor"]'), `${ON}: the editor is gone`).to.equal(null);
  } finally {
    window.removeEventListener('error', hear, true);
  }
});

it('typing writes the textarea, and the form sends it; a reset brings its first text back', async () => {
  const { field, view } = await place();
  view.focus();
  await sendKeys({ type: 'a = 1' });
  expect(field.value, ON).to.equal('a = 1');
  expect(new FormData(field.form).get('code'), ON).to.equal('a = 1');
  field.form.reset();
  await until(() => view.state.doc.toString() === '', 'the reset', 1000);
});

/** CodeMirror lets Tab go for 2 s after Escape by itself; the element's own promise has no clock, so it is read after that. */
const LATER = 'later';
const pressed = async (key) => (key === LATER ? new Promise((resolve) => setTimeout(resolve, 2100)) : sendKeys({ press: key }));

it('Tab leaves; with tab-indents it indents, and leaves after Escape, however late (CONTROL: each way)', async function () {
  this.timeout(10000);
  for (const [attributes, keys, [text, left]] of [
    ['', ['Tab'], ['a', true]],
    ['tab-indents', ['Tab'], ['  a', false]],
    ['tab-indents', ['Escape', 'Tab'], ['a', true]],
    ['tab-indents', ['Escape', LATER, 'Tab'], ['a', true]],
  ]) {
    const { field, view } = await place('a', attributes);
    view.focus();
    for (const key of keys) await pressed(key);
    expect([field.value, !view.hasFocus], `${ON}: ${attributes} ${keys}`).to.deep.equal([text, left]);
  }
});

it('a plugin brings the language, asked once, and its words are colored (CONTROL: with none they are not)', async () => {
  /** The colors that are not the text's own: the mark of a matched bracket has that one. */
  const colors = (view) => new Set([...view.contentDOM.querySelectorAll('.cm-line span')].map((node) => getComputedStyle(node).color).filter((color) => color !== getComputedStyle(view.contentDOM).color)).size;
  const text = '/* a note */\n.card { color: "x" }';
  let asked = 0;
  const { view } = await place(text, '', '', (host) => {
    host.plugins = [{ name: 'css', extensions: async () => (asked++, (await import('@codemirror/lang-css')).css()) }];
  });
  await until(() => colors(view) >= 2, 'two colors of words', 3000);
  expect(asked, ON).to.equal(1);
  expect(colors((await place(text)).view), `${ON}: CONTROL`).to.equal(0);
});

it('setPlugins on an open editor brings the new language, keeps the text, and the one set while it loads is the one it has', async () => {
  const colors = (view) => new Set([...view.contentDOM.querySelectorAll('.cm-line span')].map((node) => getComputedStyle(node).color).filter((color) => color !== getComputedStyle(view.contentDOM).color)).size;
  const css = [{ name: 'css', extensions: async () => (await import('@codemirror/lang-css')).css() }];
  const text = '/* a note */\n.card { color: "x" }';
  const { host, field, view } = await place(text);
  expect(colors(view), `${ON}: CONTROL: none before`).to.equal(0);
  host.setPlugins(css);
  await until(() => colors(view) >= 2, 'two colors of words', 3000);
  expect(field.value, ON).to.equal(text);
  host.setPlugins([]);
  await until(() => colors(view) === 0, 'the words plain again', 3000);
  /** Set while the load waits on a slow plugin: the editor ends with the later list. */
  const slow = [{ name: 'slow', extensions: () => new Promise((resolve) => setTimeout(() => resolve([]), 300)) }];
  const late = await place(text, 'load="eager"', '', (h) => {
    h.plugins = slow;
    setTimeout(() => h.setPlugins(css), 50);
  });
  await until(() => colors(late.view) >= 2, 'the late language', 3000);
});

it('a problem is marked beside its line in the problem\'s color, a dot of 3:1 or more on the editor', async () => {
  const { host, view } = await place('a\nb');
  host.setProblems([{ from: 2, to: 3, severity: 'error', message: 'No.' }]);
  await until(() => view.dom.querySelector('.cm-lint-marker-error') !== null, 'the mark', 2000);
  const dot = getComputedStyle(view.dom.querySelector('.cm-lint-marker-error'));
  expect([dot.backgroundImage, parseFloat(dot.borderTopWidth) > 0], ON).to.deep.equal(['none', true]);
  expect(contrast(dot.borderTopColor, getComputedStyle(view.dom).backgroundColor), ON).to.be.at.least(3);
  expect(view.contentDOM.getAttribute('aria-invalid'), ON).to.equal('true');
});

/** The relative luminance of a color as the canvas paints it, so every way a color is written is read. */
const luminance = (color) => {
  const pen = document.createElement('canvas').getContext('2d');
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

it('the text, the line numbers and every colored word are 4.5:1 on the editor, in light and in dark, and the caret 3:1', async () => {
  expect(Math.round(contrast('black', 'white')), 'CONTROL: black on white').to.equal(21);
  for (const scheme of ['light', 'dark']) {
    box.style.colorScheme = scheme;
    const { view } = await place('/* a note */\n@media (x) { .card { color: "x"; inline-size: 12px } }', '', '', (host) => {
      host.plugins = [{ name: 'css', extensions: async () => (await import('@codemirror/lang-css')).css() }];
    });
    await until(() => view.contentDOM.querySelectorAll('.cm-line span').length >= 4, 'the colored words', 3000);
    const back = getComputedStyle(view.dom).backgroundColor;
    expect(luminance(back) < 0.2, `${ON}: CONTROL: ${scheme} is ${scheme}`).to.equal(scheme === 'dark');
    for (const node of [view.dom, view.dom.querySelector('.cm-gutters'), ...view.contentDOM.querySelectorAll('.cm-line span')])
      expect(contrast(getComputedStyle(node).color, back), `${ON}: ${scheme} ${node.className} ${node.textContent.slice(0, 20)}`).to.be.at.least(4.5);
    const { caretColor, color } = getComputedStyle(view.contentDOM);
    expect(contrast(caretColor === 'auto' ? color : caretColor, back), `${ON}: ${scheme} caret`).to.be.at.least(3);
  }
});

it('problems set before the editor is there are marked once it is', async () => {
  const { view } = await place('abcd', '', '', (host) => host.setProblems([{ from: 1, to: 3, severity: 'error', message: 'No.' }]));
  await until(() => view.contentDOM.querySelector('.cm-lintRange-error') !== null, 'the mark', 2000);
  expect(view.contentDOM.querySelector('.cm-lintRange-error').textContent, ON).to.equal('bc');
});

it('with 10,000 lines it draws only what is near, and a typed letter is in the textarea at its place', async () => {
  const text = Array.from({ length: 10000 }, (_, i) => `line ${i}`).join('\n');
  const { field, view } = await place(text);
  expect(view.contentDOM.querySelectorAll('.cm-line').length, `${ON}: lines drawn`).to.be.within(1, 500);
  view.focus();
  view.dispatch({ selection: { anchor: 4 } });
  await sendKeys({ type: 'x' });
  expect([field.value.length, field.value.slice(0, 6)], ON).to.deep.equal([text.length + 1, 'linex ']);
});

it('the unseen textarea of a long text is not laid out at a letter (Chromium; CONTROL: the same one laid out costs more than twice that)', async function () {
  this.timeout(20000);
  if (!ON.startsWith('Chromium')) this.skip();
  const { field, view } = await place(Array.from({ length: 10000 }, (_, i) => `line ${i} of some words`).join('\n'));
  const cost = () => {
    const begun = performance.now();
    for (let i = 0; i < 10; i++) {
      view.dispatch({ changes: { from: 0, insert: 'x' } });
      field.getBoundingClientRect();
    }
    return performance.now() - begun;
  };
  cost();
  const unseen = cost();
  field.style.contentVisibility = 'visible';
  cost();
  expect(cost() > 2 * unseen, `${ON}: ${unseen} ms for ten letters`).to.equal(true);
});

it('a script writes while the editor has focus: the next key keeps both, and undo takes one back at a time', async () => {
  const { field, view } = await place('one two');
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  view.focus();
  view.dispatch({ selection: { anchor: 0 } });
  field.value = 'one two three';
  await sendKeys({ press: 'X' });
  await until(() => view.state.doc.toString() === 'Xone two three', 'both', 3000);
  expect([field.value, inputs, view.state.selection.main.from], ON).to.deep.equal(['Xone two three', 1, 1]);
  await sendKeys({ press: `${MOD}+z` });
  expect(field.value, `${ON}: the script's goes`).to.equal('Xone two');
  await sendKeys({ press: `${MOD}+z` });
  expect(field.value, `${ON}: then the letter`).to.equal('one two');
});

it('odd files are left as the textarea holds them, opened, after a letter, and after a script\'s write and a letter', async function () {
  this.timeout(30000);
  let read = 0;
  for (const [name, text] of Object.entries(ODD)) {
    const { field, view } = await place(text);
    const held = field.value;
    expect(view.state.doc.toString() === held, `${ON}, ${name}: opened`).to.equal(true);
    const type = (at, insert) => view.dispatch({ changes: { from: at, insert }, userEvent: 'input.type' });
    type(held.length, 'X');
    expect(field.value === `${held}X`, `${ON}, ${name}: a letter`).to.equal(true);
    field.value = `${text}X by the page`;
    type(0, 'Y');
    await Promise.resolve();
    expect([field.value, view.state.doc.toString()].every((each) => each === `Y${held}X by the page`), `${ON}, ${name}: a script and a letter`).to.equal(true);
    read++;
  }
  expect(read, `${ON}: CONTROL`).to.equal(39);
});

/** A same-origin frame's document is another window's, as a pop-out's is. */
const elsewhere = async (host) => {
  const frame = box.appendChild(document.createElement('iframe'));
  frame.contentDocument.body.append(host);
  expect(host.ownerDocument === frame.contentDocument, 'CONTROL: it moved').to.equal(true);
};

it('moved to another window, undo goes on there', readTwice(async () => {
  const { host, field, view } = await place('one');
  view.focus();
  view.dispatch({ selection: { anchor: 3 } });
  /** Letters half a second apart are two steps of CodeMirror's undo. */
  const inputs = heard('" two" typed', 500, [[view.contentDOM, 'keydown']]);
  await sendKeys({ type: ' two' });
  inputs.check(4);
  expect(field.value, `${ON}: CONTROL`).to.equal('one two');
  await elsewhere(host);
  let there;
  await until(() => {
    /** False until the element serves its textarea there. */
    void host.ready();
    there = EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
    return there !== null && there !== view;
  }, 'the editor there', 5000);
  expect(there.state.doc.toString(), ON).to.equal('one two');
  undo(there);
  expect(field.value, ON).to.equal('one');
  /** Before its frame goes: Chromium tells of a ResizeObserver loop at each frame while CodeMirror's observes an element in one that is gone. */
  host.remove();
}, () => box.replaceChildren()));

it('selection, select and reveal: a place far down is brought into view, and the focus stays where it was', async () => {
  const lines = Array.from({ length: 400 }, (_, i) => `line ${i}`);
  const text = lines.join('\n');
  const { host, field, view } = await place(text, '', 'style="block-size: 120px"');
  view.dom.style.blockSize = '120px';
  const after = document.querySelector('#after');
  after.focus();
  const seen = (at) => {
    const box = view.coordsAtPos(at);
    const { top, bottom } = view.scrollDOM.getBoundingClientRect();
    return box !== null && box.top >= top - 1 && box.bottom <= bottom + 1;
  };
  const far = text.indexOf('line 300');
  /** A value from a script puts a textarea's caret at its end, and the editor takes the caret with the text. */
  expect([host.selection, seen(far)], `${ON}: CONTROL`).to.deep.equal([{ from: text.length, to: text.length }, false]);
  expect(host.select(far, far + 8), ON).to.equal(true);
  await until(() => seen(far), 'the selected line in view', 3000);
  expect(host.selection, ON).to.deep.equal({ from: far, to: far + 8 });
  expect(host.reveal(0), ON).to.equal(true);
  await until(() => seen(0), 'the first line in view', 3000);
  expect([host.selection, document.activeElement === after], ON).to.deep.equal([{ from: far, to: far + 8 }, true]);
  /** Counted in what the page wrote a moment ago. */
  field.value = `new\n${text}`;
  expect(host.select(0, 3), ON).to.equal(true);
  expect(view.state.sliceDoc(host.selection.from, host.selection.to), ON).to.equal('new');
});

it("in the page's own input listener, a value written and the selection read after it: the final text, and one input a key", async () => {
  const { host, field, view } = await place('ab');
  const asked = [];
  field.addEventListener('input', () => {
    field.value = field.value.toUpperCase();
    asked.push(host.selection.from);
  });
  view.focus();
  view.dispatch({ selection: { anchor: 1 } });
  await sendKeys({ press: 'x' });
  await sendKeys({ press: 'y' });
  await until(() => view.state.doc.toString() === 'AXYB', 'the final text', 3000);
  expect([field.value, asked, host.selection], ON).to.deep.equal(['AXYB', [2, 3], { from: 3, to: 3 }]);
});

it('find: Ctrl or Cmd with F opens the panel, typing there is told to nobody, Enter goes to a match, and Escape gives the focus back', async () => {
  const { search } = await import('../../packages/components/code-editor/dist/development/vera-code-editor-search.js');
  const { host, field, view } = await place('one two one', '', '', (each) => {
    each.plugins = [{ name: 'search', extensions: () => search() }];
  });
  const heard = [];
  for (const type of ['input', 'change']) field.form.addEventListener(type, () => heard.push(type));
  view.focus();
  view.dispatch({ selection: { anchor: 4 } });
  await sendKeys({ press: `${MOD}+f` });
  const input = host.querySelector('.cm-search [name="search"]');
  expect(document.activeElement === input, `${ON}: the focus is in the panel`).to.equal(true);
  await sendKeys({ type: 'one' });
  await sendKeys({ press: 'Enter' });
  expect([view.state.selection.main.from, view.state.selection.main.to], ON).to.deep.equal([8, 11]);
  const found = getComputedStyle(host.querySelector('.cm-searchMatch-selected'));
  expect([found.outlineStyle, found.outlineWidth], `${ON}: our look, over CodeMirror's`).to.deep.equal(['solid', '2px']);
  await sendKeys({ press: 'Escape' });
  expect([host.querySelector('.cm-search'), view.hasFocus, heard], ON).to.deep.equal([null, true, []]);
  await sendKeys({ type: '1' });
  expect([field.value, heard], `${ON}: CONTROL`).to.deep.equal(['one two 1', ['input']]);
});

it('receive while the user types: both are kept, the caret stays at the typed word, and one changed line is handed back', async () => {
  const base = 'one\ntwo\nthree';
  const { host, field, view } = await place(base);
  view.focus();
  view.dispatch({ selection: { anchor: 3 } });
  await sendKeys({ type: ' typed' });
  expect(await host.receive('one\nTWO\nthree and more', { from: base }), ON).to.deep.equal({ taken: true });
  await sendKeys({ type: '!' });
  expect(field.value, ON).to.equal('one typed!\nTWO\nthree and more');
  const answer = await host.receive('ONE\ntwo\nthree', { from: base });
  expect([answer.taken, answer.clashes[0], field.value], ON).to.deep.equal([false, { from: 0, to: 10 }, 'one typed!\nTWO\nthree and more']);
});

it('marks: a wavy line under a misspelling, its note at a press, and its button tells the page, which writes over the words', async () => {
  const { marks, marksOf, replaceMark, setMarks } = await import('../../packages/components/code-editor/dist/development/vera-code-editor-marks.js');
  const { host, field, view } = await place('one tow three', '', '', (each) => {
    each.plugins = [{ name: 'marks', extensions: () => marks() }];
  });
  const heard = [];
  host.addEventListener('markaction', ({ detail }) => {
    heard.push([detail.source, detail.mark.id, detail.action]);
    replaceMark(host, detail.source, detail.mark.id, 'two');
  });
  view.focus();
  setMarks(host, 'spelling', [{ id: '1', from: 4, to: 7, kind: 'spelling', note: 'Did you mean "two"?', actions: [{ name: 'fix', label: 'Use it' }] }]);
  const word = host.querySelector('[data-vera-part="mark"]');
  const { textDecorationStyle, textDecorationLine } = getComputedStyle(word);
  expect([word.textContent, textDecorationLine, textDecorationStyle], ON).to.deep.equal(['tow', 'underline', 'wavy']);
  const { left, top, width, height } = word.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
  await until(() => host.querySelector('[data-vera-part="mark-note"] button') !== null, `${ON}: the note`, 2000);
  await sendKeys({ press: `${MOD}+.` });
  expect(document.activeElement.textContent, `${ON}: by key to its button`).to.equal('Use it');
  await sendKeys({ press: 'Enter' });
  expect([heard, field.value, marksOf(host, 'spelling'), view.hasFocus], ON).to.deep.equal([[['spelling', '1', 'fix']], 'one two three', [], true]);
});

it('marks: typing in front of one with real keys keeps it on its words, and F8 goes to it', async () => {
  const { marks, marksOf, setMarks } = await import('../../packages/components/code-editor/dist/development/vera-code-editor-marks.js');
  const { host, view } = await place('one two', '', '', (each) => {
    each.plugins = [{ name: 'marks', extensions: () => marks() }];
  });
  view.focus();
  view.dispatch({ selection: { anchor: 0 } });
  setMarks(host, 'comments', [{ id: 'c', from: 4, to: 7, kind: 'comment', note: 'Why two?' }]);
  await sendKeys({ type: 'and ' });
  expect(marksOf(host, 'comments').map(({ from, to }) => [from, to]), ON).to.deep.equal([[8, 11]]);
  await sendKeys({ press: 'F8' });
  expect([view.state.selection.main.from, view.state.selection.main.to], ON).to.deep.equal([8, 11]);
  await until(() => host.querySelector('[data-vera-part="mark-note"]')?.textContent === 'Why two?', `${ON}: the note`, 2000);
});

it('suggestions: what would go is struck through and what would come is underlined, with its line breaks, both easy to read, and the value has neither', async () => {
  const { setSuggestions, suggestions } = await import('../../packages/components/code-editor/dist/development/vera-code-editor-suggestions.js');
  const { host, field } = await place('one two three', '', '', (each) => {
    each.plugins = [{ name: 'suggestions', extensions: () => suggestions() }];
  });
  setSuggestions(host, [{ id: 'a', from: 4, to: 7, insert: 'too\n  many' }]);
  const removed = host.querySelector('[data-vera-part="suggestion-removed"]');
  const added = host.querySelector('[data-vera-part="suggestion-added"]');
  const lines = [removed, added].map((each) => [each.textContent, getComputedStyle(each).textDecorationLine]);
  expect(lines, ON).to.deep.equal([['two', 'line-through'], ['too\n  many', 'underline']]);
  expect(added.getBoundingClientRect().height > removed.getBoundingClientRect().height * 1.5, `${ON}: two lines`).to.equal(true);
  for (const part of [removed, added]) {
    const [red, green, blue] = getComputedStyle(part).color.match(/[\d.]+/g).map((each) => (each / 255 <= 0.04045 ? each / 255 / 12.92 : ((each / 255 + 0.055) / 1.055) ** 2.4));
    expect(1.05 / (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05), `${ON}: on white`).to.be.at.least(4.5);
  }
  expect(field.value, ON).to.equal('one two three');
});

it('suggestions: F7 goes to one and opens its note, a press on Accept writes it, and undo brings both back', async () => {
  const { setSuggestions, suggestions, suggestionsOf } = await import('../../packages/components/code-editor/dist/development/vera-code-editor-suggestions.js');
  const { host, field, view } = await place('one two three', '', '', (each) => {
    each.plugins = [{ name: 'suggestions', extensions: () => suggestions() }];
  });
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  view.focus();
  view.dispatch({ selection: { anchor: 0 } });
  setSuggestions(host, [{ id: 'a', from: 4, to: 7, insert: 'too', by: 'Ann', note: 'Spelling' }]);
  await sendKeys({ press: 'F7' });
  expect([view.state.selection.main.from, view.state.selection.main.to], ON).to.deep.equal([4, 7]);
  /** Placed by CodeMirror a frame after it is there. */
  const button = () => host.querySelector('[data-vera-part="suggestion-note"] button');
  await until(() => button()?.getBoundingClientRect().top > 0, `${ON}: the note`, 2000);
  expect(button().parentElement.textContent, ON).to.equal('AnnSpellingAcceptRefuse');
  const { left, top, width, height } = button().getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
  expect([field.value, inputs, suggestionsOf(host), button(), view.hasFocus], ON).to.deep.equal(['one too three', 1, [], null, true]);
  undo(view);
  expect([field.value, suggestionsOf(host).length], ON).to.deep.equal(['one two three', 1]);
});

it('suggestions: a press beside words that would come, or on them, puts the caret at their place, and a letter typed there is in the text (CONTROL: one far from them)', async () => {
  const { setSuggestions, suggestions, suggestionsOf } = await import('../../packages/components/code-editor/dist/development/vera-code-editor-suggestions.js');
  for (const [where, caret] of [['before', 3], ['on', 3], ['after', 3], ['end', 7]]) {
    const { host, field, view } = await place('one two', '', '', (each) => {
      each.plugins = [{ name: 'suggestions', extensions: () => suggestions() }];
    });
    setSuggestions(host, [{ id: 'a', from: 3, to: 3, insert: ' and' }]);
    const { left, right, top, height } = host.querySelector('[data-vera-part="suggestion-added"]').getBoundingClientRect();
    const x = { before: left - 2, on: (left + right) / 2, after: right + 2, end: view.coordsAtPos(7).left + 20 }[where];
    await sendMouse({ type: 'click', position: [Math.round(x), Math.round(top + height / 2)] });
    expect([view.state.selection.main.head, view.hasFocus], `${ON}: ${where}`).to.deep.equal([caret, true]);
    await sendKeys({ type: '!' });
    expect([field.value, suggestionsOf(host).map(({ from }) => from)], `${ON}: ${where}`).to.deep.equal([caret === 3 ? 'one! two' : 'one two!', [3]]);
  }
});
