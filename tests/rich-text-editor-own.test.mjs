/**
 * **What the page's own HTML may keep in the rich text editor**: the table by name and the checks it names, pure, from source. Every name and pattern in the
 * table is driven with a value that stays and one that does not, so a name taken out of it is red here; what is in no row is kept, and shown nowhere.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/components-utils') return next(new URL('../packages/components-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;
const { TABLE, isKeepable, isShown } = await import(new URL('../packages/components/rich-text-editor/src/live/own.ts', import.meta.url).href);

const SCRIPT = 'javascript:go()';
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
/** Of each kind of value: what stays and what does not, on a `<p>`. */
const VALUES = {
  refused: { stays: [], goes: ['', 'x()', '/x'] },
  any: { stays: ['', 'x', SCRIPT, 'data:text/html,x'], goes: [] },
  address: { stays: ['', '/x', '#x', 'https://a.b/', 'mailto:a@b.c', 'tel:1'], goes: [SCRIPT, PIXEL, 'data:text/html,x', 'blob:https://a.b/x', 'file:///x'] },
  picture: { stays: ['/x.png', 'https://a.b/x.png'], goes: [SCRIPT, 'data:text/html,x'] },
  candidates: { stays: ['/x.png', '/x.png 1x, /y.png 2x', `${PIXEL} 1x, /y.png 2x`], goes: [SCRIPT, `/x.png 1x, ${SCRIPT} 2x`, 'data:text/html,x 1x'] },
  addresses: { stays: ['/x', '/x https://a.b/y'], goes: [SCRIPT, `/x ${SCRIPT}`, PIXEL] },
  style: { stays: ['color: red', 'background: url(/x.png)'], goes: [`background: url(${SCRIPT})`] },
  rel: { stays: ['me', 'nofollow author'], goes: ['opener', 'me OPENER'] },
  other: { stays: ['', 'x', '/x', PIXEL], goes: [SCRIPT, 'vbscript:x', 'data:text/html,x'] },
};
/** Every name of the table by its kind and by whether it is shown, written here again: the two must agree, so a name lost from the table is red. */
const NAMES = {
  refused: ['on*', 'srcdoc'],
  address: ['href', 'action', 'formaction', 'cite', 'data', 'longdesc', 'manifest', 'xlink:href'],
  picture: ['src', 'poster', 'background'],
  candidates: ['srcset', 'imagesrcset'],
  addresses: ['ping'],
  style: ['style'],
  rel: ['rel'],
  any: ['class', 'lang', 'dir', 'align', 'width', 'height', 'start', 'reversed', 'type', 'value', 'title', 'alt', 'aria-*', 'placeholder', 'label', 'content', 'summary', 'abbr'],
  other: ['*'],
};
const SHOWN = ['class', 'lang', 'dir', 'align', 'width', 'height', 'start', 'reversed'];
const ON_LISTS = ['type', 'value'];
/** In no row: kept, not shown, and still no script's address. */
const REST = ['id', 'name', 'target', 'role', 'hidden', 'inert', 'contenteditable', 'tabindex', 'accesskey', 'draggable', 'autofocus', 'spellcheck', 'translate', 'popover', 'popovertarget', 'command', 'commandfor', 'form', 'slot', 'part', 'is', 'nonce',
  'itemprop', 'xmlns', 'data-x', 'data-vd-motion', 'data-vd-on-click', 'data-app-vd-tip', 'data-vm-motion', 'data-vera-part', 'data-format', 'data-href', '@click', 'x-on:click', 'hx-on:click', 'v-if', ':class', '_', 'zzz'];

test('every name of the table does what its row says, by exact count', () => {
  const listed = Object.entries(NAMES).flatMap(([value, names]) => names.map((name) => `${value} ${name}`));
  assert.equal(listed.length, 37);
  assert.deepEqual(TABLE.flatMap(({ names, value }) => names.split(' ').map((name) => `${value} ${name}`)).sort(), [...listed].sort());
  let asked = 0;
  for (const [value, names] of Object.entries(NAMES))
    for (const name of [...names.filter((each) => each !== '*').map((each) => each.replace('*', 'zzz')), ...(value === 'other' ? REST : [])]) {
      for (const each of VALUES[value].stays) assert.equal(isKeepable('p', name, each), true, `${name}=${each} stays`);
      for (const each of VALUES[value].goes) assert.equal(isKeepable('p', name, each), false, `${name}=${each} is refused`);
      asked++;
    }
  assert.equal(asked, 36 + REST.length);
});

test('what is shown is the short list and nothing else', () => {
  for (const name of [...Object.values(NAMES).flat().filter((each) => each !== '*').map((each) => each.replace('*', 'label')), ...REST]) {
    assert.equal(isShown('p', name), SHOWN.includes(name), `${name} on a <p>`);
    assert.equal(isShown('li', name), SHOWN.includes(name) || ON_LISTS.includes(name), `${name} on an <li>`);
  }
});

