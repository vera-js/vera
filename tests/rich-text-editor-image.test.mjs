/**
 * **Images, in jsdom, from source**: a figure read and written back as it was, a bare picture read as a figure, an address that could run
 * never drawn, `image` and `image-alt` with one undo each, and a pasted image file handed to the page's upload. Layout, drops and the picker
 * are the browser's and the page's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/components-utils') return next(new URL('../packages/components-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'DOMParser', 'getSelection'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive, isKept } = await import(new URL('live/live.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const make = (html, given = {}) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(field);
  const asked = [];
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: (name, value) => (asked.push(`${name} ${value}`), true), onMove: () => {}, lend: UNLENT, ...given });
  field.after(live.view.dom);
  const view = live.prose;
  const caretAfter = (text) => {
    let found = -1;
    view.state.doc.descendants((node, pos) => {
      if (found === -1 && node.isText && node.text.includes(text)) found = pos + node.text.indexOf(text) + text.length;
    });
    assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, found)));
  };
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { field, live, view, asked, caretAfter, done };
};
const FIGURE = '<figure><img src="https://a.b/cat.png" alt="A cat asleep"><figcaption>Our cat</figcaption></figure>';
/** Something changed elsewhere, so the value is written: a figure read in comes out as it went in. */
const touch = ({ view }) => view.dispatch(view.state.tr.insertText('!', 2));

test('a figure is read and written back as it was; a bare picture is a figure to the editor, and bare in the value until it has a caption', () => {
  /** With an end tag of nothing: a text with one is written by the editor alone, and not in the page's characters. */
  const one = make(`<p>a</p>${FIGURE}</x>`);
  touch(one);
  assert.equal(one.field.value, `<p>a!</p>\n${FIGURE}`);
  one.done();
  const bare = make('<p>a</p><img src="https://a.b/dog.png" alt="A dog"></x>');
  touch(bare);
  assert.equal(bare.field.value, '<p>a!</p>\n<img src="https://a.b/dog.png" alt="A dog">');
  const { view } = bare;
  assert.equal(view.state.doc.child(1).type.name, 'figure', 'CONTROL');
  view.dispatch(view.state.tr.insertText('Ours', view.state.doc.content.size - 1));
  assert.equal(bare.field.value, '<p>a!</p>\n<figure><img src="https://a.b/dog.png" alt="A dog"><figcaption>Ours</figcaption></figure>');
  bare.live.format('undo');
  assert.equal(bare.field.value, '<p>a!</p>\n<img src="https://a.b/dog.png" alt="A dog">');
  bare.done();
});

test('a picture whose address could run is never drawn: the text stays in the textarea', () => {
  let kept = null;
  try {
    make('<p>a</p><img src="javascript:alert(1)">').done();
  } catch (error) {
    kept = error;
  }
  assert.ok(isKept(kept), 'the textarea is kept, as for any element the editor would lose');
  const control = make('<p>a</p><img src="/pictures/ok.png">');
  touch(control);
  assert.match(control.field.value, /<img src="\/pictures\/ok\.png">/, 'CONTROL: a relative address is a picture, and one with no alt gains none');
  assert.equal(control.view.state.doc.child(1).type.name, 'figure', 'CONTROL');
  control.done();
});

test('image puts a figure after the caret\'s block, or in the place of an empty one, with the caret in its caption; one undo takes it out', () => {
  const after = make('<p>one</p><p>two</p>');
  after.caretAfter('one');
  assert.equal(after.live.format('image', 'https://a.b/p.png'), true);
  after.view.dispatch(after.view.state.tr.insertText('A caption'));
  assert.equal(after.field.value, '<p>one</p>\n<figure><img src="https://a.b/p.png" alt=""><figcaption>A caption</figcaption></figure>\n<p>two</p>');
  assert.deepEqual(after.asked, ['image https://a.b/p.png'], 'the page is asked');
  after.done();

  const empty = make('<p>one</p><p></p>');
  const { view } = empty;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, view.state.doc.content.size - 1)));
  const before = empty.field.value;
  assert.equal(empty.live.format('image', 'https://a.b/p.png'), true);
  assert.equal(empty.field.value, '<p>one</p>\n<figure><img src="https://a.b/p.png" alt=""><figcaption></figcaption></figure>');
  empty.live.format('undo');
  assert.equal(empty.field.value.replace(/\n/g, ''), before.replace(/\n/g, ''), 'one undo');
  empty.done();
});

test('image takes only an address a picture may load from', () => {
  const { live, field, caretAfter, done } = make('<p>one</p>');
  caretAfter('one');
  for (const address of ['javascript:alert(1)', 'mailto:a@b.c', 'data:text/html,x', ''])
    assert.equal(live.format('image', address), false, address);
  assert.equal(field.value, '<p>one</p>');
  assert.equal(live.format('image', '/p.png'), true, 'CONTROL: a relative address');
  done();
});

test('image-alt sets the words of the figure the caret is in, one undo puts them back; out of a figure it has nothing to do', () => {
  const { live, field, caretAfter, done } = make(`<p>a</p>${FIGURE}`);
  caretAfter('a');
  assert.equal(live.format('image-alt', 'x'), false, 'CONTROL: not in a figure');
  caretAfter('Our cat');
  assert.equal(live.isOn('image'), true);
  assert.equal(live.format('image-alt', 'A grey cat asleep in the sun'), true);
  assert.match(field.value, /<img src="https:\/\/a\.b\/cat\.png" alt="A grey cat asleep in the sun">/);
  live.format('undo');
  assert.match(field.value, /alt="A cat asleep"/);
  done();
});

