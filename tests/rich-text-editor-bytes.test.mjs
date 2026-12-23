/**
 * **A block nobody changed is written back in the page's own characters**, through the live rich text module in jsdom, from source: its quotes, its capitals, its
 * entities and its line breaks, and what stands between it and the next; after an undo and in another window too, and not after a script wrote the value. Then seeded
 * texts of any shape: a place in the text is the node it is said to be.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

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
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { placesOf } = await import(new URL('live/source.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const fieldOf = (html) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(field);
  return field;
};
/** The editor over a field, as a window makes one: over the same field again, it is another window's. */
const over = (field, given = {}) => {
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT, ...given });
  const view = live.prose;
  const caretAfter = (text) => {
    let found = -1;
    view.state.doc.descendants((node, pos) => {
      if (found === -1 && node.isText && node.text.includes(text)) found = pos + node.text.indexOf(text) + text.length;
    });
    assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, found)));
  };
  /** A letter after `text`, in a step of undo of its own. */
  const typeAfter = (text, letters = '!') => {
    caretAfter(text);
    view.dispatch(view.state.tr.insertText(letters).setMeta('addToHistory', true));
  };
  return { live, view, caretAfter, typeAfter };
};
const end = ({ live }, field) => {
  live.release();
  field.remove();
};
/** What the page wrote of each, and the editor would write in another way. */
const PAGE = [
  '<P CLASS=lead>one &mdash; two&nbsp;three &copy;</P>',
  "<p title='a \"b\"'>quotes</p>",
  '<p>a\n   line   broken<br />\n  here</p>',
  '<ul>\n  <li>x\n  <li>y</li>\n</ul>'.replace('x\n', 'x</li>\n'),
  '<ol type="1" start=3><li>c</li></ol>',
  '<h2 id=top>head<!-- in it --></h2>',
  '<table>\n<tr><td>cell<td>held</table>'.replace('cell<td>held', 'cell</td></tr>'),
  '<hr/>',
  'loose   words &amp; <B>more</B>',
  '<div CLASS="card">\n\t<p>in a card</p>\n\t<!-- c -->\n</div>',
  '<pre>\n\n  x &lt; y</pre>',
  '<img src=/a.png ALT="a">',
  '<p>5 < 6 & 7</p>',
];

test('a block nobody changed is written in the page\'s own characters, and so is what stands between two of them', () => {
  const joints = ['', '\n\n', '\r\n\t'.replace('\r', ''), '\n<!-- wp:x {"a":1} -->\n', '<?php the_part( 1 ); ?>'];
  const html = `${PAGE.map((block, index) => block + joints[index % joints.length]).join('')}<p>end</p>\n`;
  const field = fieldOf(html);
  const editor = over(field);
  assert.equal(field.value, html, 'CONTROL: nothing is written before a change');
  editor.typeAfter('end');
  assert.equal(field.value, html.replace('end<', 'end!<'));
  /** One of them changed is the editor's, and the others are still the page's. */
  editor.typeAfter('quotes');
  assert.equal(field.value, html.replace('end<', 'end!<').replace(PAGE[1], '\n<p title="a &quot;b&quot;">quotes!</p>'), 'a line where the page had nothing before it, for it is written anew');
  editor.live.format('undo');
  editor.live.format('undo');
  assert.equal(field.value, html, 'after an undo each is the page\'s again');
  end(editor, field);
});

test('the page\'s characters are found again after a block was taken out and brought back, and after its letters were typed again', () => {
  const html = "<P>one</P>\n\n\n<P CLASS='a'>two</P><P>three</P>";
  const field = fieldOf(html);
  const editor = over(field);
  const { view, live, typeAfter, caretAfter } = editor;
  view.dispatch(view.state.tr.delete(0, view.state.doc.content.size));
  assert.equal(field.value, '');
  live.format('undo');
  assert.equal(field.value, html);
  typeAfter('two', 'x');
  assert.equal(field.value, '<P>one</P>\n\n\n<p class="a">twox</p>\n<P>three</P>', 'the two beside it stay the page\'s, and a line stands where a changed block is');
  caretAfter('twox');
  view.dispatch(view.state.tr.delete(view.state.selection.from - 1, view.state.selection.from));
  assert.equal(field.value, html, 'the same block as it was, by hand');
  end(editor, field);
});

test('two blocks that are one to the editor and two to the page keep their own characters while nobody touches them', () => {
  const html = '<P>same</P>\n<p >same</p>\n<p>end</p>';
  const field = fieldOf(html);
  const editor = over(field);
  editor.typeAfter('end');
  assert.equal(field.value, html.replace('end', 'end!'));
  /** Written over and brought back, no one can say which of the two it is: the editor's own, and never the other's. */
  editor.typeAfter('same');
  editor.live.format('undo');
  assert.equal(field.value, '<p>same</p>\n<p >same</p>\n<p>end!</p>');
  end(editor, field);
});

