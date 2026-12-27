/**
 * **What decides where a directive starts reads an element by the platform's own methods** (`packages/directives/src/own-reads.ts`): a
 * form gives a field of the name in place of its own `children` or `closest`. jsdom does not, so a plain read put back here would pass
 * every node test; the behavior itself is in `tests/browser/directives-named-fields.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withoutComments } from './source-comments.mjs';

/** A source without its comments, which may name what the code may not read. */
const src = (name) => withoutComments(readFileSync(new URL(`../packages/directives/src/${name}.ts`, import.meta.url), 'utf8'), `${name}.ts`);
const PLAIN = /\b(\w+)\.(parentElement|parentNode|getRootNode|closest|matches|contains|isConnected|nodeType|children|childNodes|firstElementChild|lastElementChild|nextElementSibling|attributes|hasAttributes?|getAttribute(?:Names)?|removeAttribute|documentElement)\b/g;

/** Of a whole file, or of the named functions of one: `const name = … ;` at the margin. */
const ENGINE = ['flatParent', 'live', 'walk', 'unwalk', 'rehome', 'active', 'leave', 'onMutations', 'activateElement', 'dispatch', 'isDocument', 'activate', 'deactivate', 'reactivity'];
/** A plain read that no field can stand in for, and why. */
const SAFE = {
  'kernel root.children': 'a shadow root, which nothing named in it changes',
  'engine el.hasAttribute': 'asked of a template',
  'engine target.firstElementChild': 'a shadow root, as the kernel\'s',
};
const partOf = (text, name) => {
  const from = text.search(new RegExp(`\\n(?:export )?const ${name} = `));
  assert.ok(from >= 0, `CONTROL: ${name} is in engine.ts (renamed? update the list)`);
  return text.slice(from, text.indexOf('\n};', from + 1));
};
const plain = (file, text) => [...text.replace(/\((\w+) as [\w ]+\)/g, '$1').matchAll(PLAIN)].map((m) => `${file} ${m[1]}.${m[2]}`);

test('the kernel, the marker and the engine\'s walk ask no element for what a field can stand in for', () => {
  const engine = src('engine');
  const found = [...plain('kernel', src('kernel')), ...plain('untrusted', src('untrusted')), ...ENGINE.flatMap((name) => plain('engine', partOf(engine, name)))];
  assert.deepEqual([...new Set(found)].sort(), Object.keys(SAFE).sort(), 'read by `own-reads.ts`, or say in SAFE why no field can answer');
});

test('CONTROL: a plain read put back is found, through a cast too', () => {
  assert.deepEqual(plain('x', withoutComments('const a = el.closest(MARKED); /** el.children */ (node as Element).parentElement;', 'x.ts')), ['x el.closest', 'x node.parentElement']);
});
