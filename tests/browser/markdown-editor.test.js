/**
 * **<vera-markdown-editor> in the three engines: what jsdom cannot answer.** Where focus is after a press, the keys, undo, the selection
 * followed by `aria-pressed`, paste, files, a required field and what stays of the textarea. What each command makes of a text is
 * `tests/markdown-editor-commands.test.mjs`'s and `tests/markdown-editor-emphasis.test.mjs`'s.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/markdown-editor/dist/development/vera-markdown-editor.js';
import { ON } from './engine.js';
import { heard, readTwice } from './late-runner.js';
import { ODD } from './odd-texts.js';
import { until } from './until.js';

const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';
const BUTTONS = '<button data-format="bold" aria-pressed="false">B</button><button data-format="heading" value="3" aria-pressed="mixed">H</button><button data-format="nothing" id="unknown">?</button>';
const press = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
};

let box;
let submits;
/** The editor in a form, with `text` in the textarea. */
const place = async (text = '', attributes = '', more = '', before = () => {}) => {
  box.innerHTML = `<form><vera-markdown-editor ${attributes}>${BUTTONS}<textarea aria-label="Text" rows="6" cols="40" ${more}></textarea></vera-markdown-editor><button type="button" id="after">After</button></form>`;
  const host = box.querySelector('vera-markdown-editor');
  const field = host.querySelector('textarea');
  field.value = text;
  before(host);
  expect(await ready(host), `${ON}: the live editor is there`).to.equal(true);
  return { host, field, view: viewOf(host), bold: host.querySelector('[data-format="bold"]'), heading: host.querySelector('[data-format="heading"]') };
};
/** By the element's own method, which answers false until the element serves its textarea. */
const ready = async (host) => {
  await until(() => customElements.get('vera-markdown-editor') && typeof host.ready === 'function', 'the element', 3000);
  const until3 = performance.now() + 3000;
  let there = await host.ready();
  while (!there && performance.now() < until3) {
    await new Promise((resolve) => setTimeout(resolve, 20));
    there = await host.ready();
  }
  return there;
};
/** The live view, by CodeMirror's own finder: the element does not hand it out. */
const viewOf = (host) => EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
const select = (view, from, to = from) => {
  view.focus();
  view.dispatch({ selection: { anchor: from, head: to } });
};
/** A text from the page's script: the editor takes it in as it is focused. */
const write = (view, field, text) => {
  view.contentDOM.blur();
  field.value = text;
  view.focus();
};
/** The textarea's text, which is the form's, and the editor's selection. */
const at = ({ field, view }) => [field.value, view.state.selection.main.from, view.state.selection.main.to];

beforeEach(() => {
  submits = 0;
  box = document.body.appendChild(document.createElement('div'));
  box.addEventListener('submit', (event) => {
    event.preventDefault();
    submits++;
  });
});
afterEach(() => box.remove());

it('a press on a button formats the selected words, keeps focus and the selection, tells the page once, and submits nothing; a second takes it off', async () => {
  const one = await place('one two');
  let inputs = 0;
  one.field.addEventListener('input', () => inputs++);
  select(one.view, 4, 7);
  await press(one.bold);
  expect(at(one), ON).to.deep.equal(['one **two**', 6, 9]);
  expect([one.view.hasFocus, inputs, submits], ON).to.deep.equal([true, 1, 0]);
  await press(one.bold);
  expect(at(one), `${ON}: again`).to.deep.equal(['one two', 4, 7]);
});

it('a press while focus is elsewhere, by mouse or by key, formats the last selection and brings focus to the editor', async () => {
  for (const how of ['mouse', 'key']) {
    const one = await place('one two');
    select(one.view, 0, 3);
    if (how === 'mouse') {
      box.querySelector('#after').focus();
      await press(one.bold);
    } else {
      one.bold.focus();
      await sendKeys({ press: 'Enter' });
    }
    expect([...at(one), one.view.hasFocus, submits], `${ON}: ${how}`).to.deep.equal(['**one** two', 2, 5, true, 0]);
  }
});

it('a press before the editor is there waits for it, is one press however often, and two buttons go in order (CONTROL: it was not there)', async () => {
  box.innerHTML = `<vera-markdown-editor>${BUTTONS}<textarea aria-label="Text">one</textarea></vera-markdown-editor>`;
  const host = box.querySelector('vera-markdown-editor');
  const field = host.querySelector('textarea');
  await until(() => typeof host.ready === 'function', 'the element', 3000);
  /** The buttons listen from two frames on, clear of the first paint: no hand presses sooner. */
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const bold = host.querySelector('[data-format="bold"]');
  field.setSelectionRange(0, 3);
  expect(host.querySelector('[data-vera-part="editor"]'), `${ON}: CONTROL`).to.equal(null);
  /** Once the element listens, which a click is not told of: the last one counts. */
  const order = [];
  host.addEventListener('beforeformat', (event) => order.push(event.detail.name));
  bold.click();
  bold.click();
  host.querySelector('[data-format="heading"]').click();
  expect(await ready(host), ON).to.equal(true);
  await until(() => order.length > 1, `${ON}: the presses`, 3000);
  expect([order, field.value], ON).to.deep.equal([['bold', 'heading'], '### **one**']);
});

it('undo takes a command back in one step, the typing before it stays (CONTROL: the command was there)', async () => {
  const one = await place('');
  one.view.focus();
  await sendKeys({ type: 'one two' });
  select(one.view, 0, 7);
  one.host.format('bullets');
  expect(one.field.value, `${ON}: CONTROL`).to.equal('- one two');
  undo(one.view);
  expect(one.field.value, ON).to.equal('one two');
  select(one.view, 0, 3);
  one.host.format('bold');
  await sendKeys({ press: `${MOD}+z` });
  expect(one.field.value, `${ON}: by key`).to.equal('one two');
});

