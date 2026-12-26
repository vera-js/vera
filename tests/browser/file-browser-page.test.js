/**
 * **examples/file-browser, the page itself, driven**: a folder opened from the tree and by the path, a slow answer after a later one, the sort, choosing
 * with Ctrl and Shift, a rename by F2, a real drag from the contents into the tree, and the grid. The production bundles, as the page serves them.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { pressIn } from './press-in.js';
import { ON } from './engine.js';
import { until } from './until.js';

let frame;
let doc;
let files;
const frameTick = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const $ = (selector) => doc.querySelector(selector);
const $$ = (selector) => [...doc.querySelectorAll(selector)];
const names = () => $$('#rows > li').map((row) => row.children[1].textContent);
const row = (name) => $$('#rows > li').find((each) => each.children[1].textContent === name);
const folder = (path) => $$('vera-tree li').find((item) => item.dataset.path === path);
const chosen = () => $$('#rows > [aria-selected="true"]').map((each) => each.children[1].textContent);
const where = () => $$('#path a').map((step) => step.textContent).join('/');
const until2 = (what, test) => until(test, `${ON}: ${what}`, 4000);
/**
 * Keys go to the focused frame: `focus()` on a node of a frame whose window does not have the focus leaves a key sent
 * next with the page around it, so the frame's window takes it first (a fresh frame per row; once on Linux WebKit in CI,
 * F2 opened no dialog). Not held to `document.hasFocus()`: with several pages open at once a runner may not give it.
 */
const focusOn = async (node, what) => {
  frame.contentWindow.focus();
  node.focus();
  await until2(`${what} has the focus`, () => doc.activeElement === node);
};
/**
 * A key the row's claim depends on, pressed into the frame until its document saw it, exactly once (`press-in.js`): F2
 * once opened no dialog on WebKit in CI because it went to the page around the frame (2026-12-05 and 2026-12-06), and the
 * grid row's ArrowRight did the same (2026-12-06). Every key this file PRESSES into the frame goes through here; text is
 * typed only after a press has reached the frame.
 */
const pressInto = async (node, what, key) => {
  const seen = await pressIn(doc, key, () => focusOn(node, what));
  expect(seen, `${ON}: ${key} reached the page's frame ${seen} times, so this row would measure nothing (or act twice)`).to.equal(1);
};

beforeEach(async () => {
  frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;inset:0;width:900px;height:580px;border:0;background:white';
  frame.src = '/examples/file-browser/index.html';
  document.body.append(frame);
  await new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  doc = frame.contentDocument;
  await until2('the first folder', () => names().length === 3 && folder('Notes/'));
  /** The page's own copy of the module, so its delay can be set. */
  files = await frame.contentWindow.eval("import('/examples/file-browser/files.js')");
});
afterEach(async () => {
  await sendMouse({ type: 'up' });
  frame.remove();
});

/** In the label's words: before them is a branch's chevron, which opens it in the tree. */
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + Math.min(40, box.width / 2)), Math.round(box.top + box.height / 2)];
};
const click = (node, more = {}) => {
  const [clientX, clientY] = center(node);
  node.dispatchEvent(new frame.contentWindow.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX, clientY, ...more }));
};

it('folders first and numbers in order; a folder opens from the tree and the path goes back', async () => {
  expect(names(), ON).to.deep.equal(['Notes', 'Pictures', 'README.md']);
  click(folder('Notes/').firstElementChild);
  await until2('Notes', () => where() === 'Files/Notes');
  expect(names(), ON).to.deep.equal(['ideas 2.md', 'ideas 10.md']);
  click($('#sort [value="name"]'));
  expect(names(), `${ON}: down`).to.deep.equal(['ideas 10.md', 'ideas 2.md']);
  expect(getComputedStyle($('#none')).display, ON).to.equal('none');
  const top = $('#path a');
  await pressInto(top, 'the path', 'Enter');
  await until2('the top', () => where() === 'Files');
  expect([doc.activeElement === top, top.getAttribute('aria-current')], `${ON}: the link keeps the focus`).to.deep.equal([true, 'page']);
});

it('a folder that answers after a later one was opened is thrown away (CONTROL: alone it is shown)', async () => {
  files.pause.ms = (path) => (path === 'Notes/' ? 400 : 20);
  click(folder('Notes/').firstElementChild);
  click(folder('Pictures/').firstElementChild);
  await until2('Pictures', () => where() === 'Files/Pictures');
  /** The sentinel: asked after the page's own request and as slow, so by its answer the page's had come. */
  await files.list('Notes/');
  expect(where(), ON).to.equal('Files/Pictures');
  click(folder('Notes/').firstElementChild);
  await until2('CONTROL, Notes', () => where() === 'Files/Notes');
});

it('a press chooses one, Ctrl adds, Shift is the range, and Enter opens a folder', async () => {
  click(row('Notes'));
  click(row('README.md'), { ctrlKey: true });
  expect(chosen(), ON).to.deep.equal(['Notes', 'README.md']);
  click(row('Notes'));
  click(row('README.md'), { shiftKey: true });
  expect(chosen(), ON).to.deep.equal(['Notes', 'Pictures', 'README.md']);
  click(row('Pictures'));
  expect(chosen(), ON).to.deep.equal(['Pictures']);
  await pressInto(row('Pictures'), 'Pictures', 'Enter');
  await until2('it opened', () => where() === 'Files/Pictures');
});

