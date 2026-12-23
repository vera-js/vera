/**
 * **A `<meta>`'s instruction, where a page is served and then adopted, and where it is written in JSX** (2026-12-22):
 * the rows beside `tests/meta-instruction-binding.test.mjs`, which holds each emitter alone. Three questions:
 *
 * - The server finds the tag being written again when a spread follows it. A raw `<` in a static name or an unquoted
 *   value sits after the tag's own, so a search for the last `<` would read a tag with no `http-equiv` and serve the
 *   spread's `content`; the plan keeps where such a tag starts (`tagBacksOf`).
 * - A served page is adopted by the client's first draw and written by later ones: the value arrives in none of them.
 * - JSX compiles to the same templates, attributes written out and a spread object alike.
 *
 * The gap, stated by the last row: the element is read where its binding is set up. An `http-equiv` that a script adds
 * later is that script's own, and the binding writes on.
 *
 * The server runs in a child process: it installs DOM globals of its own over jsdom's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { hydrating } from './hydration.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver'])
  globalThis[key] = dom.window[key];

const { transformJsx } = await load('jsx');
const { html } = await load('core');
const { spread } = await load('renderer/spread');
const renderInto = await hydrating();

const VALUE = '0;url=https://elsewhere.example/';
const LATER = '1;url=https://elsewhere.example/later';

/** name -> the view's source, evaluated on both sides: `v` is the value, `bag` a spread's object. */
const TEMPLATES = {
  'template, content after': 'html`<p><meta http-equiv="refresh" content=${v}></p>`',
  'template, content before': 'html`<p><meta content=${v} http-equiv="refresh"></p>`',
  'template, statics around': 'html`<p><meta http-equiv="refresh" content="0;${v}"></p>`',
  'template, spread': 'html`<p><meta http-equiv="refresh" ${spread(bag)}></p>`',
};
const JSX = {
  'jsx, written out': '<p><meta http-equiv="refresh" content={v} /></p>',
  'jsx, content before': '<p><meta content={v} http-equiv="refresh" /></p>',
  'jsx, a bound http-equiv': `<p><meta http-equiv={'refresh'} content="${VALUE}" /></p>`,
  'jsx, a bound httpEquiv': `<p><meta httpEquiv={'refresh'} content="${VALUE}" /></p>`,
  'jsx, a spread object': '<p><meta http-equiv="refresh" {...bag} /></p>',
  'jsx, a spread before': '<p><meta {...bag} http-equiv="refresh" /></p>',
  'jsx, a spread with http-equiv': `<p><meta content="${VALUE}" {...{ 'http-equiv': 'refresh' }} /></p>`,
  'jsx, a spread with httpEquiv': `<p><meta content="${VALUE}" {...{ httpEquiv: 'refresh' }} /></p>`,
};
const CONTROLS = {
  'control, template': 'html`<p><meta name="description" content=${v}></p>`',
  'control, spread': 'html`<p><meta name="description" ${spread(bag)}></p>`',
};
const JSX_CONTROLS = {
  'control, jsx': '<p><meta name="description" content={v} /></p>',
  'control, jsx spread': '<p><meta name="description" {...bag} /></p>',
};
/** A raw `<` after the tag's own, then a content hole, then a spread with content. */
const RAW = {
  'in a quoted value': 'html`<meta http-equiv="refresh" title="a <b" content=${v} ${spread(bag)}>`',
  'in an unquoted value': 'html`<meta http-equiv="refresh" title=a<b content=${v} ${spread(bag)}>`',
  'in a name': 'html`<meta http-equiv="refresh" a<b="1" content=${v} ${spread(bag)}>`',
  'in an unquoted value, http-equiv after the spread': 'html`<meta title=a<b content=${v} ${spread(bag)} http-equiv="refresh">`',
};

const entries = (views) => Object.entries(views).map(([name, source]) => `${JSON.stringify(name)}: (v, bag) => (${source}),`).join('\n');
const compiled = transformJsx(
  `const VIEWS = {\n${entries({ ...TEMPLATES, ...JSX, ...CONTROLS, ...JSX_CONTROLS, ...RAW })}\n};\n`,
  'views.jsx',
  { inject: false }
);
const VIEWS = new Function('html', 'spread', `${compiled}\nreturn VIEWS;`)(html, spread);
const bagOf = (value) => ({ content: value, lang: 'en' });

