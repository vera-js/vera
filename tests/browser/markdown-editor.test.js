/**
 * **<vera-markdown-editor> in the three engines: what jsdom cannot answer.** The engine's own editing and its undo, where focus is after a
 * press, the keys, the selection followed by `aria-pressed`, paste and files. What each command makes of a text is
 * `tests/markdown-editor-commands.test.mjs`'s.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/markdown-editor/dist/development/vera-markdown-editor.js';
import { ON } from './engine.js';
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
const place = async (text = '', attributes = '', more = '') => {
  box.innerHTML = `<form><vera-markdown-editor ${attributes}>${BUTTONS}<textarea aria-label="Text" rows="6" cols="40" ${more}></textarea></vera-markdown-editor><button type="button" id="after">After</button></form>`;
  const host = box.querySelector('vera-markdown-editor');
  const field = host.querySelector('textarea');
  field.value = text;
  await until(() => host.format('bold') || field.readOnly || field.disabled, 'the element to serve', 3000);
  field.value = text;
  field.blur();
  return { host, field, bold: host.querySelector('[data-format="bold"]'), heading: host.querySelector('[data-format="heading"]') };
};
const select = (field, from, to = from) => {
  field.focus();
  field.setSelectionRange(from, to);
};
const at = (field) => [field.value, field.selectionStart, field.selectionEnd];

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
  const { field, bold } = await place('one two');
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  select(field, 4, 7);
  await press(bold);
  expect(at(field), ON).to.deep.equal(['one **two**', 6, 9]);
  expect([document.activeElement === field, inputs, submits], ON).to.deep.equal([true, 1, 0]);
  await press(bold);
  expect(at(field), `${ON}: again`).to.deep.equal(['one two', 4, 7]);
});

it('a press while focus is elsewhere moves it to the textarea, at its own last selection', async () => {
  const { field, bold } = await place('one two');
  select(field, 0, 3);
  box.querySelector('#after').focus();
  await press(bold);
  expect([...at(field), document.activeElement === field], ON).to.deep.equal(['**one** two', 2, 5, true]);
});

it('a press by key on a button formats, and focus is in the textarea after it', async () => {
  const { field, bold } = await place('one two');
  select(field, 0, 3);
  bold.focus();
  await sendKeys({ press: 'Enter' });
  expect([...at(field), document.activeElement === field, submits], ON).to.deep.equal(['**one** two', 2, 5, true, 0]);
});

it('undo takes a command back in one step, the typing before it stays (CONTROL: the value setter loses undo or the text)', async () => {
  const { host, field } = await place('');
  field.focus();
  await sendKeys({ type: 'one two' });
  field.setSelectionRange(0, 7);
  host.format('bullets');
  expect(field.value, `${ON}: CONTROL`).to.equal('- one two');
  document.execCommand('undo');
  expect(field.value, ON).to.equal('one two');
});

it('undo takes back a command that only removes, too', async () => {
  const { host, field } = await place('');
  field.focus();
  await sendKeys({ type: '**one**' });
  field.setSelectionRange(2, 5);
  host.format('bold');
  expect(field.value, `${ON}: CONTROL`).to.equal('one');
  document.execCommand('undo');
  expect(field.value, ON).to.equal('**one**');
});

it('Mod+B formats; Enter starts the next item and ends an empty one; Shift+Enter is a line break', async () => {
  const { field } = await place('- one');
  select(field, 2, 5);
  await sendKeys({ press: `${MOD}+b` });
  expect(field.value, ON).to.equal('- **one**');
  field.value = '- one';
  select(field, 5);
  await sendKeys({ press: 'Enter' });
  await sendKeys({ type: 'two' });
  expect(field.value, ON).to.equal('- one\n- two');
  await sendKeys({ press: 'Shift+Enter' });
  expect(field.value, `${ON}: Shift`).to.equal('- one\n- two\n');
  field.value = '- one\n- ';
  select(field, 8);
  await sendKeys({ press: 'Enter' });
  expect(field.value, `${ON}: an empty one`).to.equal('- one\n');
});

it('Tab leaves; with tab-indents it indents in a list, and leaves after Escape or outside one (CONTROL: each way)', async () => {
  for (const [attributes, text, keys, want] of [
    ['', '- one', ['Tab'], ['- one', 'after']],
    ['tab-indents', '- one', ['Tab'], ['  - one', '']],
    ['tab-indents', '- one', ['Escape', 'Tab'], ['- one', 'after']],
    ['tab-indents', 'one', ['Tab'], ['one', 'after']],
  ]) {
    const { field } = await place(text, attributes);
    select(field, text.length);
    for (const key of keys) await sendKeys({ press: key });
    /** Playwright's WebKit passes over a button at Tab, as Safari does by default. */
    const left = document.activeElement !== field;
    expect([field.value, left], `${ON}: ${attributes} ${text} ${keys}`).to.deep.equal([want[0], want[1] !== '']);
  }
});