it('Mod+B formats; Enter starts the next item and ends an empty one; Shift+Enter is a line break', async () => {
  const one = await place('- one');
  const { field, view } = one;
  select(view, 2, 5);
  await sendKeys({ press: `${MOD}+b` });
  expect(field.value, ON).to.equal('- **one**');
  write(view, field, '- one');
  select(view, 5);
  await sendKeys({ press: 'Enter' });
  await sendKeys({ type: 'two' });
  expect(field.value, ON).to.equal('- one\n- two');
  await sendKeys({ press: 'Shift+Enter' });
  expect(field.value, `${ON}: Shift`).to.equal('- one\n- two\n');
  write(view, field, '- one\n- ');
  select(view, 8);
  await sendKeys({ press: 'Enter' });
  /** With the empty line that makes what is written next a paragraph of its own. */
  expect(field.value, `${ON}: an empty one`).to.equal('- one\n\n');
});

/** CodeMirror lets Tab go for 2 s after Escape by itself; the element's own promise has no clock, so it is read after that. */
const LATER = 'later';
const pressed = async (key) => (key === LATER ? new Promise((resolve) => setTimeout(resolve, 2100)) : sendKeys({ press: key }));

it('Tab leaves; with tab-indents it indents in a list, and leaves after Escape, however late, or outside one (CONTROL: each way)', async function () {
  this.timeout(10000);
  for (const [attributes, text, keys, want] of [
    ['', '- one', ['Tab'], ['- one', true]],
    ['tab-indents', '- one', ['Tab'], ['  - one', false]],
    ['tab-indents', '- one', ['Escape', 'Tab'], ['- one', true]],
    ['tab-indents', '- one', ['Escape', LATER, 'Tab'], ['- one', true]],
    ['tab-indents', 'one', ['Tab'], ['one', true]],
  ]) {
    const { field, view } = await place(text, attributes);
    select(view, text.length);
    for (const key of keys) await pressed(key);
    expect([field.value, !view.hasFocus], `${ON}: ${attributes} ${text} ${keys}`).to.deep.equal(want);
    expect(document.activeElement === field, `${ON}: the unseen textarea is no stop`).to.equal(false);
  }
});

it('a key of an input method starts no item (CONTROL: the same event outside one does)', async () => {
  const { field, view } = await place('- one');
  select(view, 5);
  const enter = (more) => view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true, ...more }));
  enter({ isComposing: true });
  expect(field.value.includes('- one\n- '), `${ON}: composing`).to.equal(false);
  write(view, field, '- one');
  select(view, 5);
  enter({});
  expect(field.value, `${ON}: CONTROL`).to.equal('- one\n- ');
});

it('aria-pressed follows the caret, and the page has its own back when the element goes', async () => {
  const { host, view, bold, heading } = await place('### **one** two');
  const now = () => [bold, heading].map((button) => button.getAttribute('aria-pressed')).join();
  select(view, 7);
  await until(() => now() === 'true,true', `${ON}: in both`, 2000);
  select(view, 14);
  await until(() => now() === 'false,true', `${ON}: out of bold`, 2000);
  expect(host.querySelector('#unknown').hasAttribute('aria-pressed'), `${ON}: none where the author wrote none`).to.equal(false);
  host.remove();
  await until(() => now() === 'false,mixed', `${ON}: given back`, 2000);
});

it('a canceled beforeformat, a read-only or disabled textarea and a full one change nothing (CONTROL: a plain one does)', async () => {
  for (const [more, cancel, want] of [['', false, '**one**'], ['', true, 'one'], ['readonly', false, 'one'], ['disabled', false, 'one'], ['maxlength', false, 'one']]) {
    box.replaceChildren();
    const { host, field, view } = await place('one');
    if (more === 'maxlength') field.maxLength = 5;
    else if (more !== '') field.toggleAttribute(more, true);
    /** Its attributes are read again a microtask after they change. */
    await new Promise((resolve) => setTimeout(resolve, 0));
    const seen = [];
    host.addEventListener('beforeformat', (event) => {
      seen.push([event.detail.name, event.detail.value]);
      if (cancel) event.preventDefault();
    });
    view.dispatch({ selection: { anchor: 0, head: 3 } });
    expect(host.format('bold'), `${ON}: ${more} ${cancel}`).to.equal(want !== 'one');
    expect(field.value, `${ON}: ${more} ${cancel}`).to.equal(want);
    expect(seen.length, `${ON}: ${more} ${cancel}`).to.equal(more === 'readonly' || more === 'disabled' ? 0 : 1);
  }
});

it('insert() and format() write nothing in a fieldset that was just disabled (CONTROL: before it they do)', async () => {
  const { host, field } = await place('one');
  const set = document.createElement('fieldset');
  box.querySelector('form').append(set);
  set.append(host);
  expect(await ready(host), ON).to.equal(true);
  expect([host.insert('a', 0), field.value], `${ON}: CONTROL`).to.deep.equal([true, 'aone']);
  /** In the same task: nothing has told the editor yet. */
  set.disabled = true;
  expect([host.insert('b', 0), host.format('heading'), field.value], ON).to.deep.equal([false, false, 'aone']);
});

it('a shortcut is found by its place where the layout has another letter, and never with AltGr (CONTROL: a letter no key has)', async () => {
  const { field, view } = await place('one');
  const send = (more) => {
    write(view, field, 'one');
    select(view, 0, 3);
    const mod = MOD === 'Meta' ? { metaKey: true } : { ctrlKey: true };
    view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { ...mod, bubbles: true, cancelable: true, ...more }));
    return field.value;
  };
  expect([send({ key: 'и', code: 'KeyB' }), send({ key: 'и', code: 'KeyQ' }), send({ key: 'b', code: 'KeyB', altKey: true })], ON).to.deep.equal(['**one**', 'one', 'one']);
});

