/**
 * **HTML's global attributes on a custom element, from JSX.** A bare name there is a property, but a few global attributes
 * have a property of another spelling (`tabindex`, `tabIndex`) or none (`itemprop`), so as a property the name landed where
 * nothing reads it: `<x-a tabindex="-1">` could not take focus, and nothing said so. They stay attributes, on a written tag
 * (the compiler) and on a `tag` (the renderer), and a server writes the same.
 *
 * Tests BUILT artifacts, development AND production (see ./dist.mjs).
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { hydrating } from './hydration.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent'])
  globalThis[key] = dom.window[key];
const { transformJsx } = await load('jsx');
const core = await load('core');
core.wire([(await load('renderer')).renderer]);
const renderInto = await hydrating();
const { spread } = await load('renderer/spread');
const { tag } = await load('renderer/tag');

/**
 * The global attributes whose property is spelled otherwise, or is not there. Written here and not read from the code under
 * test. HTML's own (dom.html, "global attributes", 2026-12-24), then `exportparts` (CSS Shadow Parts), `virtualkeyboardpolicy`
 * (VirtualKeyboard) and `elementtiming` (Element Timing).
 */
const NAMES = ['accesskey', 'contenteditable', 'customelementregistry', 'enterkeyhint', 'headingoffset', 'headingreset', 'inputmode', 'itemid', 'itemprop',
  'itemref', 'itemscope', 'itemtype', 'tabindex', 'writingsuggestions', 'exportparts', 'virtualkeyboardpolicy', 'elementtiming'];
/** Those whose property has the same spelling stay properties, which the platform reflects. */
const SAME = ['title', 'lang', 'dir', 'hidden', 'draggable', 'spellcheck', 'autofocus', 'nonce', 'popover', 'slot', 'id', 'inert', 'translate', 'autocapitalize'];

class Declared extends HTMLElement {
  static observedAttributes = ['tabindex', 'inputmode'];
  seen = [];
  attributeChangedCallback(name, _before, now) {
    this.seen.push(`${name}=${now}`);
  }
}
customElements.define('x-declared', Declared);
customElements.define('x-plain', class extends HTMLElement {});

const build = (source) => new Function('html', 'spread', `${transformJsx(`const view = (s, T) => (${source});`, 'case.jsx', { inject: false })}\nreturn view;`)(core.html, spread);
const FORMS = { written: 'x-plain', tag: 'T' };
const X = tag`x-plain`;
const draw = (source, s, host = document.body.appendChild(document.createElement('div'))) => {
  renderInto(build(source)(s, X), host);
  return host;
};

for (const [form, name] of Object.entries(FORMS)) {
  test(`${form}: each stays an attribute, a literal, bound, and bare; null takes it off`, () => {
    for (const attribute of NAMES) {
      const literal = draw(`<${name} ${attribute}="1"></${name}>`, {}).firstElementChild;
      assert.deepEqual([literal.getAttribute(attribute), Object.hasOwn(literal, attribute)], ['1', false], `${attribute}, a literal`);
      const bare = draw(`<${name} ${attribute}></${name}>`, {}).firstElementChild;
      assert.equal(bare.hasAttribute(attribute), true, `${attribute}, bare`);
      const view = build(`<${name} ${attribute}={s.v}></${name}>`);
      const host = document.createElement('div');
      const read = (v) => {
        renderInto(view({ v }, X), host);
        return host.firstElementChild.getAttribute(attribute);
      };
      assert.deepEqual([read(2), read('three'), read(null), read(0), read(undefined)], ['2', 'three', null, '0', null], `${attribute}, bound`);
    }
  });

  test(`${form}: tabindex takes focus; tabIndex does as before`, () => {
    for (const source of [`<${name} tabindex="-1"></${name}>`, `<${name} tabindex={s.v}></${name}>`, `<${name} tabIndex={s.v}></${name}>`]) {
      const element = draw(source, { v: -1 }).firstElementChild;
      element.focus();
      assert.equal(document.activeElement === element, true, source);
    }
    const none = draw(`<${name}></${name}>`, {}).firstElementChild;
    none.focus();
    assert.equal(document.activeElement === none, false, 'CONTROL: without it there is no focus');
  });

  test(`${form}: any other name is a property still, by identity`, () => {
    const rows = [1];
    const element = draw(`<${name} rows={s.rows} itemId={s.rows} is={s.rows} tabindexes={s.rows} active></${name}>`, { rows }).firstElementChild;
    assert.deepEqual([element.rows === rows, element.itemId === rows, element.is === rows, element.tabindexes === rows, element.active === true, element.attributes.length], [true, true, true, true, true, 0]);
  });
}

test('a component that observes one of them receives it, and its removal', () => {
  const host = document.createElement('div');
  const view = build('<x-declared tabindex={s.v} inputmode="numeric"></x-declared>');
  for (const v of [0, -1, false, null]) renderInto(view({ v }), host);
  assert.deepEqual(host.firstElementChild.seen.sort(), ['inputmode=numeric', 'tabindex=-1', 'tabindex=0', 'tabindex=false', 'tabindex=null']);
});

test('a plain element says the same, attribute for attribute', () => {
  for (const attribute of NAMES)
    for (const written of [`${attribute}="1"`, `${attribute}={s.v}`, attribute]) {
      const [plain, custom] = ['div', 'x-plain'].map((name) => draw(`<${name} ${written}></${name}>`, { v: 3 }).firstElementChild.getAttribute(attribute));
      assert.equal(custom, plain, written);
    }
});

test('the compiler and a tag put the same names on the same side', () => {
  for (const name of [...NAMES, ...SAME, 'rows', 'is', 'itemId', 'tabIndex']) {
    const compiled = /<x-plain (\S*?)=/.exec(transformJsx(`const t = <x-plain ${name}={v} />;`, 'p.jsx', { inject: false }))[1];
    /** What a `tag` hands its spread, as the server's half reads it: `a` an attribute, `p` a property. */
    const [[kind, given]] = X({ [name]: 'v' }).values.find((value) => typeof value?._$attrs$ === 'function')._$attrs$();
    assert.equal(compiled, NAMES.includes(name) ? name : `.${name}`, name);
    assert.equal(kind === 'p' ? `.${given}` : given, compiled, name);
  }
});

test('a server writes what the client does', () => {
  const list = JSON.stringify(NAMES);
  const script = `
    import { serializeTemplate } from '@verajs/ssr';
    const { html } = await import('@verajs/core');
    const { spread } = await import('@verajs/renderer/spread');
    const { tag } = await import('@verajs/renderer/tag');
    const T = tag\`x-plain\`;
    ${transformJsx(`const VIEWS = {${NAMES.map((name) => `${name}: [(s) => <x-plain ${name}="1" />, (s) => <x-plain ${name}={s.v} />, (s) => <x-plain ${name}={s.none} />, (s) => <T ${name}={s.v} />]`).join(',')}};`, 'c.jsx', { inject: false })}
    process.stdout.write(JSON.stringify(${list}.map((name) => VIEWS[name].map((view) => serializeTemplate(view({ v: 2, none: null }))))));`;
  const served = JSON.parse(execFileSync(process.execPath, [...process.execArgv.filter((arg) => !arg.startsWith('--test')), '--input-type=module', '-e', script], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));
  for (const [at, name] of NAMES.entries()) {
    const read = served[at].map((markup) => new JSDOM(markup).window.document.querySelector('x-plain').getAttribute(name));
    assert.deepEqual(read, ['1', '2', null, '2'], `${name}: ${served[at].join(' ')}`);
  }
});
