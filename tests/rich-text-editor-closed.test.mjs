/**
 * **What the editors ask a parsed page for** (`packages/components/rich-text-editor/src/live/closed.ts`). A form gives its named fields in place of its own
 * properties, so a form with a field of a name in `ASKED` is held whole. The list is worth what it holds: here every name that ProseMirror's parser and our own
 * readers ask a node for is looked up in it, from their sources, so an update of ProseMirror that asks for one more is red. jsdom gives no field in place of a form's
 * own property, so what is lost without it is in `tests/browser/rich-text-editor-named-fields.test.js`.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';

registerHooks({ resolve: (specifier, context, next) => next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context) });
const { window } = new JSDOM('<form></form>');
globalThis.Node = window.Node;
const COMPONENTS = new URL('../packages/components/', import.meta.url);
const { ASKED, closedIn } = await import(new URL('rich-text-editor/src/live/closed.ts', COMPONENTS).href);
const { bodyOf, nameless } = await import('../packages/components-utils/src/parsed-body.ts');

const bare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$|\s\/\/ .*$/gm, '');
const live = (name) => bare(readFileSync(new URL(`rich-text-editor/src/live/${name}.ts`, COMPONENTS), 'utf8'));
const form = window.document.querySelector('form');
/** Every name in `text` that a form has of its own: written `.name`, or taken out by `const { name } =`. */
const namesIn = (text) => {
  const written = [...text.matchAll(/\.(\w+)/g)].map(([, name]) => name);
  const taken = [...text.matchAll(/(?:const|let) \{([^}]*)\}/g)].flatMap(([, names]) => names.split(',').map((each) => each.split(/[:=]/)[0].trim()));
  return new Set([...written, ...taken].filter((name) => name in form && !(name in Object.prototype)));
};
const missing = (names) => [...names].filter((name) => !ASKED.has(name)).sort();

test('every name ProseMirror\'s parser asks a node for closes a form that has a field of it', () => {
  const names = namesIn(bare(readFileSync(new URL('../node_modules/prosemirror-model/src/from_dom.ts', import.meta.url), 'utf8')));
  for (const name of ['nextSibling', 'firstChild', 'childNodes', 'nodeType', 'matches', 'style']) assert.ok(names.has(name), `CONTROL: ${name} is found in its source`);
  /** Of a list or a text, and of a type of the schema. Neither is a node's. */
  assert.deepEqual(missing(names), ['length', 'name'], 'add it to ASKED, or say here why no node is asked');
});

test('every name our own readers ask a node of the page for does too', () => {
  const names = new Set(['bag', 'compare', 'closed', 'page-elements', 'reader', 'source'].flatMap((file) => [...namesIn(live(file))]));
  for (const name of ['attributes', 'localName', 'cloneNode', 'parentElement']) assert.ok(names.has(name), `CONTROL: ${name} is found in their sources`);
  /** `after` and `before` are a part's, `length` a list's, `name` an attribute's or a type's; `setAttribute` is asked of an element just made. */
  assert.deepEqual(missing(names), ['after', 'before', 'length', 'name', 'setAttribute'], 'add it to ASKED, or say here why no node of the page is asked');
});

