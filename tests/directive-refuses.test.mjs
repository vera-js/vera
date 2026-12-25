/**
 * **`directiveRefuses` and the running directives give one answer**: the code it says is the code `rejections()` holds, on
 * every element, in both directions. jsdom here; which elements have a `value` is each engine's to say
 * (`tests/browser/directive-refuses.test.js`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { CODES, compare, HTML, KNOWN, LIES } from './fixtures/directive-refuses.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { directiveRefuses } = await load('directives/compile');
const { wireDirectives, interactions, expressions, settled, rejections } = await load('directives');
const { each } = await load('directives/each');
wireDirectives([interactions, expressions, each]);
/** The refusals are what the rows read. */
console.warn = () => {};
const run = (asked) => compare({ document: dom.window.document, settled, rejections, directiveRefuses: asked });

test('on every element the code it says is the code of the refusal, and null where there is none', async () => {
  assert.ok(HTML.length > 140, 'CONTROL: the corpus');
  const { differ, count } = await run(directiveRefuses);
  assert.deepEqual(differ, KNOWN);
  for (const code of [...CODES, 'null']) assert.ok(count[code] > 10, `CONTROL: ${code} was compared, ${count[code]} times`);
});

test('CONTROL: a lie about one directive on one element is found, and nothing else is', async () => {
  for (const [name, tag, answer] of LIES) {
    const { differ } = await run((asked, element) => (asked === name && element.localName === tag ? answer : directiveRefuses(asked, element)));
    const found = differ.filter((line) => !KNOWN.includes(line));
    assert.ok(found.length > 0 && found.every((line) => line.includes(`${name}: says ${answer}`) && line.includes(tag)), `${name} on ${tag}: ${found}`);
  }
});

test('from markup alone: any object with a name and its attributes\' names; tag names in any capitals; a name it does not know is null', () => {
  const on = (localName, ...held) => ({ localName, getAttributeNames: () => held });
  assert.deepEqual(
    [['text', on('STYLE')], ['sync', on('DIV')], ['sync', on('INPUT')], ['each', on('LI')], ['bind-content', on('META', 'http-equiv')], ['bind-content', on('META', 'name')], ['sync', on('template')], ['sync', on('template', 'data-vd-each')]].map(([name, element]) => directiveRefuses(name, element)),
    ['text-refused-target', 'sync-not-a-control', null, 'each-pattern', 'bind-refused-target', null, null, 'sync-not-a-control'],
  );
  for (const name of ['show', 'on-click', 'state', 'nothing', '']) assert.equal(directiveRefuses(name, on('style')), null, name);
});