test('a handler is refused by any name that begins with on', () => {
  for (const name of ['onclick', 'onfocusin', 'onzzz', 'on']) assert.equal(isKeepable('p', name, 'x()'), false, name);
  /** The parser gives no capitals: a document that comes as JSON can, and none is a name. */
  for (const name of ['ONCLICK', 'onClick', 'a b', 'a>b', 'a/b', 'a=b', '', 'a\0', 'a\nonclick']) assert.equal(isKeepable('p', name, ''), false, JSON.stringify(name));
  assert.equal(isKeepable('p', 'data-on-click', 'x()'), true, 'CONTROL');
});

test('a script\'s address is seen as the engine reads it, in every name that holds one', () => {
  const spelled = ['JavaScript:go()', 'java\tscript:go()', 'java\nscript:go()', ' javascript:go()', '\u0001javascript:go()'];
  for (const name of [...NAMES.address, ...NAMES.picture, ...NAMES.addresses, ...NAMES.candidates, 'data-href', 'id'])
    for (const each of spelled) {
      /** Words are cut at a tab and a new line, so a word cut there is no script's address: neither is it to the engine. */
      if (/[\t\n]/.test(each) && (name === 'ping' || name.endsWith('srcset'))) continue;
      assert.equal(isKeepable('a', name, each), false, `${name}=${JSON.stringify(each)}`);
    }
  for (const name of [...NAMES.address, ...NAMES.picture, 'data-href']) assert.equal(isKeepable('a', name, '/javascript:'), true, `CONTROL: a path in ${name}`);
  assert.equal(isKeepable('p', 'title', 'javascript: the good parts'), true, 'a name that holds prose');
});

test('a document in an address is refused under a name nobody knows, and a picture is not', () => {
  for (const type of ['text/html', 'TEXT/HTML', ' text/html', 'application/xhtml+xml', 'text/xml', 'application/xml'])
    for (const rest of [',x', ';base64,eA==', ';charset=utf-8,x']) assert.equal(isKeepable('div', 'data-src', `data:${type}${rest}`), false, type + rest);
  for (const type of ['image/svg+xml', 'image/png', 'text/plain', 'application/json']) assert.equal(isKeepable('div', 'data-src', `data:${type},x`), true, `CONTROL: ${type}`);
});

test('a picture may be written in the address of an img, a poster and a background, and in no other src', () => {
  for (const [tag, name] of [['img', 'src'], ['video', 'poster'], ['table', 'background']]) assert.equal(isKeepable(tag, name, PIXEL), true, `${tag} ${name}`);
  for (const [tag, name] of [['audio', 'src'], ['a', 'href']]) assert.equal(isKeepable(tag, name, PIXEL), false, `${tag} ${name}`);
  assert.equal(isKeepable('img', 'src', 'data:text/html,x'), false);
});

test('each address of a srcset and a ping is looked at, not the first alone', () => {
  for (const bad of [`/a.png, ${SCRIPT}`, `/a.png 1x, /b.png 2x, ${SCRIPT} 3x`, `/a.png (x, y) 1x, ${SCRIPT}`, `/a.png,, ${SCRIPT}`, `${PIXEL}, ${SCRIPT}`]) assert.equal(isKeepable('img', 'srcset', bad), false, bad);
  assert.equal(isKeepable('img', 'srcset', `/a.png 1x, /b.png 2x, ${PIXEL} 3x`), true, 'CONTROL: the comma in a data: address ends nothing');
  assert.equal(isKeepable('a', 'ping', `/a /b ${SCRIPT}`), false);
  assert.equal(isKeepable('a', 'ping', '/a /b /c'), true, 'CONTROL');
});

test('a style is read with its escapes and its comments undone', () => {
  for (const bad of [
    'background: u\\72l(javascript:go())',
    'background: u\\000072 l("javascript:go()")',
    'background: url( \'JAVASCRIPT:go()\' )',
    'background: url(java\\script:go())',
    'background: u/**/rl(javascript:go())',
    'width: expression(go())',
    'width: 1px expression (go())',
    'width: exp/* x */ression(go())',
    'behavior: url(/x.htc)',
    'color: red; behavior : url(/x.htc)',
    '-moz-binding: url(/x.xml#x)',
  ])
    assert.equal(isKeepable('p', 'style', bad), false, bad);
  for (const good of ['background: url(/x.png)', 'background: url("https://a.b/javascript:x.png")', 'scroll-behavior: smooth', 'overscroll-behavior: none', '--x: 1; color: var(--x)', 'content: "\\201C"', 'not a style at all'])
    assert.equal(isKeepable('p', 'style', good), true, `CONTROL: ${good}`);
});