it('Ctrl+Alt with a digit makes a heading of that level, with 0 plain text, and a plugin\'s key has a value; a sign that AltGr types is typed (CONTROL: the digit alone)', async () => {
  const made = await place('Title', '', '', (host) => (host.plugins = [{ name: 'own', keys: { 'Mod-Alt-t': 'table 3' } }]));
  const { view, field } = made;
  const apple = MOD === 'Meta';
  select(view, 2);
  const key = (init) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ctrlKey: !apple, metaKey: apple, altKey: true, ...init });
    view.contentDOM.dispatchEvent(event);
    return event.defaultPrevented;
  };
  /** Option makes another sign of each key there. */
  const digit = (n) => key({ key: apple ? '¡' : String(n), code: `Digit${n}` });
  expect([digit(3), field.value], ON).to.deep.equal([true, '### Title']);
  expect([digit(1), field.value], ON).to.deep.equal([true, '# Title']);
  expect([digit(0), field.value], ON).to.deep.equal([true, 'Title']);
  if (!apple) {
    expect([key({ key: '²', code: 'Digit2' }), field.value], `${ON}: AltGr's sign`).to.deep.equal([false, 'Title']);
    expect([key({ key: '2', code: 'Digit2', modifierAltGraph: true }), field.value], `${ON}: AltGr itself`).to.deep.equal([false, 'Title']);
  }
  expect([key({ key: '2', code: 'Digit2', ctrlKey: false, metaKey: false, altKey: false }), field.value], 'CONTROL').to.deep.equal([false, 'Title']);
  expect(key({ key: apple ? '†' : 't', code: 'KeyT' }), `${ON}: a plugin's`).to.equal(true);
  expect(field.value.includes('| --- | --- | --- |'), `${ON}: a table of three columns`).to.equal(true);
});

it('an address pasted over words is their link, pasted files are offered, and a plugin goes first', async () => {
  const { host, field, view } = await place('one two');
  const paste = (fill) => {
    const clipboardData = new DataTransfer();
    fill(clipboardData);
    const event = new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true });
    /** An engine may make the event with no data of ours. */
    if (event.clipboardData?.types.length !== clipboardData.types.length) Object.defineProperty(event, 'clipboardData', { value: clipboardData });
    return !view.contentDOM.dispatchEvent(event);
  };
  select(view, 4, 7);
  expect([paste((data) => data.setData('text/plain', 'https://a.b/c')), field.value], ON).to.deep.equal([true, 'one [two](https://a.b/c)']);
  for (const more of [{}, { altKey: true }]) {
    write(view, field, 'one');
    select(view, 0, 3);
    view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'V', code: 'KeyV', shiftKey: true, metaKey: MOD === 'Meta', ctrlKey: MOD !== 'Meta', bubbles: true, cancelable: true, ...more }));
    paste((data) => data.setData('text/plain', 'https://a.b/c'));
    expect(field.value, `${ON}: asked for as text ${JSON.stringify(more)}`).to.equal('https://a.b/c');
  }
  write(view, field, 'one two');
  const offered = [];
  host.addEventListener('beforefiles', (event) => {
    offered.push(event.detail.files.length, event.detail.at);
    event.preventDefault();
    host.insert('![](x)', 0);
  });
  select(view, 3);
  expect(paste((data) => data.items.add(new File(['x'], 'x.png', { type: 'image/png' }))), `${ON}: files taken`).to.equal(true);
  expect([offered, field.value.slice(0, 9)], ON).to.deep.equal([[1, 3], '![](x)one']);
  host.plugins = [{ name: 'p', commands: { up: ({ text, from, to }) => ({ from, to, insert: text.slice(from, to).toUpperCase(), select: [from, to] }) }, keys: { 'Mod-Shift-u': 'up' }, paste: (data, state) => ({ ...state, insert: 'P', select: [1, 1] }) }];
  write(view, field, 'one');
  select(view, 0, 3);
  expect([host.format('up'), field.value], `${ON}: a plugin's command`).to.deep.equal([true, 'ONE']);
  expect([paste((data) => data.setData('text/plain', 'https://a.b')), field.value], `${ON}: a plugin's paste`).to.deep.equal([true, 'P']);
});

it('a plugin\'s key may be a named one, and Shift with Mod and Z redoes on every platform (CONTROL: Mod and Z undoes)', async () => {
  const made = await place('- [ ] One', '', '', (host) => (host.plugins = [{ name: 'own', keys: { 'Mod-Enter': 'tick' } }]));
  select(made.view, 9);
  await sendKeys({ press: `${MOD}+Enter` });
  expect(made.field.value, `${ON}: the command, and no empty line`).to.equal('- [x] One');
  await sendKeys({ press: `${MOD}+KeyZ` });
  expect(made.field.value, `${ON}: CONTROL`).to.equal('- [ ] One');
  await sendKeys({ press: `${MOD}+Shift+KeyZ` });
  expect(made.field.value, `${ON}: redone`).to.equal('- [x] One');
});

it('the words look like what they are with no rule of the page\'s, a rule at zero weight wins, and data-vera-look="none" leaves it out (CONTROL: a plain word)', async () => {
  const text = 'plain **bold** *it* ~~off~~ `code`\n\n# One\n\n###### Six';
  const looks = ({ host }) => {
    const of = (part, name) => getComputedStyle(host.querySelector(`.cm-content [data-vera-part="${part}"]`))[name];
    return [of('bold', 'fontWeight'), of('italic', 'fontStyle'), of('strike', 'textDecorationLine'), of('code', 'backgroundColor') !== 'rgba(0, 0, 0, 0)', of('heading-1', 'fontWeight'), parseFloat(of('heading-1', 'fontSize')) > parseFloat(of('heading-6', 'fontSize'))];
  };
  const made = await place(text);
  expect(getComputedStyle(made.host.querySelector('.cm-line')).fontWeight, 'CONTROL').to.equal('400');
  expect(looks(made), ON).to.deep.equal(['700', 'italic', 'line-through', true, '700', true]);
  const own = document.head.appendChild(document.createElement('style'));
  own.textContent = ':where([data-vera-part="bold"]) { font-weight: 500 } [data-vera-part="editor"] .cm-content { font-family: serif }';
  const bold = looks(made)[0];
  const fonts = ['.cm-line', '[data-vera-part="code"]'].map((one) => getComputedStyle(made.host.querySelector(`.cm-content ${one}`)).fontFamily);
  own.remove();
  expect(fonts, `${ON}: a font of the page's for the text, and code's own`).to.deep.equal(['serif', 'monospace']);
  expect(bold, `${ON}: the page's own`).to.equal('500');
  expect(looks(await place(text, 'data-vera-look="none"')), ON).to.deep.equal(['400', 'normal', 'none', false, '400', false]);
});

