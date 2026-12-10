/**
 * **What may be drawn from a document that others wrote** (`packages/components/rich-text-editor/src/live/markup-check.ts`). Each way in has its row, and its CONTROL draws the same
 * answer with no check and shows what would have been: in a jsdom whose scripts run. That a pasted picture's `onerror` does not run before the check is an engine's to
 * say, and has its row in the browser suite with the element that pastes.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

/** The sources name each other as the build writes them, and the helpers by the name the build inlines. */
registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;
const { isSafeAddress, markupCheck } = await import('../packages/components/rich-text-editor/src/live/markup-check.ts');

const { window } = new JSDOM('<!doctype html><body></body>', { url: 'https://example.com/', runScripts: 'dangerously' });
/** No global DOMParser: the check parses by the document it is handed, as the field's realm has it. */
const { document } = window;

/** An answer drawn as ProseMirror's serializer does it, with no check at all. */
const draw = (answer) => {
  if (typeof answer === 'string') return document.createTextNode(answer);
  if (answer.nodeType) return answer;
  const [tag, ...rest] = answer;
  const node = document.createElement(tag);
  const own = typeof rest[0] === 'object' && rest[0] !== null && !Array.isArray(rest[0]) ? rest.shift() : {};
  /** `for…in`, as ProseMirror's renderSpec has it. */
  for (const name in own) if (own[name] !== null && own[name] !== undefined) node.setAttribute(name, own[name]);
  for (const child of rest) if (child !== 0) node.append(draw(child));
  return node;
};
const plain = markupCheck();
const { refused, badValue } = plain;
const clean = (html) => plain.clean(html, document);
const cleaned = (html, check = plain) => check.clean(html, document).innerHTML;

test('what a document is made of is let through, as a drawing and as a paste', () => {
  const answers = [
    'text',
    ['p', 0],
    ['aside', { 'data-callout': '', class: 'note' }, 0],
    ['a', { href: '/about', title: null }, 0],
    ['a', { href: 'mailto:a@example.com', target: '_blank', rel: 'noopener' }, 0],
    ['ol', { start: 3 }, ['li', { value: 4 }, 'x', ['strong', 0]]],
    ['img', { src: 'https://example.com/a.png', alt: '', width: 20 }],
    ['table', ['tbody', ['tr', ['td', { colspan: 2 }, 0]]]],
  ];
  for (const answer of answers) assert.equal(refused(answer), null, JSON.stringify(answer));
  const html = '<h2>A</h2><p>one <a href="#x" rel="nofollow">two</a></p><ul><li>three</li></ul><img src="a.png" alt="b">';
  assert.equal(cleaned(html), html);
});

test('1. an element that runs or loads is refused, named by a plugin or not (CONTROL: it runs)', () => {
  document.body.append(draw(['script', 'window.ran = 1']));
  assert.equal(window.ran, 1, 'CONTROL');
  for (const tag of ['script', 'iframe', 'object', 'embed', 'base', 'link', 'meta', 'style', 'template', 'svg', 'math', 'form', 'input', 'video', 'SCRIPT', 'http://www.w3.org/2000/svg use']) {
    assert.match(refused([tag, 0]) ?? '', /not allowed/, tag);
    assert.match(refused(['p', ['em', [tag, 0]]]) ?? '', /not allowed/, `${tag}, inside`);
  }
  for (const tag of ['script', 'iframe', 'object', 'embed', 'base', 'style', 'svg', 'noscript', 'xmp', 'plaintext', 'SCRIPT', 'a b', '']) assert.throws(() => markupCheck([tag]), /rich-text-editor-not-allowed/, tag);
  assert.equal(cleaned('<div>a<script>x</script><svg><a href="javascript:1">b</a></svg><style>p{}</style><template><p>c</p></template><form><button>d</button></form></div>'), '<div>ad</div>');
});

