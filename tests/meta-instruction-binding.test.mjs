/**
 * **A `<meta>`'s instruction is never bound** (2026-12-17). `http-equiv` makes a `<meta>` an instruction to the browser,
 * and its `content` is then the instruction: a refresh's `0;url=…` navigates with no click (written by script in Chromium
 * 159 and WebKit 27.2; served, in Firefox 159 too; the browser rows are `tests/browser/meta-instruction.test.js`). Refused
 * everywhere a binding is written, as the directives pack refuses it: a bound `http-equiv` (`.httpEquiv`), and a bound
 * `content` on a `<meta>` whose tag has an `http-equiv`, before or after the binding, in any case. Core's renderer and
 * `spread` ignore it, `@verajs/lite`, `@verajs/static` and `@verajs/ssr` never write it; development says so with one code,
 * `meta-instruction`. `<meta name="description">`'s `content` binds, and an instruction written in the template is the
 * author's own. Every row runs on both builds; the words are development's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver'])
  globalThis[key] = dom.window[key];

const core = await load('core');
const { renderer, renderInto } = await load('renderer');
const { spread } = await load('renderer/spread');
core.wire([renderer]);
const lite = await load('lite');
const st = await load('static');

const VALUE = '0;url=https://elsewhere.example/';
let seq = 0;
const tag = (name) => `t-meta-instruction-${name}-${seq++}`;

const said = (fn) => {
  const lines = [];
  const saved = console.warn;
  console.warn = (...args) => lines.push(args.join(' '));
  try {
    fn();
  } finally {
    console.warn = saved;
  }
  return lines;
};
/** At least one `meta-instruction` line, and nothing else said; production says nothing at all. */
const saidOnly = (lines, label) => {
  if (isProduction) return assert.deepEqual(lines, [], `${label}: production says nothing`);
  assert.ok(lines.length >= 1, `${label}: said nothing`);
  for (const line of lines) {
    assert.match(line, /\(meta-instruction\)/, `${label}: ${JSON.stringify(lines)}`);
    assert.match(line, /^\[vera\] .*on a <meta>, where an http-equiv makes the content an instruction to the browser \(a refresh navigates with no click\) — refused\./, label);
  }
};

/** The refused shapes: the meta must not end up both an instruction and carrying the value. */
const REFUSED = [
  ['content after http-equiv', (h) => h`<meta http-equiv="refresh" content=${VALUE}>`],
  ['content before http-equiv', (h) => h`<meta content=${VALUE} http-equiv="refresh">`],
  ['any case', (h) => h`<meta HTTP-EQUIV="Refresh" CONTENT=${VALUE}>`],
  ['content with statics around the value', (h) => h`<meta http-equiv="refresh" content="0;url=${'https://elsewhere.example/'}x">`],
  ['another instruction than a refresh', (h) => h`<meta http-equiv="content-security-policy" content=${VALUE}>`],
  ['a bound http-equiv', (h) => h`<meta http-equiv=${'refresh'} content="${VALUE}">`],
];
const PROPERTIES = [
  ['.content', (h) => h`<meta http-equiv="refresh" .content=${VALUE}>`],
  ['!content', (h) => h`<meta http-equiv="refresh" !content=${VALUE}>`],
  ['.httpEquiv', (h) => h`<meta .httpEquiv=${'refresh'} content="${VALUE}">`],
];
/** Not an instruction carrying the value: no `http-equiv` beside it, or no value of the binding's. */
const inert = (root, label) => {
  const meta = root.querySelector('meta');
  assert.ok(meta, `CONTROL: the meta was rendered (${label})`);
  const carries = (meta.getAttribute('content') ?? '').includes('elsewhere') || String(meta.content ?? '').includes('elsewhere');
  const instruction = meta.hasAttribute('http-equiv') && meta.getAttribute('http-equiv') !== '';
  assert.ok(!(carries && instruction), `${label}: ${meta.outerHTML}`);
};

test("core's renderer: a meta's instruction is not bound, in every spelling", () => {
  for (const [label, draw] of [...REFUSED, ...PROPERTIES]) {
    const host = document.createElement('div');
    const lines = said(() => renderInto(draw(core.html), host));
    inert(host, label);
    saidOnly(lines, label);
  }
});