it('linkCard: under the link the caret is in, in the top layer; Enter in its field changes the address, a press on its button unlinks, and focus comes back', async () => {
  const { linkCard } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-link-card.js');
  const { host, field, view } = await place('see [this](https://a.b/c "T") now', '', '', (editor) => {
    editor.plugins = [linkCard()];
    editor.insertAdjacentHTML('beforeend', '<div data-vera-part="link-card" style="display:flex" hidden><a data-vera-part="link-address"></a><input data-vera-part="link-input" aria-label="Address"><button type="button" data-format="link">Unlink</button></div>');
  });
  const card = host.querySelector('[data-vera-part="link-card"]');
  const input = card.querySelector('input');
  const isShown = () => card.matches(':popover-open') && card.getBoundingClientRect().height > 0;
  view.focus();
  host.select(0);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  expect([isShown(), getComputedStyle(card).display], `${ON}: CONTROL, the caret is in no link`).to.deep.equal([false, 'none']);
  host.select(6);
  await until(isShown, `${ON}: the card`, 3000);
  const link = view.coordsAtPos(4);
  const box = card.getBoundingClientRect();
  expect([Math.abs(box.top - link.bottom - 4) <= 1, input.value, card.querySelector('a').href], ON).to.deep.equal([true, 'https://a.b/c', 'https://a.b/c']);
  input.focus();
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  expect(isShown(), `${ON}: focus is in the card`).to.equal(true);
  input.value = 'https://a.b/d';
  let sent = 0;
  field.form.addEventListener('submit', (event) => (event.preventDefault(), sent++));
  await sendKeys({ press: 'Enter' });
  await until(() => field.value === 'see [this](https://a.b/d "T") now', `${ON}: the address`, 3000);
  expect([view.hasFocus, sent], ON).to.deep.equal([true, 0]);
  await until(isShown, `${ON}: the card, on the new address`, 3000);
  const button = card.querySelector('button').getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(button.left + button.width / 2), Math.round(button.top + button.height / 2)] });
  await until(() => field.value === 'see this now' && !isShown(), `${ON}: unlinked`, 3000);
  expect(view.hasFocus, ON).to.equal(true);
});

it('outline: a press on a heading brings it to the top of what is seen, with the caret on its line and focus in the editor; a section moves as one undo step', async () => {
  const { outline } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-outline.js');
  const nav = document.createElement('nav');
  document.body.prepend(nav);
  const text = `# One\n\n${'words\n\n'.repeat(60)}# Two\n\n${'more\n\n'.repeat(60)}`;
  const { host, field, view } = await place(text, '', '', (editor) => {
    editor.plugins = [outline(nav)];
    document.head.insertAdjacentHTML('beforeend', '<style id="low">[data-vera-part="editor"] { max-block-size: 200px }</style>');
  });
  try {
    const items = [...nav.querySelectorAll('[data-vera-part="outline-item"]')];
    expect(items.map(({ textContent }) => textContent), ON).to.deep.equal(['One', 'Two']);
    await press(items[1]);
    const at = text.indexOf('# Two');
    const above = () => view.coordsAtPos(at).top - view.scrollDOM.getBoundingClientRect().top;
    await until(() => above() >= 0 && above() < 40, () => `${ON}: at the top, and it is ${above()}`, 3000);
    expect([view.hasFocus, host.selection.from, items[1].getAttribute('aria-current')], ON).to.deep.equal([true, at, 'location']);
    expect(host.format('section-up'), ON).to.equal(true);
    expect([field.value.startsWith('# Two'), host.selection.from], ON).to.deep.equal([true, 0]);
    await until(() => nav.textContent === 'TwoOne', `${ON}: the list`, 3000);
    await sendKeys({ press: 'ControlOrMeta+z' });
    expect(field.value, ON).to.equal(text);
  } finally {
    document.querySelector('#low').remove();
    nav.remove();
  }
});

it('tables: a press on a button edits the table the caret is in, with focus and the caret in the cell, its buttons say what they can do, and one undo takes it back', async () => {
  const { tableTools } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-tables.js');
  const text = '| a | b |\n| --- | --- |\n| one | 2 |';
  const { host, field, view } = await place(text, '', '', (editor) => {
    editor.plugins = [tableTools()];
    editor.insertAdjacentHTML('afterbegin', '<button data-format="row-down" aria-disabled="true">Down</button><button data-format="row-after" aria-disabled="true">Row</button><button data-format="align-right" aria-pressed="false">Right</button>');
  });
  const [down, add, right] = host.querySelectorAll('button');
  select(view, text.indexOf('ne'));
  await until(() => add.getAttribute('aria-disabled') === 'false', `${ON}: it can add a row`, 3000);
  expect(down.getAttribute('aria-disabled'), `${ON}: the last row`).to.equal('true');
  await press(add);
  const more = `${text}\n|     |     |`;
  expect([field.value, host.selection.from, view.hasFocus], ON).to.deep.equal([more, text.length + 3, true]);
  expect(host.querySelector('[data-vera-part="table"]'), `${ON}: its text stays in sight`).to.equal(null);
  await sendKeys({ type: 'x' });
  expect(field.value, ON).to.equal(`${text}\n| x    |     |`);
  await press(right);
  await until(() => right.getAttribute('aria-pressed') === 'true', `${ON}: aligned`, 3000);
  expect(field.value.split('\n')[1], ON).to.equal('| --: | --- |');
  await sendKeys({ press: 'ControlOrMeta+z' });
  expect(field.value.split('\n')[1], `${ON}: one undo`).to.equal('| --- | --- |');
  await until(() => right.getAttribute('aria-pressed') === 'false', `${ON}: and its button`, 3000);
});