const served = JSON.parse(
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import { serializeTemplate } from '@verajs/ssr';
const { html } = await import('@verajs/core');
const { spread } = await import('@verajs/renderer/spread');
${compiled}
const v = ${JSON.stringify(VALUE)};
const out = {};
for (const name of Object.keys(VIEWS)) out[name] = serializeTemplate(VIEWS[name](v, ${JSON.stringify(bagOf(VALUE))}));
process.stdout.write(JSON.stringify(out));`,
    ],
    { cwd: new URL('..', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  )
);

/** Development names each refusal; the words are held by `tests/meta-instruction-binding.test.mjs`. */
const quiet = (fn) => {
  const saved = console.warn;
  console.warn = () => {};
  try {
    return fn();
  } finally {
    console.warn = saved;
  }
};
const hostOf = (page) => {
  const host = document.createElement('div');
  host.innerHTML = page;
  return host;
};
const instructs = (meta) => meta.hasAttribute('http-equiv') && (meta.getAttribute('content') ?? '').includes('elsewhere');

/** A test each, so one that fails does not hide the others. */
for (const name of Object.keys(RAW))
  test(`the server: a raw \`<\` ${name} does not hide the tag's http-equiv from a spread that follows`, () => {
    const page = served[name];
    assert.ok(/http-equiv="refresh"/.test(page) && page.includes('lang="en"'), `CONTROL: the tag and the spread's other key were served: ${page}`);
    assert.ok(!page.includes('elsewhere'), page);
  });

test('served, adopted, then written: the value arrives in none of the three, in a template and in JSX', () => {
  for (const name of [...Object.keys(TEMPLATES), ...Object.keys(JSX)]) {
    const host = hostOf(served[name]);
    const meta = host.querySelector('meta');
    assert.ok(meta && !instructs(meta), `${name}, served: ${served[name]}`);
    quiet(() => renderInto(VIEWS[name](VALUE, bagOf(VALUE)), host));
    assert.equal(host.querySelector('meta'), meta, `${name}: the served meta was not adopted: ${host.innerHTML}`);
    assert.ok(!instructs(meta), `${name}, the first draw: ${meta.outerHTML}`);
    quiet(() => renderInto(VIEWS[name](LATER, bagOf(LATER)), host));
    assert.ok(!instructs(host.querySelector('meta')), `${name}, a later write: ${host.innerHTML}`);
  }
});

test('CONTROL: a description served, adopted and written again holds each value, on the same element', () => {
  for (const name of [...Object.keys(CONTROLS), ...Object.keys(JSX_CONTROLS)]) {
    const host = hostOf(served[name]);
    const meta = host.querySelector('meta');
    assert.equal(meta.getAttribute('content'), VALUE, `${name}, served: ${served[name]}`);
    renderInto(VIEWS[name](VALUE, bagOf(VALUE)), host);
    renderInto(VIEWS[name](LATER, bagOf(LATER)), host);
    assert.equal(host.querySelector('meta'), meta, `${name}: adopted`);
    assert.equal(meta.getAttribute('content'), LATER, `${name}: the later write`);
  }
});

test('a spread that gains a content key after the page was adopted does not write it', () => {
  const host = hostOf(served['template, spread']);
  const view = VIEWS['template, spread'];
  quiet(() => renderInto(view(VALUE, { lang: 'en' }), host));
  quiet(() => renderInto(view(VALUE, { lang: 'fr', content: VALUE }), host));
  const meta = host.querySelector('meta');
  assert.equal(meta.getAttribute('lang'), 'fr', "CONTROL: the bag's other key was written");
  assert.ok(!instructs(meta), meta.outerHTML);
});

test('THE GAP: an http-equiv a script adds after the binding was set up is not seen by that binding', () => {
  const view = VIEWS['control, template'];
  const host = document.createElement('div');
  renderInto(view('first'), host);
  const meta = host.querySelector('meta');
  meta.setAttribute('http-equiv', 'x-not-an-instruction');
  renderInto(view('second'), host);
  assert.equal(meta.getAttribute('content'), 'second', 'read once, where the binding is set up');
});