test("CONTROL, core's renderer: a description's content binds, and a written instruction stays", () => {
  const host = document.createElement('div');
  const lines = said(() => renderInto(core.html`<meta name="description" content=${VALUE}><meta http-equiv="refresh" content="5">`, host));
  const [description, refresh] = host.querySelectorAll('meta');
  assert.equal(description.getAttribute('content'), VALUE);
  assert.equal(refresh.getAttribute('content'), '5');
  assert.deepEqual(lines, []);
});

test('spread: a content key on a meta with an http-equiv, and an http-equiv key, are ignored; the bag applies its other keys', () => {
  for (const [label, draw] of [
    ['content, http-equiv before', (h) => h`<meta http-equiv="refresh" ${spread({ content: VALUE, lang: 'en' })}>`],
    ['content, http-equiv after', (h) => h`<meta ${spread({ content: VALUE, lang: 'en' })} http-equiv="refresh">`],
    ['.content', (h) => h`<meta http-equiv="refresh" ${spread({ '.content': VALUE, lang: 'en' })}>`],
    ['http-equiv key', (h) => h`<meta content="${VALUE}" ${spread({ 'http-equiv': 'refresh', lang: 'en' })}>`],
  ]) {
    const host = document.createElement('div');
    const lines = said(() => renderInto(draw(core.html), host));
    inert(host, label);
    assert.equal(host.querySelector('meta').getAttribute('lang'), 'en', `CONTROL: the bag applied its other keys (${label})`);
    saidOnly(lines, label);
  }
  const host = document.createElement('div');
  said(() => renderInto(core.html`<meta name="description" ${spread({ content: VALUE })}>`, host));
  assert.equal(host.querySelector('meta').getAttribute('content'), VALUE, "CONTROL: a description's content key");
});

test("lite: a meta's instruction is never written, the property too", () => {
  for (const [label, draw] of [...REFUSED, ...PROPERTIES]) {
    const name = tag('lite');
    lite.define(name, () => () => draw(lite.html));
    let el;
    const lines = said(() => (el = document.body.appendChild(document.createElement(name))));
    inert(el, label);
    saidOnly(lines, label);
    el.remove();
  }
  const name = tag('lite-ok');
  lite.define(name, () => () => lite.html`<meta name="description" content=${VALUE}>`);
  const el = document.body.appendChild(document.createElement(name));
  assert.equal(el.querySelector('meta').getAttribute('content'), VALUE, "CONTROL: a description's content");
  el.remove();
});

test('lite refuses more than core on a meta, and says so: a property on any meta, any attribute beside an http-equiv, http-equiv anywhere', () => {
  const render = (draw) => {
    const name = tag('lite-more');
    lite.define(name, () => () => draw(lite.html));
    let el;
    const lines = said(() => (el = document.body.appendChild(document.createElement(name))));
    el.remove();
    return [el.firstElementChild, lines];
  };
  for (const [label, draw, read] of [
    ['.content on a description', (h) => h`<meta name="description" .content=${VALUE}>`, (el) => el.content],
    ['!content on a description', (h) => h`<meta name="description" !content=${VALUE}>`, (el) => el.content],
    ['lang beside an http-equiv', (h) => h`<meta http-equiv="refresh" lang=${VALUE}>`, (el) => el.lang],
    ['http-equiv on another element', (h) => h`<p http-equiv=${VALUE}></p>`, (el) => el.getAttribute('http-equiv') ?? ''],
  ]) {
    const [element, lines] = render(draw);
    assert.equal(read(element), '', label);
    saidOnly(lines, label);
    if (!isProduction) assert.match(lines[0], /@verajs\/lite/, `${label}: names the tier that refuses it`);
  }
  /** CONTROLS: a name that only starts like a refused one binds, a listener on a meta too, and a script's type is still read. */
  for (const name of ['on', 'srcdocs', 'http-equivs', 'xsrcdoc']) {
    const strings = Object.assign([`<p ${name}=`, '></p>'], { raw: [`<p ${name}=`, '></p>'] });
    const [element, lines] = render((h) => h(strings, 'kept'));
    assert.equal(element.getAttribute(name), 'kept', `CONTROL: ${name} binds`);
    assert.deepEqual(lines, [], name);
  }
  let heard = 0;
  const [meta, quiet] = render((h) => h`<meta http-equiv="x-none" @ping=${() => heard++}>`);
  meta.dispatchEvent(new Event('ping'));
  assert.equal(heard, 1, 'CONTROL: a listener on an instruction meta');
  assert.deepEqual(quiet, []);
  const [json] = render((h) => h`<script type="application/json">{"a":${1}}</script>`);
  assert.equal(json.textContent, '{"a":1}', 'CONTROL: a JSON block takes a value');
  assert.throws(() => {
    const strings = Object.assign(['<script>', '</script>'], { raw: ['<script>', '</script>'] });
    const name = tag('lite-script');
    lite.define(name, () => () => lite.html(strings, 1));
    new (customElements.get(name))().connectedCallback();
  }, /tier-hole-position/, 'CONTROL: a script with no type refuses a value');
});