test('CONTROL: a name that is not in the list is found, written or taken out', () => {
  assert.deepEqual(missing(namesIn('dom.scrollTop; const { offsetWidth: w, localName } = dom; /** dom.offsetTop */'.replace(/\/\*[\s\S]*?\*\//g, ''))), ['offsetWidth', 'scrollTop']);
});

test('the node a form with such a field stands in is held, at the top of the text; `name` and `title` close nothing', () => {
  const closed = (html) => {
    const body = bodyOf(html, window);
    const found = closedIn(body);
    return [...body.childNodes].flatMap((node, index) => (found.has(node) ? [index] : []));
  };
  const field = (name) => `<p>a</p><div><form><p>b<input name="${name}"></p></form></div><p>c</p>`;
  assert.deepEqual(['nextSibling', 'childNodes', 'getAttribute'].map((name) => closed(field(name))), [[1], [1], [1]]);
  assert.deepEqual(['name', 'title', 'x', ''].map((name) => closed(field(name))), [[], [], [], []]);
  assert.deepEqual([...closedIn(bodyOf('<form><input name="x"><input name="style"><input name="matches"></form>', window)).values()], ['style'], 'said by its name');
  assert.deepEqual(closed('<form><output id="nodeType"></output></form><p>c</p>'), [0], 'by its id');
  assert.deepEqual(closed('<form><img name="matches"></form>'), [0], 'a picture');
  assert.deepEqual(closed('<form id="f"></form><p><input form="f" name="nextSibling"></p><p>c</p>'), [0], 'a field that stands elsewhere');
  assert.deepEqual(closed('<p>a<input name="nextSibling"></p>'), [], 'no form, nothing stands in');
  assert.deepEqual(closed('<form name="nextSibling"><p>b</p></form>'), [], 'the form\'s own name');
});

test('a body without names has none, on a form either, and keeps every other attribute', () => {
  assert.equal(nameless(bodyOf('<form id="a" name="b" class="c"><input id="d" name="id" type="text"></form>', window)).innerHTML, '<form class="c"><input type="text"></form>');
});

/** A function of a file: `const name = … ;` at the margin. */
const partOf = (text, name) => {
  const from = text.search(new RegExp(`(?:^|\\n)(?:export )?const ${name} = `));
  assert.ok(from >= 0, `CONTROL: ${name} is there (renamed? update the list)`);
  return text.slice(from, text.indexOf('\n};', from + 1));
};
const PLAIN = /\b(\w+)\??\.(attributes|childNodes|children|cloneNode|closest|contains|firstChild|firstElementChild|getAttribute(?:Names)?|getRootNode|hasAttributes?|matches|nextSibling|nodeName|nodeType|ownerDocument|parentElement|parentNode|removeAttribute)\b/g;
const plain = (text) => [...new Set([...text.replace(/\((\w+) as [^()]+\)/g, '$1').matchAll(PLAIN)].filter(([, of]) => of !== 'prototype').map(([, of, name]) => `${of}.${name}`))].sort();

test('what decides asks by the platform\'s own methods, and every page is parsed by `bodyOf`', () => {
  assert.deepEqual(plain(partOf(live('directives'), 'isUntrusted')), [], 'the marker is looked for above any element of a page');
  assert.deepEqual(plain(partOf(live('directives'), 'askFor')), []);
  /** What is gone is an element that never may be, and no form. */
  assert.deepEqual(plain(partOf(live('own'), 'refusedIn')), ['gone.contains']);
  /** Of a field or a picture, never of a form. */
  assert.deepEqual(plain(partOf(live('closed'), 'closedIn')), ['field.getAttribute']);
  assert.deepEqual(plain('x.closest(a); (node as Element).parentNode; y?.attributes; Element.prototype.closest.call(z)'), ['node.parentNode', 'x.closest', 'y.attributes'], 'CONTROL');
  const parsing = [];
  let read = 0;
  for (const component of ['rich-text-editor', 'markdown-editor'])
    for (const file of readdirSync(new URL(`${component}/src/`, COMPONENTS), { recursive: true })) {
      if (!file.endsWith('.ts')) continue;
      read++;
      if (bare(readFileSync(new URL(`${component}/src/${file.replaceAll('\\', '/')}`, COMPONENTS), 'utf8')).includes('parseFromString')) parsing.push(`${component}/${file}`);
    }
  assert.ok(read > 60, `CONTROL: the sources are read (${read})`);
  /** The one that asks the whole document, by the platform's own method. */
  assert.deepEqual(parsing.map((file) => file.replaceAll('\\', '/')), ['markdown-editor/live/kept.ts'], 'a parsed page\'s `body` may be a picture of that name');
  assert.ok(bare(readFileSync(new URL('markdown-editor/src/live/kept.ts', COMPONENTS), 'utf8')).includes('window.Document.prototype.querySelector.call(new DOMParser().parseFromString('));
});