test('an image file pasted goes to the page\'s upload, and the address it answers is put in by image; without upload, the paste is the engine\'s', async () => {
  const file = new win.File(['x'], 'cat.png', { type: 'image/png' });
  const text = new win.File(['x'], 'notes.txt', { type: 'text/plain' });
  const pasted = (view, files) => view.someProp('handlePaste', (paste) => paste(view, { clipboardData: { files, getData: () => '' } }, null)) === true;
  const sent = [];
  let answer;
  const { view, field, asked, caretAfter, done } = make('<p>one</p>', {
    upload: (each) => {
      sent.push(each.name);
      return new Promise((resolve) => (answer = resolve));
    },
  });
  caretAfter('one');
  assert.equal(pasted(view, [text]), false, 'CONTROL: a file that is no picture is not taken');
  assert.equal(pasted(view, [file]), true);
  assert.deepEqual(sent, ['cat.png']);
  assert.equal(field.value, '<p>one</p>', 'nothing until the page answers');
  answer('https://pictures.example/cat.png');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(field.value, '<p>one</p>\n<figure><img src="https://pictures.example/cat.png" alt=""><figcaption></figcaption></figure>');
  assert.deepEqual(asked, ['image https://pictures.example/cat.png']);
  done();

  const none = make('<p>one</p>');
  assert.equal(pasted(none.view, [file]), false, 'no upload: the paste goes on to the engine');
  none.done();
});

test('an upload the page refuses puts nothing in and leaves no rejection unhandled', async () => {
  let unhandled = 0;
  const count = () => unhandled++;
  process.on('unhandledRejection', count);
  const file = new win.File(['x'], 'cat.png', { type: 'image/png' });
  const { view, field, done } = make('<p>one</p>', { upload: () => Promise.reject(new Error('too big')) });
  view.someProp('handlePaste', (paste) => paste(view, { clipboardData: { files: [file], getData: () => '' } }, null));
  await new Promise((resolve) => setTimeout(resolve, 10));
  process.off('unhandledRejection', count);
  assert.equal(field.value, '<p>one</p>');
  assert.equal(unhandled, 0);
  done();
});

test('an upload that answers after the editor has gone puts nothing in and asks nothing', async () => {
  const file = new win.File(['x'], 'cat.png', { type: 'image/png' });
  let answer;
  const { view, field, asked, live, caretAfter } = make('<p>one</p>', { upload: () => new Promise((resolve) => (answer = resolve)) });
  caretAfter('one');
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  view.someProp('handlePaste', (paste) => paste(view, { clipboardData: { files: [file], getData: () => '' } }, null));
  live.release();
  answer('https://pictures.example/cat.png');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual([asked, inputs, field.value], [[], 0, '<p>one</p>'], 'the gone editor is asked nothing and writes nothing');
  field.remove();
  live.view.dom.remove();
});

test('a drop with no upload is the engine\'s, and leaves the caret where it was', () => {
  const file = new win.File(['x'], 'cat.png', { type: 'image/png' });
  const { view, caretAfter, done } = make('<p>one two</p>');
  caretAfter('one');
  const before = view.state.selection.from;
  const taken = view.someProp('handleDrop', (drop) => drop(view, { dataTransfer: { files: [file] }, clientX: 1, clientY: 1 }, null, false));
  assert.notEqual(taken, true, 'not taken');
  assert.equal(view.state.selection.from, before, 'the caret has not moved');
  done();
});

test('each file is its own upload: one the page refuses leaves the next to come in', async () => {
  const files = ['a.png', 'b.png'].map((name) => new win.File(['x'], name, { type: 'image/png' }));
  const { view, field, caretAfter, done } = make('<p>one</p>', {
    upload: (file) => (file.name === 'a.png' ? Promise.reject(new Error('too big')) : Promise.resolve('https://pictures.example/b.png')),
  });
  caretAfter('one');
  view.someProp('handlePaste', (paste) => paste(view, { clipboardData: { files, getData: () => '' } }, null));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(field.value, '<p>one</p>\n<figure><img src="https://pictures.example/b.png" alt=""><figcaption></figcaption></figure>');
  done();
});

test('an upload that throws for a later file leaves no rejection unhandled, and the files before it are in', async () => {
  let unhandled = 0;
  const count = () => unhandled++;
  process.on('unhandledRejection', count);
  const files = ['a.png', 'b.png'].map((name) => new win.File(['x'], name, { type: 'image/png' }));
  const { view, field, caretAfter, done } = make('<p>one</p>', {
    upload: (file) => {
      if (file.name === 'b.png') throw new Error('the page\'s own bug');
      return Promise.resolve('https://pictures.example/a.png');
    },
  });
  caretAfter('one');
  view.someProp('handlePaste', (paste) => paste(view, { clipboardData: { files, getData: () => '' } }, null));
  await new Promise((resolve) => setTimeout(resolve, 10));
  process.off('unhandledRejection', count);
  assert.equal(field.value, '<p>one</p>\n<figure><img src="https://pictures.example/a.png" alt=""><figcaption></figcaption></figure>');
  assert.equal(unhandled, 0);
  done();
});