test('2. an attribute that runs, reaches out or is an address under another name is refused (CONTROL: the link would run)', () => {
  const tricky = 'java\tscript:window.ran=2';
  assert.equal(draw(['a', { href: tricky }, 'x']).protocol, 'javascript:', 'CONTROL: the engine reads past the tab');
  for (const value of [tricky, '\u0001javascript:1', 'JavaScript:1', 'data:text/html,x', 'vbscript:1', 'blob:https://example.com/x', 'file:///c:/x', 'https://[']) assert.equal(isSafeAddress(value), false, value);
  for (const value of ['', '#a', '?b', 'a/b:c', './a', '//example.com/x', 'HTTPS://example.com', 'tel:+1']) assert.equal(isSafeAddress(value), true, value);
  for (const name of ['onclick', 'onerror', 'srcdoc', 'srcset', 'formaction', 'action', 'ping', 'background', 'id', 'name', 'slot', 'is', 'xlink:href', 'http://www.w3.org/1999/xlink href', 'data', 'autofocus', 'HREF', '__proto__x', 'constructor', 'toString'])
    assert.match(refused(['a', { [name]: '/x' }, 0]) ?? '', /not allowed/, name);
  assert.match(refused(['a', { href: tricky }, 0]), /href/);
  for (const own of [{ target: '_top' }, { target: 'other' }, { rel: 'opener' }, { rel: 'nofollow OPENER' }]) assert.notEqual(refused(['a', own, 0]), null, JSON.stringify(own));
  assert.equal(refused(['a', { target: '_blank', rel: 'noopener' }, 0]), null);
  assert.equal(clean('<body onload="x" style="a:b" class="c">d').outerHTML, '<body>d</body>');
  assert.equal(cleaned('<a href="java&#9;script:1" onclick="x()" id="b" style="position:fixed" data-c="d">e</a>'), '<a data-c="d">e</a>');
  assert.equal(cleaned('<img src="data:image/png;base64,AA" srcset="https://example.com/x 2x" alt="a">'), '<img alt="a">');
});

test('style has one door: custom properties whose value passed a validate, and can load nothing (CONTROL: the overlay is drawn)', () => {
  assert.equal(draw(['p', { style: 'position:fixed;inset:0' }, 0]).style.position, 'fixed', 'CONTROL');
  const passed = (value) => ['red', '#ff0000', '10px', 'url(x)', 'red;position:fixed', '"a"', 'a\\b', 'image-set(x)', 'a/*b'].includes(value);
  assert.equal(refused(['p', { style: '--tone: red; --size:10px;' }, 0], passed), null);
  for (const style of ['color:red', '--tone: blue', '--a:url(x)', '--a:red;position:fixed', '--a:"a"', '--a:a\\b', '--a:image-set(x)', '--a:a/*b', '--a', '--a:'])
    assert.match(refused(['p', { style }, 0], passed) ?? '', /style/, style);
  assert.match(refused(['p', { style: '--tone: red' }, 0]) ?? '', /style/, 'with no validate nothing passed');
});

test('3. a value from a document that is no text: refused as an attribute, and as a child it passes the same list (CONTROL: an array is an element)', () => {
  const fromJson = JSON.parse('["img",{"src":"x","onerror":"window.ran=3"}]');
  assert.equal(draw(['p', fromJson]).firstChild.localName, 'img', 'CONTROL');
  assert.match(refused(['p', fromJson]), /onerror/);
  const merged = Object.assign({}, JSON.parse('{"__proto__":{"onclick":"window.ran=3"}}'));
  assert.deepEqual([Object.keys(merged), draw(['p', merged, 0]).getAttribute('onclick')], [[], 'window.ran=3'], 'CONTROL: no name of its own, and drawn');
  assert.match(refused(['p', merged, 0]) ?? '', /onclick/);
  assert.match(refused(['a', { href: ['/x'] }, 0]), /not text/);
  assert.match(refused(['a', { href: { toString: () => '/x' } }, 0]), /not text/);
  assert.match(refused(['p', JSON.parse('{"onclick":"x"}'), 0]), /onclick/);
  assert.equal(badValue({ a: 'x', b: 1, c: null, d: true }, {}), null);
  assert.equal(badValue({ a: 'x', b: ['img'] }, { b: {} }), 'b');
  assert.equal(badValue({ b: ['img'] }, { b: { validate: () => undefined } }), null, 'its own validate answers for it');
  assert.equal(badValue({ toString: {} }, {}), 'toString', 'no name of every object is a spec');
});