test('a value from a script is read anew: nothing of the text before it comes back', () => {
  const field = fieldOf('<P CLASS=a>one</P><P>end</P>');
  const editor = over(field);
  editor.typeAfter('end');
  assert.equal(field.value, '<P CLASS=a>one</P>\n<p>end!</p>', 'CONTROL: the page\'s characters were there');
  field.value = '<p class="a">two</p>\n<p >end</p>';
  editor.live.adopt();
  editor.typeAfter('end');
  assert.equal(field.value, '<p class="a">two</p>\n<p>end!</p>');
  /** Nor by hand: the words that were there once are typed again, in a text of another writer. */
  field.value = '<p class="a">on</p>\n<p>end</p>';
  editor.live.adopt();
  editor.typeAfter('on', 'e');
  assert.equal(field.value, '<p class="a">one</p>\n<p>end</p>');
  end(editor, field);
});

test('another window\'s editor over the same field goes on with the page\'s characters', () => {
  const html = '<P CLASS=a>one</P><UL><LI>x</LI></UL><P>end</P>';
  const field = fieldOf(html);
  const first = over(field);
  first.typeAfter('end');
  const changed = field.value;
  assert.equal(changed, '<P CLASS=a>one</P><UL><LI>x</LI></UL>\n<p>end!</p>');
  first.live.release();
  const second = over(field);
  second.typeAfter('end!');
  assert.equal(field.value, changed.replace('end!', 'end!!'));
  second.live.format('undo');
  second.live.format('undo');
  assert.equal(field.value, html, 'undo goes on across the move');
  end(second, field);
});

test('what lossy left out does not come back by the page\'s characters', () => {
  const field = fieldOf('<P ONCLICK="go()" CLASS=a>one</P><P>end</P>');
  const editor = over(field, { lossy: () => true });
  editor.typeAfter('end');
  assert.equal(field.value, '<p class="a">one</p><p>end!</p>'.replace('><p>end', '>\n<p>end'));
  end(editor, field);
});

test('HTML with an element left open has no characters of its own, and is written right by the editor', () => {
  for (const [html, wanted] of [
    ['<p>one<p>two', '<p>one</p>\n<p>two!</p>'],
    ['<ul><li>one<li>two</ul>', '<ul><li>one</li><li>two!</li></ul>'],
    ['<b><p>one</b></p><p>two</p>', '<strong></strong><p><strong>one</strong></p>\n<p>two!</p>'],
  ]) {
    const field = fieldOf(html);
    const editor = over(field);
    editor.typeAfter('two');
    assert.equal(field.value.replace(/<(\/?)b>/g, '<$1strong>'), wanted, html);
    end(editor, field);
  }
});

test('a tag that never ends, with many values a slash is in, is read in no time', () => {
  const started = performance.now();
  assert.equal(placesOf(`<p ${'x=a/b/c '.repeat(2000)}"`, win.document.createElement('div')).size, 0);
  assert.ok(performance.now() - started < 2000, `${performance.now() - started} ms`);
});

const soupOf = (seed) => {
  let state = seed;
  const next = (below) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((state / 0x80000000) * below);
  };
  const pick = (from) => from[next(from.length)];
  const inline = ['b', 'strong', 'i', 'em', 's', 'del', 'a', 'span', 'small', 'code', 'mark', 'sub', 'q', 'font', 'button', 'label'];
  const blocks = ['p', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'div', 'section', 'pre', 'figure', 'figcaption', 'table', 'tr', 'td', 'dl', 'dt', 'details', 'x-card', 'center'];
  const attributes = ['class="a b"', 'id=i', "title='x>y'", 'data-vd-tip="t"', 'hidden', 'style="color:red"', 'HREF="/x"', '@click="go()"', 'start=3', 'lang=en'];
  const open = [];
  let id = 0;
  let out = '';
  for (let count = 2 + next(14); count > 0; count--) {
    const kind = next(12);
    if (kind < 4) out += pick([' w', 'w', '\n w ', 'w &amp; ', ' &nbsp;w']) + id++;
    else if (kind < 9) {
      const tag = pick(next(2) === 0 ? blocks : inline);
      out += `<${next(9) === 0 ? tag.toUpperCase() : tag}${next(3) === 0 ? ` ${pick(attributes)}` : ''}>`;
      if (next(8) > 0) open.push(tag);
    } else if (kind === 9) out += open.length > 0 ? `</${open.pop()}>` : '';
    else out += pick(kind === 10 ? ['<!-- c -->', '<br>', '<img src="/x.png">', '<hr>', '<!--more-->', '<img src=/y.png alt="">'] : ['\n', '  ', ' ']);
  }
  if (next(4) > 0) while (open.length > 0) out += `</${open.pop()}>`;
  return out;
};
const bodyOf = (html) => new win.DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html').body;

