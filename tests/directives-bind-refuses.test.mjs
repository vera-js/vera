/**
 * **`bindRefuses` and `data-vd-bind-*` give one answer** for every name: what a tool is told a bind can't write is what
 * the directive refuses, and nothing else. Each name is asked of the function and bound on a real element.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { bindRefuses } = await load('directives/compile');
const { wireDirectives, interactions, expressions, settled, rejections } = await load('directives');
wireDirectives([interactions, expressions]);
/** The refusals are what the rows read. */
console.warn = () => {};

const SVG = 'http://www.w3.org/2000/svg';
/** Whether the directive refuses `name` on `tag` with `held` on it. An SVG element keeps an attribute's capitals. */
const directiveRefuses = async (name, tag = 'g', held = []) => {
  const element = tag === 'g' ? document.createElementNS(SVG, tag) : document.createElement(tag);
  for (const other of held) element.setAttribute(other, 'x');
  element.setAttribute(`data-vd-bind-${name}`, "'v'");
  document.body.append(element);
  await settled();
  const refused = rejections(element).some((each) => each.code === 'bind-refused-target');
  const wrote = element.getAttribute(name) === 'v';
  element.remove();
  await settled();
  assert.notEqual(refused, wrote, `${tag} ${name}: refused or written, one of the two`);
  return refused;
};

const REFUSED = ['href', 'src', 'xlink:href', 'action', 'formaction', 'data', 'to', 'from', 'by', 'values', 'srcdoc', 'style', 'class',
  'srcset', 'imagesrcset', 'ping', 'attributionsrc', 'poster', 'background', 'hidden', 'http-equiv', 'sandbox',
  'onclick', 'on', 'onanything', 'data-vd-text', 'data-vd-untrusted', 'data-acme-vd-x', 'data-a-b-vd-x'];
const FREE = ['id', 'title', 'aria-label', 'viewBox', 'type', 'content', 'allow', 'hrefs', 'data-src', 'data-vd', 'data-vdx', 'data-on', 'target', 'name'];
const capital = (name) => name[0].toUpperCase() + name.slice(1);

test('every name, in any capitals, by name alone: the function answers as the directive does', async () => {
  for (const [names, right] of [[REFUSED, true], [FREE, false]])
    for (const name of names)
      for (const spelled of [name, name.toUpperCase(), capital(name)]) {
        assert.equal(bindRefuses(spelled), right, spelled);
        assert.equal(await directiveRefuses(spelled), right, `the directive, ${spelled}`);
      }
});

test('the two names that depend on the element', async () => {
  const cases = [
    ['type', 'script', [], true], ['type', 'button', [], false], ['content', 'meta', ['http-equiv'], true],
    ['content', 'meta', ['name'], false], ['content', 'p', ['http-equiv'], true], ['title', 'script', ['http-equiv'], false],
  ];
  for (const [name, tag, held, right] of cases) {
    const label = `${tag}[${held}] ${name}`;
    assert.equal(bindRefuses(name, { localName: tag, getAttributeNames: () => held }), right, label);
    assert.equal(bindRefuses(name.toUpperCase(), { localName: tag.toUpperCase(), getAttributeNames: () => held.map((other) => other.toUpperCase()) }), right, `${label}, in capitals`);
    const element = document.createElement(tag);
    for (const other of held) element.setAttribute(other, 'x');
    assert.equal(bindRefuses(name, element), right, `${label}, a real element`);
    assert.equal(await directiveRefuses(name, tag, held), right, `the directive, ${label}`);
  }
});