test('a drawing that is no array, or holds a node, is refused: what is in it is not seen', () => {
  const node = document.createElement('p');
  for (const answer of [node, { dom: node }, { dom: node, contentDOM: node }, null, undefined, 1, true, ['p', node], ['p', { dom: node }], ['p', {}, node], ['p', 0, null], []]) assert.notEqual(refused(answer), null, String(answer));
});

test('4. a paste is read in a document that runs nothing (CONTROL: in the page the handler is there)', () => {
  const html = '<img src="x" onerror="window.ran=4"><p>a</p>';
  const live = document.createElement('div');
  live.innerHTML = html;
  assert.equal(typeof live.firstChild.onerror, 'function', 'CONTROL');
  const body = clean(html);
  assert.deepEqual([body.ownerDocument.defaultView, body.innerHTML], [null, '<img src="x"><p>a</p>']);
});

test('a document no window shows is refused by name, never parsed by another realm (CONTROL: the page\'s document parses)', () => {
  assert.equal(plain.clean('<p>a</p>', document).innerHTML, '<p>a</p>', 'CONTROL');
  /** A global parser present, as a page has one: refused all the same. */
  globalThis.DOMParser = window.DOMParser;
  try {
    assert.throws(() => plain.clean('<p>a</p>', document.implementation.createHTMLDocument('')), /rich-text-editor-no-window/);
  } finally {
    delete globalThis.DOMParser;
  }
});

test('an unknown element goes and its text stays, at any depth; comments go', () => {
  assert.equal(cleaned('<font color="red">a<o:p>b<blink><em>c</em></blink></o:p></font><!--[if mso]>d<![endif]-->'), 'ab<em>c</em>');
  assert.equal(cleaned(`<font>${'<b></b>'.repeat(150_000)}</font>`).length, 7 * 150_000, 'more children than a call takes arguments');
  assert.equal(cleaned('<center><center><script>x</script><p onclick="x">a</p></center></center>'), '<p>a</p>');
});

test('a plugin names an element and has its attributes; ours keep their kind, and no name that reaches out', () => {
  const video = markupCheck(['video']);
  assert.equal(video.refused(['video', { src: '/a.mp4', controls: '' }]), null);
  assert.match(video.refused(['video', { src: 'data:video/mp4,x' }]), /src/);
  assert.match(video.refused(['video', { poster: 'javascript:1' }]), /poster/);
  const card = markupCheck([{ tag: 'price-card', attributes: { plan: 'text', link: 'url' } }]);
  assert.equal(card.refused(['price-card', { plan: 'pro', link: '/x' }]), null);
  assert.match(card.refused(['price-card', { link: 'javascript:1' }]), /link/);
  assert.equal(cleaned('<price-card plan="pro" link="javascript:1" onclick="x">a</price-card>', card), '<price-card plan="pro">a</price-card>');
  assert.equal(cleaned('<price-card plan="pro">a</price-card>'), 'a', 'CONTROL: not named, it goes');
  assert.match(markupCheck([{ tag: 'a', attributes: { href: 'text' } }]).refused(['a', { href: 'javascript:1' }]), /href/);
  assert.equal(Object.assign(document.createElement('area'), { href: 'javascript:1' }).protocol, 'javascript:', 'CONTROL: an area has an address too');
  for (const name of ['href', 'src', 'poster', 'cite']) assert.notEqual(markupCheck([{ tag: 'area', attributes: { [name]: 'text' } }]).refused(['area', { [name]: 'javascript:1' }]), null, name);
  for (const name of ['onclick', 'style', 'id', 'slot', 'srcdoc', 'formaction', 'a b', 'Plan']) assert.throws(() => markupCheck([{ tag: 'price-card', attributes: { [name]: 'text' } }]), /rich-text-editor-not-allowed/, name);
});
