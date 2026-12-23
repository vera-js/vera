/**
 * **What the page's own HTML has and the schema does not name**, through the live rich text module in jsdom, from source: it comes back in the value, little of it is
 * in the editor, what runs keeps the textarea by name, and none of it comes from a paste. What a kernel on the page makes of the editor, and real keys, are the
 * browser suite's.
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

const { DOMParser: ProseParser } = await import('prosemirror-model');
const { TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive, isKept } = await import(new URL('live/live.ts', SRC).href);
const { TABLE, isShown } = await import(new URL('live/own.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const make = (html, given = {}) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT, ...given });
  field.after(live.view.dom);
  const view = live.prose;
  const at = (text) => {
    let found = -1;
    view.state.doc.descendants((node, pos) => {
      if (found === -1 && node.isText && node.text.includes(text)) found = pos + node.text.indexOf(text);
    });
    assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
    return found;
  };
  const caret = (text) => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at(text) + text.length)));
  const type = (text, words) => view.dispatch(view.state.tr.insertText(words, at(text) + text.length));
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { field, live, view, at, caret, type, done };
};
/** The value after a letter in the last paragraph, `end`, and one at the end of `x` where the text has one: so both kinds of block are written again. */
const written = (html, given) => {
  const editor = make(`${html}\n<p>end</p>`, given);
  editor.type('end', '!');
  const { value } = editor.field;
  assert.ok(value.endsWith('\n<p>end!</p>'), `CONTROL: the letter is in ${value}`);
  editor.done();
  return value.slice(0, -'\n<p>end!</p>'.length);
};
const keptOf = (html) => {
  try {
    make(html).done();
    return null;
  } catch (error) {
    if (!isKept(error)) throw error;
    return error.kept;
  }
};
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

test('an element of each kind comes back with every attribute it had', () => {
  const bag = 'class="a b" id="i" data-vd-motion="fade" @click="go()" hidden="" style="color:red;position:fixed"';
  const texts = [
    `<p ${bag}>x</p>`,
    `<h3 ${bag}>x</h3>`,
    `<blockquote ${bag}><p ${bag}>x</p></blockquote>`,
    `<ul ${bag}><li ${bag}><p ${bag}>x</p></li></ul>`,
    `<ol start="3" type="a" reversed="" ${bag}><li value="3">x</li></ol>`,
    `<pre ${bag}><code ${bag}>x</code></pre>`,
    `<hr ${bag}>`,
    `<p>a<br ${bag}>b</p>`,
    `<figure ${bag}><img src="/x.png" alt="y" width="3" ${bag}><figcaption ${bag}>x</figcaption></figure>`,
    `<p><a href="/x" ${bag}>x</a></p>`,
    ...['strong', 'b', 'em', 'i', 's', 'del', 'code'].map((tag) => `<p>a <${tag} ${bag}>x</${tag}> b</p>`),
    '<p><b>a <i>b</i> c</b></p>',
    '<p id="twice">a</p>\n<p id="twice">b</p>',
  ];
  assert.equal(texts.length, 19);
  for (const text of texts) assert.equal(written(text), text);
});

test('an item\'s and a quote\'s first words come back with no <p> where they had none', () => {
  for (const text of ['<ul><li>a</li><li><p>b</p></li><li></li></ul>', '<ul><li>a<ul><li>b</li></ul></li></ul>', '<blockquote>a</blockquote>', '<blockquote><strong>a</strong> b</blockquote>']) assert.equal(written(text), text);
});

test('a text that is one run of words with no tag around it comes back so, while it is one plain paragraph', () => {
  for (const [text, edited] of [
    ['Slow <em>bread</em>', 'Slow <em>bread!</em>'],
    ['Slow <em class="x" id="i">bread</em>', 'Slow <em class="x" id="i">bread!</em>'],
    ['<a href="/x">Slow</a> bread', '<a href="/x">Slow</a> bread!'],
    ['bread', 'bread!'],
    ['Slow <em>bread</em>\n<!-- end -->', 'Slow <em>bread!</em>\n<!-- end -->'],
    /** CONTROL */
    ['<p>Slow <em>bread</em></p>', '<p>Slow <em>bread!</em></p>'],
    ['', null],
  ]) {
    const { view, field, live, type, done } = make(text);
    if (edited === null) {
      view.dispatch(view.state.tr.insertText('x'));
      assert.equal(field.value, '<p>x</p>', 'an empty text says nothing of the next one');
    } else {
      type('bread', '!');
      assert.equal(field.value, edited);
      live.format('undo');
      assert.equal(field.value, text);
    }
    done();
  }
});