test('a text of many comments, or of many tags in one another, is read in its own time (CONTROL: it comes back as it was)', () => {
  const timed = (html) => {
    const field = fieldOf(html);
    const start = performance.now();
    const it = over(field);
    const took = performance.now() - start;
    it.typeAfter('Words');
    assert.equal(field.value, html.replace('Words', 'Words!'));
    end(it, field);
    return took;
  };
  const post = (blocks) => '<!-- wp:paragraph -->\n<p>Words</p>\n<!-- /wp:paragraph -->\n\n'.repeat(blocks);
  timed(post(1));
  /** With a second way to read a comment's end each block doubled it: 24 took 1.8 seconds, and a page of them never ended. */
  const few = timed(post(24));
  assert.ok(few < 600, `24 blocks: ${few} ms`);
  const comments = timed(`${'<!--a-->'.repeat(24)}<p>Words</p>`);
  assert.ok(comments < 600, `24 comments: ${comments} ms`);
  timed(post(400));
});

test('the places in a text of 8,000 tags in one another are found in no time', () => {
  /** Each run of words asked every open tag whether it is in a cell: 1,030 ms. */
  const html = `${'<div>a'.repeat(8000)}${'</div>'.repeat(8000)}`;
  const body = win.document.createElement('div');
  body.append(win.document.createElement('div'));
  const start = performance.now();
  placesOf(html, body);
  const took = performance.now() - start;
  assert.ok(took < 300, `${took} ms`);
});

test('a text whose tags say one thing and its nodes another has no places', () => {
  const sizeOf = (html) => {
    const body = bodyOf(html);
    body.normalize();
    return placesOf(html, body).size;
  };
  assert.equal(sizeOf('<p><b>x</b></p><table><tr><td>a</td></tr></table>w'), 3, 'CONTROL');
  assert.equal(sizeOf('<p><b>x</p></i><p>y</p>'), 0, 'the second is in bold, and its characters do not say so');
  assert.equal(sizeOf('w<table>x<tr><td>a</td></tr></table>'), 0, 'words that go before the table, into the words there');
  assert.equal(sizeOf('w<table><form>x</form></table>'), 0);
});

test('seeded texts: a place in the text is that of its node and of nothing else, read by itself', () => {
  let placed = 0;
  let texts = 0;
  for (const seed of extendSeeds([1, 1009, 20011]))
    for (let turn = 0; turn < 400; turn++) {
      const html = soupOf((seed + turn) * 104729);
      const body = bodyOf(html);
      body.normalize();
      const places = placesOf(html, body);
      if (places.size > 0) texts++;
      for (const [node, [from, to]] of places) {
        const alone = bodyOf(html.slice(from, to));
        alone.normalize();
        assert.ok(alone.childNodes.length === 1 && alone.firstChild.isEqualNode(node), `seed ${seed}, text ${turn}: ${JSON.stringify(html)}, ${JSON.stringify(html.slice(from, to))}`);
        placed++;
      }
    }
  assert.ok(texts > 200 && placed > 600, `too few to say: ${texts} texts, ${placed} places`);
});

test('a tag the parser drops, whose end tag ends the one around it: no word is written twice, and none goes with a block it is not in', () => {
  const html = '<form><form>A</form>B</form>C';
  const body = new win.DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html').body;
  assert.equal(body.childNodes.length, 2, 'CONTROL: kinds and number are what the tags say');
  assert.equal(placesOf(html, body).size, 0);
  const field = fieldOf(html);
  const it = over(field);
  it.typeAfter('C');
  assert.equal(field.value.replace(/<[^>]*>|\s/g, ''), 'ABC!');
  end(it, field);
});

test('a text that is a comment alone keeps it: after a letter and its undo, and as all the words are taken out', () => {
  for (const [html, kept] of [['<!--n-->', '<!--n-->'], ['<!--a--><p>x</p><!--b-->', '<!--a--><!--b-->'], ['<p>x</p>\n', '']]) {
    const field = fieldOf(html);
    const { live, view } = over(field);
    view.dispatch(view.state.tr.insertText('y', 1));
    assert.ok(field.value.includes('y'), `CONTROL: ${html}`);
    if (kept === html) assert.equal(live.format('undo'), true);
    else view.dispatch(view.state.tr.delete(1, view.state.doc.firstChild.nodeSize - 1));
    assert.equal(field.value, kept, html);
    end({ live }, field);
  }
});

test("an element of the page's by the name the editor holds others under is held as any other, with and without what the editor writes on it", () => {
  for (const its of ['<vera-held>x</vera-held>', '<vera-held html="<b>y</b>">x</vera-held>']) {
    const field = fieldOf(`<p>a ${its} b</p>`);
    const it = over(field);
    it.typeAfter(' b');
    const box = win.document.createElement('div');
    box.innerHTML = field.value;
    const wanted = win.document.createElement('div');
    wanted.innerHTML = `<p>a ${its} b!</p>`;
    assert.equal(box.innerHTML, wanted.innerHTML);
    end(it, field);
  }
});