it('F2 asks for a name, and a name that is there is refused in words', async () => {
  await pressInto(row('README.md'), 'README.md', 'F2');
  await until2('the dialog', () => $('#ask').open);
  expect(doc.activeElement.value.slice(doc.activeElement.selectionStart, doc.activeElement.selectionEnd), `${ON}: without its extension`).to.equal('README');
  await sendKeys({ type: 'ABOUT' });
  await pressInto(doc.activeElement, 'the name field', 'Enter');
  await until2('renamed', () => row('ABOUT.md') !== undefined);
  await pressInto(row('Notes'), 'Notes', 'F2');
  await until2('the dialog again', () => $('#ask').open);
  await sendKeys({ type: 'Pictures' });
  await pressInto(doc.activeElement, 'the name field', 'Enter');
  await until2('refused', () => $('#said').textContent.includes('already there'));
  expect(names(), ON).to.deep.equal(['Notes', 'Pictures', 'ABOUT.md']);
});

it('a real drag takes a file from the contents into a folder of the tree', async () => {
  const from = center(row('README.md'));
  const to = center(folder('Notes/').firstElementChild);
  await sendMouse({ type: 'move', position: from });
  await sendMouse({ type: 'down' });
  for (const part of [0.1, 0.4, 0.8, 1]) {
    await sendMouse({ type: 'move', position: [0, 1].map((i) => Math.round(from[i] + (to[i] - from[i]) * part)) });
    await frameTick();
  }
  for (let i = 0; i < 8; i++) {
    await sendMouse({ type: 'move', position: [to[0] + (i % 2) * 4, to[1]] });
    await frameTick();
  }
  await until2('the folder is marked', () => folder('Notes/').hasAttribute('data-vera-drop'));
  await sendMouse({ type: 'up' });
  await until2('it is gone from here', () => row('README.md') === undefined);
  click(folder('Notes/').firstElementChild);
  await until2('it is there', () => where() === 'Files/Notes' && names().includes('README.md'));
});

it('as a grid, Right and Down move among the files', async () => {
  click($('#view'));
  await frameTick();
  await pressInto(row('Notes'), 'Notes', 'ArrowRight');
  expect(doc.activeElement === row('Pictures'), ON).to.equal(true);
  expect($('vera-listbox').getAttribute('layout'), ON).to.equal('grid');
});

it('a folder with no folders in it stops waiting (CONTROL: it waits first)', async () => {
  files.pause.ms = () => 200;
  const notes = folder('Notes/');
  /** Heard as it is written: on a busy machine the answer to the key comes back to the row after the 200 ms are over. */
  const heard = [];
  const observer = new frame.contentWindow.MutationObserver((records) => heard.push(...records.map((record) => record.oldValue)));
  observer.observe(notes, { attributes: true, attributeFilter: ['aria-busy'], attributeOldValue: true });
  await pressInto(notes, 'the Notes branch', 'ArrowRight');
  await until2('it ended', () => heard.length > 1 && !notes.hasAttribute('aria-busy'));
  observer.disconnect();
  expect(heard, `${ON}: CONTROL, it waited, and then no longer`).to.deep.equal([null, 'true']);
});

it('a drag inside the tree moves the folder itself, and the open folder keeps its place though its path changed', async () => {
  click(folder('Notes/').firstElementChild);
  await until2('Notes', () => where() === 'Files/Notes');
  const event = new frame.contentWindow.CustomEvent('beforetreemove', { bubbles: true, cancelable: true, detail: { items: [folder('Notes/')], to: folder('Pictures/') } });
  $('vera-tree').dispatchEvent(event);
  expect(event.defaultPrevented, `${ON}: the tree moves no item by itself`).to.equal(true);
  await until2('the path followed', () => where() === 'Files/Pictures/Notes');
  expect(names(), ON).to.deep.equal(['ideas 2.md', 'ideas 10.md']);
  expect(folder('Notes/'), `${ON}: gone from the top`).to.equal(undefined);
});

it('a sort keeps the choice and the focus, the sort button and the open folder in the tree say so', async () => {
  click(row('README.md'));
  row('README.md').focus();
  click($('#sort [value="date"]'));
  expect([chosen(), doc.activeElement === row('README.md')], ON).to.deep.equal([['README.md'], true]);
  expect($$('#sort [aria-pressed="true"]').map((button) => button.value), ON).to.deep.equal(['date']);
  click(row('Notes'));
  row('Notes').dispatchEvent(new frame.contentWindow.MouseEvent('dblclick', { bubbles: true }));
  await until2('Notes', () => where() === 'Files/Notes');
  expect($$('vera-tree [aria-selected="true"]').map((item) => item.dataset.path), ON).to.deep.equal(['Notes/']);
});

it('a row that a sort moves keeps the focus (CONTROL: it moved)', async () => {
  click(folder('Notes/').firstElementChild);
  await until2('Notes', () => where() === 'Files/Notes');
  const last = row('ideas 10.md');
  last.focus();
  click($('#sort [value="name"]'));
  expect(names(), `${ON}: CONTROL`).to.deep.equal(['ideas 10.md', 'ideas 2.md']);
  expect(doc.activeElement === last, ON).to.equal(true);
});

it('an act that ends while another folder is on its way leaves that one be', async () => {
  files.pause.ms = (path) => (path === 'Pictures/' ? 400 : 30);
  click(folder('Pictures/').firstElementChild);
  $('#actions [value="folder"]').click();
  await until2('the dialog', () => $('#ask').open);
  $('#ask input').value = 'New';
  $('#ask [value="save"]').click();
  await until2('Pictures', () => where() === 'Files/Pictures');
});

it('files dropped beside the tree are refused, so the page stays', async () => {
  const { DragEvent, DataTransfer, File } = frame.contentWindow;
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(new File(['x'], 'x.txt'));
  for (const type of ['dragover', 'drop']) {
    const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
    $('h1').dispatchEvent(event);
    expect(event.defaultPrevented, `${ON}: ${type}`).to.equal(true);
  }
});