it('richPaste: formatting becomes Markdown, in one undo step, and runs nothing; plain words are the browser\'s own paste (CONTROL)', async () => {
  const { richPaste } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-paste.js');
  const made = await place('one ', '', '', (host) => (host.plugins = [richPaste()]));
  const { view, field } = made;
  const paste = (html, text) => {
    const data = new DataTransfer();
    data.setData('text/html', html);
    data.setData('text/plain', text);
    const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    /** Firefox makes the event with no data of ours. */
    if (event.clipboardData?.types.length !== data.types.length) Object.defineProperty(event, 'clipboardData', { value: data });
    view.contentDOM.dispatchEvent(event);
  };
  select(view, 4);
  window.pastedRan = false;
  paste('<img src="x" onerror="window.pastedRan = true"><b>bold</b> and <a href="https://a.b">a link</a>', 'bold and a link');
  expect(field.value, ON).to.equal('one **bold** and [a link](https://a.b)');
  paste('<ul><li>a</li><li>b</li></ul>', 'a b');
  expect(field.value, ON).to.equal('one **bold** and [a link](https://a.b)\n\n- a\n- b');
  undo(view);
  expect(field.value, ON).to.equal('one **bold** and [a link](https://a.b)');
  select(view, 0);
  paste('<p>plain *words*</p>', 'plain *words*');
  expect(field.value.startsWith('plain *words*'), `${ON}: CONTROL, ${field.value}`).to.equal(true);
  /** As long as a picture of the page's own needs to fail. */
  await new Promise((resolve) => Object.assign(new Image(), { onerror: resolve, src: 'x' }));
  expect(window.pastedRan, ON).to.equal(false);
  delete window.pastedRan;
});

it('richPaste keeps every word, whatever the fields and pictures of the page are called: a field stands in for the form\'s own property', async () => {
  const { richPaste } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-paste.js');
  const { view, field } = await place('', '', '', (host) => (host.plugins = [richPaste()]));
  const paste = (html) => {
    write(view, field, '');
    const data = new DataTransfer();
    data.setData('text/html', html);
    data.setData('text/plain', 'plain');
    const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    /** Firefox makes the event with no data of ours. */
    if (event.clipboardData?.types.length !== data.types.length) Object.defineProperty(event, 'clipboardData', { value: data });
    view.contentDOM.dispatchEvent(event);
    return field.value;
  };
  for (const names of [['given'], ['childNodes', 'childNodes'], ['childNodes'], ['tagName'], ['getAttribute'], ['closest']])
    expect(paste(`<p>a <b>b</b></p><form>${names.map((name) => `<input name="${name}">`).join('')}<p>inside</p></form><p>after</p>`), `${ON}: ${names}`).to.equal('a **b**\n\ninside\n\nafter');
  expect(paste('<p>a <b>b</b></p><img name="body"><p>after</p>'), `${ON}: a picture named body`).to.equal('a **b**\n\nafter');
});

it('a dropped file is kept from opening only with accepts-files, taken or not (CONTROL: without it the drag is not refused)', async () => {
  for (const accepts of [false, true]) {
    const { host, view } = await place('one', accepts ? 'accepts-files' : '');
    let offered = 0;
    host.addEventListener('beforefiles', (event) => {
      offered++;
      event.preventDefault();
    });
    const send = (type) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(['x'], 'x.png', { type: 'image/png' }));
      const event = new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true });
      if (event.dataTransfer === null) Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
      return !view.contentDOM.dispatchEvent(event);
    };
    const over = send('dragover');
    if (accepts) expect([over, send('drop'), offered], ON).to.deep.equal([true, true, 1]);
    else expect(offered, `${ON}: CONTROL`).to.equal(0);
  }
});

it('./pictures: a picture is drawn in its line at its size, a press selects its text and Backspace takes it out; one that cannot be loaded is its text', async () => {
  const { pictures } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-pictures.js');
  const PICTURE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='90'%3E%3C/svg%3E";
  const text = 'one ![b](/c) two\n\nsee ![](/gone)\n\nlast';
  const { host, field, view } = await place(text, '', '', (made) => {
    made.plugins = [pictures({ address: (written) => (written === '/c' ? PICTURE : 'data:image/png,no') })];
  });
  select(view, text.length);
  const drawn = () => [...host.querySelectorAll('[data-vera-part="picture"]')];
  await until(() => drawn()[0]?.firstChild.naturalHeight === 90 && drawn()[1]?.dataset.state === 'failed', `${ON}: one is loaded and one has failed`, 3000);
  expect(drawn()[1].textContent, ON).to.equal('![](/gone)');
  /** The view has measured the line: a place under it is where it is drawn. */
  await until(() => view.coordsAtPos(text.indexOf('see')).top >= drawn()[0].firstChild.getBoundingClientRect().bottom - 1, `${ON}: the line has its room`, 2000);
  await press(drawn()[0]);
  const { from, to } = view.state.selection.main;
  expect([text.slice(from, to), view.hasFocus, view.contentDOM.textContent.includes('![b](/c)')], `${ON}: pressed`).to.deep.equal(['![b](/c)', true, true]);
  await sendKeys({ press: 'Backspace' });
  expect([field.value.slice(0, 8), drawn().length], `${ON}: taken out`).to.deep.equal(['one  two', 1]);
});