test('with a second block, or as one of another kind, that text has its tags; one plain paragraph again, it has none', () => {
  const { view, field, live, caret, done } = make('Slow <em>bread</em>');
  const key = (name) => view.dom.dispatchEvent(new win.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  caret('bread');
  key('Enter');
  assert.equal(field.value, '<p>Slow <em>bread</em></p>\n<p></p>');
  key('Backspace');
  assert.equal(field.value, 'Slow <em>bread</em>', 'taken away by hand');
  key('Enter');
  live.format('undo');
  assert.equal(field.value, 'Slow <em>bread</em>', 'and by an undo');
  live.format('heading', '2');
  assert.equal(field.value, '<h2>Slow <em>bread</em></h2>');
  live.format('undo');
  assert.equal(field.value, 'Slow <em>bread</em>');
  /** What a script writes says it anew. */
  field.value = '<p>Slow <em>bread</em></p>';
  caret('bread');
  view.dispatch(view.state.tr.insertText('!'));
  assert.equal(field.value, '<p>Slow <em>bread!</em></p>');
  done();
});

test('a plugin\'s elements keep theirs with no word from it, and what its drawing writes is its own', () => {
  const note = (keeps) => ({
    name: 'note',
    elements: ['x-note'],
    nodes: { note: { group: 'block', content: 'block+', attrs: { tone: { default: null } }, ...keeps, parseDOM: [{ tag: 'x-note', getAttrs: (at) => ({ tone: at.getAttribute('data-tone') }) }], toDOM: (node) => ['x-note', { class: 'note', 'data-tone': node.attrs.tone }, 0] } },
    commands: { tone: (value) => (state, dispatch) => (dispatch?.(state.tr.setNodeAttribute(0, 'tone', value ?? null)), true) },
  });
  const text = '<x-note class="note big" data-tone="warm" id="n"><p>x</p></x-note>';
  assert.equal(written(text, { plugins: [note()] }), text);
  const { live, field, done } = make(text, { plugins: [note()] });
  live.format('tone');
  assert.equal(field.value, '<x-note class="note big" id="n"><p>x</p></x-note>', 'taken off by its command, it does not come back from what the page wrote');
  done();
  assert.throws(() => make('', { plugins: [{ name: 'mine', marks: { glow: { attrs: { own: {} }, toDOM: () => ['mark', 0] } } }] }), /"own" is the core's and mine's/);
});

test('nothing outside the short list is in the editor, over every name in the table', () => {
  const names = [...TABLE.flatMap(({ names: each }) => each.split(' ')).filter((name) => name !== '*' && name !== 'on*' && name !== 'srcdoc').map((name) => name.replace('*', 'hidden')), 'id', 'name', 'target', 'role', 'hidden', 'contenteditable', 'tabindex', 'autofocus',
    'popover', 'slot', 'is', 'data-x', 'data-vd-motion', 'data-app-vd-tip', 'data-vera-part', 'data-format', '@click', 'onclicked-not'.slice(2)];
  assert.ok(names.length > 40, 'a floor on the names');
  const all = names.map((name) => `${name}="${name === 'style' ? 'color: red' : '1'}"`).join(' ');
  const { view, field, type, done } = make(`<p ${all}>x</p><ol ${all}><li ${all}><p>y</p></li></ol><p><b ${all}>z</b></p>`);
  const shown = new Set();
  for (const element of view.dom.querySelectorAll('*'))
    for (const { name } of element.attributes) {
      assert.ok(name === 'style' || isShown(element.localName, name), `${name} on <${element.localName}>`);
      shown.add(name);
    }
  assert.deepEqual([...shown].sort(), ['align', 'class', 'dir', 'height', 'lang', 'reversed', 'start', 'style', 'type', 'value', 'width']);
  type('x', '!');
  const back = win.document.createElement('div');
  back.innerHTML = field.value;
  for (const element of [back.querySelector('p'), back.querySelector('li'), back.querySelector('b')]) assert.deepEqual([...element.attributes].map(({ name }) => name).sort(), [...names].sort(), `CONTROL: all of them in the value, on <${element.localName}>`);
  done();
});

test('of a style the editor shows a short list of declarations, none that loads; the value has it as written', () => {
  const shownOf = (style, tag = 'p') => {
    const text = tag === 'img' ? `<figure><img src="/x.png" alt="" style="${style}"><figcaption></figcaption></figure>` : `<p style="${style}">x</p>`;
    assert.equal(written(text), text);
    const { view, done } = make(text);
    const { style: got } = view.dom.querySelector(tag);
    const names = Array.from({ length: got.length }, (_, i) => got[i]);
    done();
    return names;
  };
  assert.deepEqual(shownOf('color:red;letter-spacing:1px;text-align:center'), ['color', 'letter-spacing', 'text-align']);
  assert.deepEqual(shownOf('position:fixed;z-index:9;float:left;display:none;visibility:hidden;opacity:0;pointer-events:none;user-select:none;white-space:nowrap;text-wrap-mode:nowrap;animation:x 1s;transition:all 1s;transform:none;margin:9px;width:1px'), []);
  assert.deepEqual(shownOf('background-image:url(/x.png);border-image-source:url(/x.png)'), []);
  assert.ok(shownOf('width:3px;height:4px;position:fixed', 'img').join() === 'width,height');
});

test('what runs keeps the textarea and is named, on any element; lossy opens it without', () => {
  const rows = [
    ['<p onclick="x()">x</p>', ['onclick']],
    ['<P ONCLICK=x() OnFocusIn=y()>x</P>', ['onclick', 'onfocusin']],
    ['<ul><li onzzz="">x</li></ul>', ['onzzz']],
    ['<p><b srcdoc="x">x</b></p>', ['srcdoc']],
    ['<pre><code onclick="x()">x</code></pre>', ['onclick']],
    ['<figure><img src="/x.png" alt="" onerror="x()"><figcaption onclick="x()">x</figcaption></figure>', ['onerror', 'onclick']],
    ['<p style="background:u\\72l(javascript:x())">x</p>', ['style']],
    ['<p data-href="java&#10;script:x()">x</p>', ['data-href']],
    ['<p><a href="/x" rel="opener">x</a></p>', ['rel']],
    ['<p><a href="/x" ping="/a javascript:x()">x</a></p>', ['ping']],
    ['<figure><img src="/x.png" alt="" srcset="/x.png 1x, javascript:x() 2x"><figcaption></figcaption></figure>', ['srcset']],
  ];
  for (const [text, names] of rows) {
    assert.deepEqual(keptOf(text), names, text);
    const { view, field, done } = make(`${text}<p>end</p>`, { lossy: () => true });
    view.dispatch(view.state.tr.insertText('!', view.state.doc.content.size - 1));
    const back = win.document.createElement('div');
    back.innerHTML = field.value;
    for (const name of names) assert.equal(back.querySelector(`[${name}]`) ?? view.dom.querySelector(`[${name}]`), null, `${name} of ${text}`);
    done();
  }
  for (const text of ['<p data-on-click="x()">x</p>', '<p title="javascript: the good parts">x</p>', '<p><a href="/javascript:">x</a></p>']) assert.equal(keptOf(text), null, `CONTROL: ${text}`);
});

test('a comment or a style that begins the text is not lost with no word: the comment comes back, the style is named', () => {
  assert.equal(written('<!-- first --><p>x</p>'), '<!-- first --><p>x</p>');
  assert.deepEqual(keptOf('<style>p{margin:0}</style><p>x</p>'), ['<style>']);
});

test('what stands between two blocks and after the last is in the document: written as it was, moved with its block, and undone', () => {
  const text = '\n<!-- wp:paragraph -->\n<p>one</p>\n<!-- /wp:paragraph -->\n\n<!--more--><p>two</p>\n\n\n<p>three</p>\n<!-- end -->\n';
  const { live, field, type, caret, done } = make(text);
  type('two', '!');
  assert.equal(field.value, text.replace('two', 'two!'));
  caret('three');
  live.format('move-up');
  assert.equal(field.value, '\n<!-- wp:paragraph -->\n<p>one</p>\n\n\n<p>three</p>\n<!-- /wp:paragraph -->\n\n<!--more--><p>two!</p>\n<!-- end -->\n');
  live.format('undo');
  live.format('undo');
  assert.equal(field.value, text);
  done();
  /** Where the page had nothing between two blocks there is one new line, as before. */
  const bare = make('<p>one</p><p>two</p>');
  bare.type('two', '!');
  assert.equal(bare.field.value, '<p>one</p>\n<p>two!</p>');
  bare.done();
});

test('a comment and a name of any shape the parser reads open the editor and read back the same', () => {
  const bodyOf = (html) => new win.DOMParser().parseFromString(`<body>${html}`, 'text/html').body;
  const texts = ['<!>', '<!->', '<!-->', '<!--->', '<!---->', '<!-- a --!>', '<!-- a ->- b --->', '<!-- <!-- a -->', '<?php x ?>', '<!x-->', '<!x--!>', '</ x>'];
  for (const each of texts) {
    const text = `${each}<p>a</p>${each}<p>b</p>${each}`;
    const comments = (html) => [...bodyOf(html).childNodes].filter((node) => node.nodeType === 8).map((node) => node.data);
    assert.equal(comments(text).length, 3, `CONTROL: ${each}`);
    const { field, type, done } = make(text);
    type('b', '!');
    assert.deepEqual(comments(field.value), comments(text), each);
    assert.equal(bodyOf(field.value).querySelectorAll('*').length, 2, each);
    done();
  }
  for (const name of ['"a"', "'", '<b', '=a', '{{x', 'é', 'É', '\u00a0a', '[a]', '(a)', '#a', '*a', 'a.b:c'] ) assert.deepEqual([...bodyOf(written(`<p ${name}="1">x</p>`)).firstChild.attributes].map((each) => [each.name, each.value]), [[name, '1']], name);
});

test('a script\'s value with another end is taken in while the person types, and undone by itself', () => {
  const { live, field, type, done } = make('<p>one</p>');
  field.value = '<p>one</p>\n<!--more-->';
  type('one', '!');
  assert.equal(field.value, '<p>one!</p>\n<!--more-->');
  live.format('undo');
  assert.equal(field.value, '<p>one!</p>');
  live.format('undo');
  assert.equal(field.value, '<p>one</p>');
  field.value = '<!--first-->\n<p class="new">one two</p>\n';
  type('one', '?');
  assert.equal(field.value, '<!--first-->\n<p class="new">one two?</p>\n', 'a class and words at once are one change, and what was typed in it comes after');
  done();
});

test('a document from JSON is held to the same rules: a handler, a tag and an element inside that are not its own, words between two blocks', () => {
  const { view, done } = make('<p>x</p>');
  const { schema } = view.state;
  done();
  const block = (type, own, rest = {}) => ({ type: 'doc', content: [{ type, attrs: { ...rest, own }, content: [] }] });
  const marked = (type, own) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type, attrs: { own } }] }] }] });
  const figure = (inner) => block('figure', { attributes: [], inner }, { src: '/x.png', alt: '' });
  const read = (json) => schema.nodeFromJSON(json).check();
  for (const json of [
    block('paragraph', { attributes: [['onclick', 'x()']] }),
    block('paragraph', { attributes: [['ONCLICK', 'x()']] }),
    block('paragraph', { attributes: [['a onclick', 'x()']] }),
    block('paragraph', { attributes: [['class', ['x']]] }),
    block('paragraph', { attributes: 'class' }),
    block('paragraph', { tag: 'script', attributes: [] }),
    block('paragraph', { tag: 'b', attributes: [] }),
    block('paragraph', { attributes: [], more: 1 }),
    block('paragraph', { attributes: [], before: 'words' }),
    block('paragraph', { attributes: [], before: '<!--><img src=x onerror=go()>-->' }),
    block('paragraph', { attributes: [], before: '<!-- a --!><img src=x onerror=go()>-->' }),
    block('paragraph', { attributes: [], before: '<!-- open' }),
    block('paragraph', 'own'),
    block('paragraph', []),
    marked('strong', { tag: 'script', attributes: [] }),
    marked('strong', { tag: 'iframe', attributes: [] }),
    marked('strong', { attributes: [['onclick', 'x()']] }),
    figure({ '[': [['id', 'x']] }),
    figure({ script: [['id', 'x']] }),
    figure({ img: [['onerror', 'x()']] }),
    { ...block('paragraph', null), attrs: { after: '<p>x</p>' } },
  ])
    assert.throws(() => read(json), /refuses a value/, JSON.stringify(json));
  for (const json of [block('paragraph', { attributes: [['class', 'x']], before: '\n<!-- a --><!---->\n' }), marked('strong', { tag: 'b', attributes: [['id', 'x']] }), figure({ img: [['id', 'x']], figcaption: [['id', 'y']] }), { ...block('paragraph', null), attrs: { after: '\n<!--more-->' } }])
    assert.doesNotThrow(() => read(json), `CONTROL: ${JSON.stringify(json)}`);
});