test("static: a meta's instruction is not written, the rest of the template is", () => {
  for (const [label, draw] of REFUSED) {
    const Class = st.define(tag('static'), () => () => draw(st.html));
    const element = new Class();
    const lines = said(() => element.connectedCallback());
    inert(element, label);
    saidOnly(lines, label);
  }
  const Class = st.define(tag('static-ok'), () => () => st.html`<meta name="description" content=${VALUE}><meta http-equiv="refresh" content="5">`);
  const element = new Class();
  element.connectedCallback();
  const [description, refresh] = element.querySelectorAll('meta');
  assert.equal(description.getAttribute('content'), VALUE, "CONTROL: a description's content");
  assert.equal(refresh.getAttribute('content'), '5', 'CONTROL: a written instruction');
});

/** A form's control named `content` is a browser's row (`tests/browser/static-content.test.js`): jsdom's form does not answer the name. */
test("static: only a <template>'s content is entered: a template with a written meta renders", () => {
  for (const [label, draw, want] of [
    ['a written meta', (h) => h`<meta name="description" content="x"><p>${'kept'}</p>`, '<meta name="description" content="x"><p>kept</p>'],
  ]) {
    const Class = st.define(tag('static-content'), () => () => draw(st.html));
    const element = new Class();
    element.connectedCallback();
    assert.equal(element.innerHTML, want, label);
  }
  const Class = st.define(tag('static-template'), () => () => st.html`<template><p>${'x'}</p></template>`);
  assert.throws(() => new Class().connectedCallback(), /static-hole/, "CONTROL: a value in a template's content still refuses");
});

/** Last, and imported here: the server installs its own DOM globals over jsdom's. */
test("the server: a meta's instruction is never served, from a template or a spread; a description's content is", async () => {
  const { serializeTemplate } = await import('@verajs/ssr');
  const serve = (draw) => serializeTemplate(draw(core.html));
  const served = (page) => /http-equiv/i.test(page) && page.includes('elsewhere');
  for (const [label, draw] of [
    ...REFUSED,
    ['spread content, http-equiv before', (h) => h`<meta http-equiv="refresh" ${spread({ content: VALUE })}>`],
    ['spread content, http-equiv after', (h) => h`<meta ${spread({ content: VALUE })} http-equiv="refresh">`],
    ['spread http-equiv', (h) => h`<meta content="${VALUE}" ${spread({ 'http-equiv': 'refresh' })}>`],
  ]) {
    const page = serve(draw);
    assert.ok(page.includes('<meta') && !served(page), `${label}: ${page}`);
  }
  assert.equal(serve((h) => h`<meta name="description" content=${VALUE}>`), `<meta name="description" content="${VALUE}">`, "CONTROL: a description's content");
  assert.equal(serve((h) => h`<meta name="x" title="http-equiv" content=${'kept'}>`), '<meta name="x" title="http-equiv" content="kept">', 'CONTROL: a word in a value is not a name');
  assert.equal(serve((h) => h`<meta http-equiv="refresh" content="5">`), '<meta http-equiv="refresh" content="5">', 'CONTROL: a written instruction');
});