it('./uploads: a file dropped on a word goes there, not to the caret, and is in the textarea once it is sent', async () => {
  const { uploads } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-uploads.js');
  let send;
  const { host, field, view } = await place('one two three', 'accepts-files', '', (made) => {
    made.plugins = [uploads({ upload: () => new Promise((resolve) => (send = resolve)) })];
  });
  select(view, 0);
  const { left, top, bottom } = view.coordsAtPos(8);
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(new File(['x'], 'x.png', { type: 'image/png' }));
  const event = new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true, clientX: left + 1, clientY: (top + bottom) / 2 });
  if (event.dataTransfer === null) Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
  view.contentDOM.dispatchEvent(event);
  const line = () => host.querySelector('[data-vera-part="upload"]');
  await until(() => line() !== null, `${ON}: it is on its way`, 2000);
  expect([event.defaultPrevented, field.value], ON).to.deep.equal([true, 'one two three']);
  expect(line().getBoundingClientRect().left >= left - 1, `${ON}: drawn where it was let go`).to.equal(true);
  send('/x');
  await until(() => line() === null, `${ON}: it is sent`, 2000);
  expect(at({ field, view }), ON).to.deep.equal(['one two ![x](/x) three', 0, 0]);
});

it('a required textarea is the form\'s: an empty one stops the submit with focus on it, and typing goes to the editor', async () => {
  const { host, field, view } = await place('', '', 'required');
  const form = host.closest('form');
  form.querySelector('#after').type = 'submit';
  await press(form.querySelector('#after'));
  expect([submits, document.activeElement === field], ON).to.deep.equal([0, true]);
  await sendKeys({ type: 'a' });
  expect([field.value, view.hasFocus, field.validity.valid], `${ON}: typed`).to.deep.equal(['a', true, true]);
  await press(form.querySelector('#after'));
  expect([submits, new FormData(form).get(field.name || 'x')], `${ON}: CONTROL`).to.deep.equal([1, null]);
});

it('the textarea takes the place and the label of nothing: the editor is there, named by its label, and the page does not jump', async () => {
  box.innerHTML = '<label for="t">Notes</label><vera-markdown-editor><textarea id="t" rows="6">one</textarea></vera-markdown-editor><p id="below">below</p>';
  const host = box.querySelector('vera-markdown-editor');
  const top = box.querySelector('#below').getBoundingClientRect().top;
  await until(() => typeof host.ready === 'function', 'the element', 3000);
  expect(await ready(host), ON).to.equal(true);
  const content = host.querySelector('[role="textbox"]');
  expect(content.getAttribute('aria-label'), ON).to.equal('Notes');
  expect(box.querySelector('#below').getBoundingClientRect().top, `${ON}: at most a line lower or higher`).to.be.closeTo(top, 24);
  await press(box.querySelector('label'));
  expect(document.activeElement === content, `${ON}: its label focuses the editor`).to.equal(true);
});

it('a textarea that comes late, or is swapped, is served; the old one is as it was (CONTROL: it was served)', async () => {
  const { host, field } = await place('one');
  expect(field.hasAttribute('aria-hidden'), `${ON}: CONTROL`).to.equal(true);
  const other = document.createElement('textarea');
  other.value = 'two';
  field.replaceWith(other);
  await until(() => !field.hasAttribute('aria-hidden'), `${ON}: given back`, 3000);
  expect(await ready(host), ON).to.equal(true);
  select(viewOf(host), 0, 3);
  host.format('bold');
  expect([other.value, field.value], ON).to.deep.equal(['**two**', 'one']);
});

it('works in a shadow root, and two editors on a page keep to their own', async () => {
  const one = await place('one');
  const root = box.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  root.innerHTML = `<vera-markdown-editor>${BUTTONS}<textarea aria-label="Text">two</textarea></vera-markdown-editor>`;
  const [host, field] = [root.querySelector('vera-markdown-editor'), root.querySelector('textarea')];
  expect(await ready(host), ON).to.equal(true);
  const view = viewOf(host);
  select(view, 0, 3);
  host.format('italic');
  await press(host.querySelector('[data-format="bold"]'));
  expect([field.value, one.field.value], ON).to.deep.equal(['***two***', 'one']);
});

it('development says it once where there is no textarea, and for a command there is none of (CONTROL: both named by code)', async () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    box.innerHTML = '<vera-markdown-editor><button data-format="nothing">?</button></vera-markdown-editor>';
    await until(() => said.length === 2, `${ON}: both`, 2000);
  } finally {
    console.warn = warn;
  }
  expect(said.map((text) => /markdown-editor-[a-z-]+/.exec(text)?.[0]).sort(), ON).to.deep.equal(['markdown-editor-no-textarea', 'markdown-editor-unknown-command']);
});

it('a table is drawn without the caret in it; a press in a cell, or the arrow keys, show its text, and leaving draws it again', async () => {
  const text = 'x\n| not one\n\n| a | b |\n| - | - |\n| 1 | two |\n\ny';
  const { host, field, view } = await place(text);
  const drawn = () => host.querySelector('[data-vera-part="table"]');
  expect(drawn() !== null, `${ON}: drawn`).to.equal(true);
  await press(drawn().querySelectorAll('td')[1]);
  await until(() => drawn() === null, 'its text', 1000);
  expect([view.hasFocus, view.state.selection.main.head], `${ON}: at the cell`).to.deep.equal([true, text.indexOf('two')]);
  for (const key of ['ArrowDown', 'ArrowDown']) await sendKeys({ press: key });
  await until(() => drawn() !== null, 'drawn again below it', 1000);
  select(view, 2);
  expect(drawn() !== null, `${ON}: CONTROL: drawn, the caret above`).to.equal(true);
  for (const key of ['ArrowDown', 'ArrowDown']) await sendKeys({ press: key });
  await until(() => drawn() === null, 'the caret goes in from above', 1000);
  view.contentDOM.blur();
  await until(() => drawn() !== null, 'drawn without focus', 1000);
  expect(field.value, ON).to.equal(text);
});