const paste = (html, into = '<p>one</p>') => {
  const { view, field, done } = make(into);
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, view.state.doc.content.size - 1)));
  view.pasteHTML(html, new win.Event('paste'));
  const { value } = field;
  const bags = JSON.stringify(view.state.doc.toJSON()).match(/"own":(?!null)/g)?.length ?? 0;
  done();
  return { value, bags };
};

test('a paste brings none of it, in its HTML or in what ProseMirror reads beside it', () => {
  const html = '<h2 class="x" id="i" style="color:red" data-vd-motion="fade">two</h2><p class="y">three <b class="z">four</b></p>';
  assert.deepEqual(paste(html), { value: '<p>onetwo</p>\n<p>three <strong>four</strong></p>', bags: 0 });
  assert.equal(written(html.replace('</h2>', '</h2>\n')), html.replace('</h2>', '</h2>\n'), 'CONTROL: the same as the page\'s own text keeps them');
  const named = (...attributes) => paste(`<p data-pm-slice="1 1 ${JSON.stringify(['ordered_list', { start: 77, own: { attributes } }, 'list_item', null]).replaceAll('"', '&quot;')}">two</p>`, '');
  const { value, bags } = named(['class', 'theirs'], ['id', 'theirs']);
  assert.match(value, /<ol start="77">/, 'CONTROL: the nodes it names are made, with what it says of them');
  assert.equal(value.includes('theirs'), false, value);
  assert.equal(bags, 0);
  assert.deepEqual(named(['class', 'theirs'], ['onclick', 'x()']), { value: '<p>two</p>', bags: 0 }, 'one that holds what runs is refused as its node is made');
});