it('a key of an input method starts no item (CONTROL: the same event outside one does)', async () => {
  const { field } = await place('- one');
  select(field, 5);
  const enter = (more) => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...more }));
  expect([enter({ isComposing: true }), enter({ keyCode: 229 }), field.value], ON).to.deep.equal([true, true, '- one']);
  expect([enter({}), field.value], `${ON}: CONTROL`).to.deep.equal([false, '- one\n- ']);
});

it('aria-pressed follows the caret, and the page has its own back when the element goes', async () => {
  const { host, field, bold, heading } = await place('### **one** two');
  const now = () => [bold, heading].map((button) => button.getAttribute('aria-pressed')).join();
  select(field, 7);
  await until(() => now() === 'true,true', `${ON}: in both`, 2000);
  field.setSelectionRange(14, 14);
  await until(() => now() === 'false,true', `${ON}: out of bold`, 2000);
  expect(host.querySelector('#unknown').hasAttribute('aria-pressed'), `${ON}: none where the author wrote none`).to.equal(false);
  host.remove();
  await until(() => now() === 'false,mixed', `${ON}: given back`, 2000);
});

it('a canceled beforeformat, a read-only or disabled textarea and a full one change nothing (CONTROL: a plain one does)', async () => {
  for (const [more, cancel, want] of [['', false, '**one**'], ['', true, 'one'], ['readonly', false, 'one'], ['disabled', false, 'one'], ['maxlength="5"', false, 'one']]) {
    box.replaceChildren();
    /** Set once it is served: a textarea that is off from the start cannot say when it is. */
    const { host, field } = await place('one');
    if (more.startsWith('max')) field.maxLength = 5;
    else if (more !== '') field.toggleAttribute(more, true);
    const seen = [];
    host.addEventListener('beforeformat', (event) => {
      seen.push([event.detail.name, event.detail.value]);
      if (cancel) event.preventDefault();
    });
    field.setSelectionRange(0, 3);
    expect(host.format('bold'), `${ON}: ${more} ${cancel}`).to.equal(want !== 'one');
    expect(field.value, `${ON}: ${more} ${cancel}`).to.equal(want);
    expect(seen.length, `${ON}: ${more} ${cancel}`).to.equal(more === 'readonly' || more === 'disabled' ? 0 : 1);
  }
});

it('a page that refuses the edit, or puts the old text back, is not written over, and is told once at most (CONTROL: untouched, it is written)', async () => {
  for (const how of ['plain', 'refused', 'put back']) {
    const { host, field } = await place('one');
    let inputs = 0;
    let asked = 0;
    field.addEventListener('beforeinput', (event) => {
      asked++;
      if (how === 'refused') event.preventDefault();
    });
    field.addEventListener('input', () => {
      inputs++;
      if (how === 'put back') field.value = 'one';
    });
    field.setSelectionRange(0, 3);
    const done = host.format('bold');
    /** An engine that asks nobody before a script's edit has nothing to refuse. */
    const written = how === 'plain' || (how === 'refused' && asked === 0);
    expect([done, field.value, inputs], `${ON}: ${how}`).to.deep.equal([written, written ? '**one**' : 'one', written || how === 'put back' ? 1 : 0]);
  }
});

it('a shortcut is found by its place where the layout has another letter, and never with AltGr (CONTROL: a letter no key has)', async () => {
  const { field } = await place('one');
  const send = (more) => {
    field.value = 'one';
    select(field, 0, 3);
    const mod = MOD === 'Meta' ? { metaKey: true } : { ctrlKey: true };
    field.dispatchEvent(new KeyboardEvent('keydown', { ...mod, bubbles: true, cancelable: true, ...more }));
    return field.value;
  };
  expect([send({ key: '\u0438', code: 'KeyB' }), send({ key: '\u0438', code: 'KeyQ' }), send({ key: 'b', code: 'KeyB', altKey: true })], ON).to.deep.equal(['**one**', 'one', 'one']);
});