it('an Arabic line and an English one stand each at their own side, and the caret goes along each (CONTROL: with a dir all at one)', async () => {
  for (const [more, sides] of [['', ['left', 'right', 'left']], ['dir="rtl"', ['right', 'right', 'right']]]) {
    const { view } = await place('One line\n\u0645\u0631\u062d\u0628\u0627 \u0628\u0643\nTwo', '', more);
    const { left, right } = view.contentDOM.getBoundingClientRect();
    const sideOf = (line) => {
      const range = document.createRange();
      range.selectNodeContents(line);
      const words = range.getBoundingClientRect();
      return words.left - left < right - words.right ? 'left' : 'right';
    };
    expect([...view.dom.querySelectorAll('.cm-line')].map(sideOf), `${ON} ${more}`).to.deep.equal(sides);
    if (more !== '') continue;
    select(view, 9);
    await sendKeys({ press: 'ArrowLeft' });
    expect(view.state.selection.main.head, `${ON}: left goes on in a line written to the left`).to.equal(10);
    select(view, 0);
    await sendKeys({ press: 'ArrowRight' });
    expect(view.state.selection.main.head, `${ON}: and right in one written to the right`).to.equal(1);
  }
});

it("a press on a task's box ticks it: the caret and the focus stay, the form hears one input, and the arrow keys come to its text", async () => {
  const made = await place('one\n\n- [ ] milk\n\nend');
  const { view, field } = made;
  const heard = [];
  field.form.addEventListener('input', ({ target }) => heard.push(target.localName));
  select(view, 1);
  const taskBox = () => view.dom.querySelector('input[type="checkbox"]');
  expect([taskBox().checked, taskBox().getAttribute('aria-label')], `${ON}: CONTROL`).to.deep.equal([false, 'milk']);
  await press(taskBox());
  await until(() => taskBox()?.checked === true, `${ON}: ticked`, 1000);
  expect([at(made), heard, view.hasFocus], ON).to.deep.equal([['one\n\n- [x] milk\n\nend', 1, 1], ['textarea'], true]);
  select(view, field.value.indexOf('milk'));
  await sendKeys({ press: 'ArrowLeft' });
  await until(() => taskBox() === null, `${ON}: its text is there with the caret on it`, 1000);
  select(view, 1);
  await until(() => taskBox() !== null, `${ON}: and drawn again`, 1000);
  view.contentDOM.blur();
  await press(taskBox());
  await until(() => field.value === 'one\n\n- [ ] milk\n\nend', `${ON}: also with the focus elsewhere`, 1000);
});

it('no arrow key goes over a drawn table, down or up, between lines and as the first or the last thing', async () => {
  const table = '| a | b |\n| - | - |\n| 1 | 2 |';
  for (const [text, from, key] of [
    [`x\n\n${table}\n\ny`, 2, 'ArrowDown'],
    [`x\n\n${table}\n\ny`, table.length + 4, 'ArrowUp'],
    [`x\n\n${table}`, 2, 'ArrowDown'],
    [`${table}\n\ny`, table.length + 1, 'ArrowUp'],
    [`x\n\n${table}\n\ny`, 2, 'ArrowRight'],
    [`x\n\n${table}\n\ny`, table.length + 4, 'ArrowLeft'],
  ]) {
    const { host, view } = await place(text);
    select(view, from);
    expect(host.querySelector('[data-vera-part="table"]') !== null, `${ON}: CONTROL: ${key} drawn`).to.equal(true);
    await sendKeys({ press: key });
    const { head } = view.state.selection.main;
    const start = text.indexOf(table);
    expect(head >= start && head <= start + table.length, `${ON}: ${key} from ${from} to ${head}, in ${start} to ${start + table.length}`).to.equal(true);
  }
});

it('with tab-indents Tab goes from cell to cell and selects it, back with Shift, and leaves after the last (CONTROL: without it, it leaves at once)', async () => {
  const text = '| a | b |\n| - | - |\n| one | |';
  const { field, view } = await place(text, 'tab-indents');
  select(view, text.indexOf('b'));
  const selected = () => view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to);
  await sendKeys({ press: 'Tab' });
  expect(selected(), ON).to.equal('one');
  await sendKeys({ press: 'Shift+Tab' });
  expect(selected(), `${ON}: back`).to.equal('b');
  await sendKeys({ press: 'Tab' });
  await sendKeys({ press: 'Tab' });
  expect([selected(), view.state.selection.main.from > text.indexOf('one') + 4], `${ON}: the empty one`).to.deep.equal(['', true]);
  await sendKeys({ press: 'Tab' });
  expect([view.hasFocus, field.value], `${ON}: after the last`).to.deep.equal([false, text]);
  /** One in a list stays text, so Tab is the list's. */
  const listed = await place('- | a | b |\n  | - | - |', 'tab-indents');
  select(listed.view, 4);
  await sendKeys({ press: 'Tab' });
  expect([listed.view.hasFocus, listed.field.value.startsWith('  - | a | b |')], `${ON}: in a list`).to.deep.equal([true, true]);
  const plain = await place(text);
  select(plain.view, text.indexOf('b'));
  await sendKeys({ press: 'Tab' });
  expect(plain.view.hasFocus, `${ON}: CONTROL`).to.equal(false);
});