test('an element that is not of the page\'s text gives none, as one the browser makes where a person types', () => {
  const { view, done } = make('<p class="x">one</p>');
  const made = win.document.createElement('div');
  made.innerHTML = '<p class="x" id="i">one <b class="y">two</b></p>';
  assert.equal(JSON.stringify(ProseParser.fromSchema(view.state.schema).parse(made)).match(/"own":(?!null)/g), null);
  assert.equal(JSON.stringify(view.state.doc).match(/"own":(?!null)/g)?.length, 1, 'CONTROL');
  done();
});

test('the last lock on what stands between two blocks: words there are not written, whatever put them there', () => {
  const { view, field, type, done } = make('<p>one</p><!--a--><p>two</p><!--b-->');
  type('two', '!');
  assert.equal(field.value, '<p>one</p><!--a--><p>two!</p><!--b-->', 'CONTROL');
  /** The engine asks `validate` as a node is made, so only a page's own code can still do this. */
  view.state.doc.child(1).attrs.own.before = '<img src=x onerror=go()>';
  view.state.doc.attrs.after = '<img src=x onerror=go()>';
  type('two!', '?');
  assert.equal(field.value, '<p>one</p>\n<p>two!?</p>');
  done();
});

test('a block dragged inside the editor keeps what is its own', () => {
  const { view, done } = make('<p class="x">one</p>');
  const slice = view.state.doc.slice(0, view.state.doc.content.size);
  const pasted = () => {
    let got = slice;
    view.someProp('transformPasted', (turn) => void (got = turn(got, view, false)));
    return got.content.firstChild.attrs.own;
  };
  assert.equal(pasted(), null, 'CONTROL: the same slice, from elsewhere');
  view.dragging = { slice, move: true };
  assert.deepEqual(pasted(), { attributes: [['class', 'x']] });
  view.dragging = null;
  done();
});

test('a picture written in its own address opens from the page\'s text and is drawn; not from a paste, and not by the command', () => {
  const text = `<figure><img src="${PIXEL}" alt="a"><figcaption>x</figcaption></figure>`;
  assert.equal(written(text), text);
  const { view, live, caret, done } = make(`${text}<p>end</p>`);
  assert.equal(view.dom.querySelector('figure img')?.getAttribute('src'), PIXEL);
  caret('end');
  assert.equal(live.format('image', PIXEL), false);
  done();
  assert.equal(paste(`<p>a</p><img src="${PIXEL}" alt="a"><p>b</p>`).value.includes('data:'), false);
  assert.equal(paste('<p>a</p><img src="/x.png" alt="a"><p>b</p>').value.includes('/x.png'), true, 'CONTROL');
  assert.deepEqual(keptOf('<figure><img src="data:text/html,x" alt="a"></figure>')?.includes('src'), true);
});