it('an address pasted over words is their link, pasted files are offered, and a plugin goes first', async () => {
  const { host, field } = await place('one two');
  const paste = (fill) => {
    const clipboardData = new DataTransfer();
    fill(clipboardData);
    const event = new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true });
    /** An engine may make the event with no data of ours. */
    if (event.clipboardData?.types.length !== clipboardData.types.length) Object.defineProperty(event, 'clipboardData', { value: clipboardData });
    return !field.dispatchEvent(event);
  };
  select(field, 4, 7);
  expect(paste((data) => data.setData('text/plain', 'plain')), `${ON}: CONTROL, the browser's`).to.equal(false);
  expect([paste((data) => data.setData('text/plain', 'https://a.b/c')), field.value], ON).to.deep.equal([true, 'one [two](https://a.b/c)']);
  for (const more of [{}, { altKey: true }]) {
    field.value = 'one';
    select(field, 0, 3);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'V', code: 'KeyV', shiftKey: true, metaKey: MOD === 'Meta', ctrlKey: MOD !== 'Meta', bubbles: true, cancelable: true, ...more }));
    expect(paste((data) => data.setData('text/plain', 'https://a.b/c')), `${ON}: asked for as text ${JSON.stringify(more)}`).to.equal(false);
  }
  field.value = 'one two';
  const offered = [];
  host.addEventListener('beforefiles', (event) => {
    offered.push(event.detail.files.length, event.detail.at);
    event.preventDefault();
    host.insert('![](x)', 0);
  });
  select(field, 3);
  expect(paste((data) => data.items.add(new File(['x'], 'x.png', { type: 'image/png' }))), `${ON}: files taken`).to.equal(true);
  expect([offered, field.value.slice(0, 9)], ON).to.deep.equal([[1, 3], '![](x)one']);
  host.plugins = [{ name: 'p', commands: { up: ({ text, from, to }) => ({ from, to, insert: text.slice(from, to).toUpperCase(), select: [from, to] }) }, keys: { 'Mod-Shift-u': 'up' }, paste: (data, state) => ({ ...state, insert: 'P', select: [1, 1] }) }];
  field.value = 'one';
  select(field, 0, 3);
  expect([host.format('up'), field.value], `${ON}: a plugin's command`).to.deep.equal([true, 'ONE']);
  expect([paste((data) => data.setData('text/plain', 'https://a.b')), field.value], `${ON}: a plugin's paste`).to.deep.equal([true, 'P']);
});

it('a dropped file is kept from opening only with accepts-files, taken or not (CONTROL: dropped text is the browser\'s)', async () => {
  for (const accepts of [false, true]) {
    const { host, field } = await place('one', accepts ? 'accepts-files' : '');
    let offered = 0;
    host.addEventListener('beforefiles', () => offered++);
    const send = (type, fill) => {
      const dataTransfer = new DataTransfer();
      fill(dataTransfer);
      const event = new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true });
      if (event.dataTransfer === null) Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
      return !field.dispatchEvent(event);
    };
    const file = (data) => data.items.add(new File(['x'], 'x.png', { type: 'image/png' }));
    expect([send('dragover', file), send('drop', file), offered], `${ON}: ${accepts}`).to.deep.equal([accepts, accepts, accepts ? 1 : 0]);
    expect(send('drop', (data) => data.setData('text/plain', 'x')), `${ON}: CONTROL`).to.equal(false);
  }
});

it('a textarea that comes late, or is swapped, is served; with the old one nothing happens (CONTROL: it was served)', async () => {
  const { host, field } = await place('one');
  const other = document.createElement('textarea');
  other.value = 'two';
  field.replaceWith(other);
  await until(() => {
    other.setSelectionRange(0, 3);
    return host.format('bold');
  }, `${ON}: served`, 2000);
  expect([other.value, field.value], ON).to.deep.equal(['**two**', 'one']);
});

it('works in a shadow root, and two editors on a page keep to their own', async () => {
  const one = await place('one');
  const root = box.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  root.innerHTML = `<vera-markdown-editor>${BUTTONS}<textarea aria-label="Text">two</textarea></vera-markdown-editor>`;
  const [host, field] = [root.querySelector('vera-markdown-editor'), root.querySelector('textarea')];
  await until(() => {
    field.setSelectionRange(0, 3);
    return host.format('italic');
  }, `${ON}: served`, 2000);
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