it('a press on a button with the caret in a table leaves its text in sight, and the command is in the cell', async () => {
  const text = '| a | b |\n| - | - |\n| one | 2 |';
  const { host, field, view, bold } = await place(text);
  select(view, text.indexOf('one'), text.indexOf('one') + 3);
  let drawn = 0;
  const watch = new MutationObserver(() => (drawn += host.querySelector('[data-vera-part="table"]') === null ? 0 : 1));
  watch.observe(host, { childList: true, subtree: true });
  /** Held as a person holds it: CodeMirror hears of a lost focus 10 ms later, and a driven click is over by then. */
  const { left, top, width, height } = bold.getBoundingClientRect();
  await sendMouse({ type: 'move', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
  await sendMouse({ type: 'down' });
  await new Promise((resolve) => setTimeout(resolve, 60));
  await sendMouse({ type: 'up' });
  expect([field.value, drawn], ON).to.deep.equal([text.replace('one', '**one**'), 0]);
  view.contentDOM.blur();
  await until(() => drawn > 0, 'CONTROL: drawn without focus', 1000);
  watch.disconnect();
});

it('a script writes while the editor has focus: the next key keeps both, undo takes one back at a time, and a command in the same task acts on both', async () => {
  const { host, field, view } = await place('one two');
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  select(view, 0);
  field.value = 'one two three';
  await sendKeys({ press: 'X' });
  await until(() => view.state.doc.toString() === 'Xone two three', 'both', 3000);
  expect([field.value, inputs, view.state.selection.main.from], ON).to.deep.equal(['Xone two three', 1, 1]);
  await sendKeys({ press: `${MOD}+z` });
  expect(field.value, `${ON}: the script's goes`).to.equal('Xone two');
  await sendKeys({ press: `${MOD}+z` });
  expect(field.value, `${ON}: then the letter`).to.equal('one two');
  field.value = 'four';
  expect([host.format('heading', '2'), field.value], ON).to.deep.equal([true, '## four']);
});

it('insert() of a text with Windows line breaks leaves the caret at its end', async () => {
  const { host, field, view } = await place('z');
  expect([host.insert('a\r\nb\r\nc', 0), field.value, view.state.selection.main.from], ON).to.deep.equal([true, 'a\nb\ncz', 5]);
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

it('find: Ctrl or Cmd with F opens the panel, typing there is told to nobody, Enter goes to a match, and Escape gives the focus back', async () => {
  const { search } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-search.js');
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
  const { marks, marksOf, replaceMark, setMarks } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-marks.js');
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
  const { marks, marksOf, setMarks } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-marks.js');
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

it('selection, select and reveal: a place far down is brought into view, and the focus stays where it was', async () => {
  const text = Array.from({ length: 400 }, (_, i) => `line ${i}`).join('\n');
  const { host, field, view } = await place(text, '', 'style="block-size: 120px"');
  view.dom.style.blockSize = '120px';
  const after = box.querySelector('#after');
  after.focus();
  const seen = (place) => {
    const line = view.coordsAtPos(place);
    const { top, bottom } = view.scrollDOM.getBoundingClientRect();
    return line !== null && line.top >= top - 1 && line.bottom <= bottom + 1;
  };
  const far = text.indexOf('line 300');
  /** Where the browser left the textarea's own caret as the page wrote its value. */
  expect([host.selection, seen(far)], `${ON}: CONTROL`).to.deep.equal([{ from: text.length, to: text.length }, false]);
  expect(host.select(far, far + 8), ON).to.equal(true);
  await until(() => seen(far), 'the selected line in view', 3000);
  expect(host.reveal(0), ON).to.equal(true);
  await until(() => seen(0), 'the first line in view', 3000);
  expect([host.selection, document.activeElement === after], ON).to.deep.equal([{ from: far, to: far + 8 }, true]);
  /** Counted in what the page wrote a moment ago. */
  field.value = `new\n${text}`;
  expect(host.select(0, 3), ON).to.equal(true);
  expect(view.state.sliceDoc(host.selection.from, host.selection.to), ON).to.equal('new');
});

it('commands() says what there is, its keys and what is on at the caret, a plugin\'s too; tick and move-up are run by their names', async () => {
  const { host, field, view } = await place('## a\n\n- [ ] one\n- [ ] two', '', '', (editor) => {
    editor.plugins = [{ name: 'mine', commands: { mark: () => null }, keys: { 'Mod-Shift-h': 'mark', 'Mod-k': 'mark' } }];
  });
  const said = (name) => host.commands().find((command) => command.name === name);
  select(view, 3);
  expect([said('heading'), said('bold'), said('tasks')], ON).to.deep.equal([{ name: 'heading', keys: null, on: true, value: '2' }, { name: 'bold', keys: 'Mod-b', on: false }, { name: 'tasks', keys: null, on: false }]);
  /** The plugin took the link's keys. */
  expect([said('link').keys, said('mark').on, typeof said('mark').keys], ON).to.deep.equal([null, false, 'string']);
  expect(new Set(host.commands().map(({ name }) => name)).size, `${ON}: each once`).to.equal(host.commands().length);
  select(view, 0);
  expect(host.format('move-up'), `${ON}: nothing above it`).to.equal(false);
  select(view, field.value.length);
  expect([host.format('tick'), said('tick').on, host.format('move-up')], ON).to.deep.equal([true, true, true]);
  expect(field.value, ON).to.equal('## a\n\n- [x] two\n- [ ] one');
  expect(view.hasFocus, ON).to.equal(true);
  await sendKeys({ press: `${MOD}+z` });
  expect(field.value, `${ON}: one undo`).to.equal('## a\n\n- [ ] one\n- [x] two');
});

it('suggestions: what would go is struck through and what would come is underlined, with its line breaks, both easy to read, and the value has neither', async () => {
  const { setSuggestions, suggestions } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-suggestions.js');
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
  const { setSuggestions, suggestions, suggestionsOf } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-suggestions.js');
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
  const { setSuggestions, suggestions, suggestionsOf } = await import('../../packages/components/markdown-editor/dist/development/vera-markdown-editor-suggestions.js');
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
