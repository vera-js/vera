/**
 * **What `data-vd-text` and `data-vd-bind-*` may write where a browser runs it or reads it raw: nothing.** A bound
 * navigation, script or fetch name is refused whatever its value, an SVG animation's values included, and so is text on an
 * element whose text is code or is read raw: a script, a style, and the never-shown elements. The names and elements are the
 * renderer's, held equal. On the client (jsdom) and on the server (vera's DOM, and a jsdom document), with a control in every half.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
/** Scripts go in on stdin, not `-e`: Windows caps a command line at 32,767 characters. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment',
  'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, interactions, settled, rejections } = await load('directives');
const { expressions } = await load('directives/expressions');
wireDirectives([expressions, interactions]);
const doc = dom.window.document;

const OUT = '</script></style></iframe><b id=out>x</b>';
/**
 * A value goes in as DATA, never part of the markup. The state grammar reads no `\t` or `\n` escape, so a control character
 * is written raw into a single-quoted string (none of these values holds a quote).
 */
const literal = (value) => (typeof value === 'string' ? `'${value}'` : String(value));
const mount = async (markup, state) => {
  const host = doc.createElement('div');
  host.setAttribute('data-vd-state', `{ ${Object.entries(state).map(([k, v]) => `${k}: ${literal(v)}`).join(', ')} }`);
  host.innerHTML = markup;
  doc.body.append(host);
  await settled();
  return host;
};
const codes = (el) => rejections(el).map((r) => r.code);

test("the elements whose text is not ordinary are the renderer's, and a script's and a style's", () => {
  const rule = (file, name) => new RegExp(...new RegExp(`const ${name} = /(.+)/(i?);`).exec(readFileSync(new URL(`../packages/${file}`, import.meta.url), 'utf8')).slice(1));
  const [directive, renderer] = [rule('directives/src/interactions.ts', 'RAW_TEXT'), rule('renderer/src/renderer.ts', 'NEVER_SHOWN')];
  const NEVER = ['iframe', 'noscript', 'xmp', 'noembed', 'noframes', 'plaintext'];
  const SHOWN = ['textarea', 'title', 'template', 'div', 'p', 'svg', 'xiframe', 'iframes', 'scripts', 'script-box', 'style-guide'];
  assert.deepEqual([...NEVER, ...SHOWN].filter((name) => renderer.test(name.toUpperCase())), NEVER, "CONTROL: the renderer's own list");
  for (const name of [...NEVER, ...SHOWN]) for (const spelled of [name, name.toUpperCase()]) assert.equal(directive.test(spelled), renderer.test(name.toUpperCase()), spelled);
  for (const name of ['script', 'style']) assert.ok(directive.test(name) && !renderer.test(name.toUpperCase()), name);
});

/**
 * Judged through bind itself, on an SVG element: `setAttribute` keeps an SVG attribute's capitals, so the upper-case
 * spelling reaches the judge as written (parsed markup would lower-case it first).
 */
const judged = async (target) => {
  const host = await mount('<svg></svg>', { v: 'x' });
  const a = doc.createElementNS('http://www.w3.org/2000/svg', 'a');
  a.setAttribute(`data-vd-bind-${target}`, 'v');
  a.setAttribute('data-vd-bind-lang', 'v');
  host.firstElementChild.append(a);
  await settled();
  assert.equal(a.getAttribute('lang'), 'x', `CONTROL: ${target}'s neighbor is bound`);
  const refused = codes(a).includes('bind-refused-target');
  assert.equal(a.hasAttribute(target), !refused, `${target}: set exactly when not refused`);
  host.remove();
  return refused;
};
test("every name the renderer judges a URL is a refused target", async () => {
  const source = readFileSync(new URL('../packages/shared-utils/src/markup-grammar.ts', import.meta.url), 'utf8');
  const renderer = new RegExp(...new RegExp('const URL_SINK = /(.+)/(i?);').exec(source).slice(1));
  const names = renderer.source.replace(/^\^\(\?:\(|\)\$$/g, '').replace(/[()]/g, '').split('|');
  assert.deepEqual(names, ['href', 'src', 'action', 'formaction', 'xlink:href', 'data', 'to', 'from', 'by', 'values'], "CONTROL: the renderer's own list");
  for (const name of names) for (const spelled of [name, name.toUpperCase()]) assert.ok(await judged(spelled), spelled);
  for (const name of ['title', 'hreflang', 'toggle', 'valuesx']) assert.equal(await judged(name), false, `CONTROL: ${name} only starts like one and is not refused`);
});

/** The spec, stated here: each name the renderer or the directive refuses, as it is written. */
const WHOLE = ['href', 'src', 'action', 'formaction', 'data', 'xlink:href', 'srcdoc', 'style', 'class', 'srcset', 'imagesrcset', 'ping', 'attributionsrc', 'poster', 'background', 'hidden', 'onclick', 'onload', 'to', 'from', 'by', 'values', 'http-equiv', 'sandbox'];
test('every refused target is refused for an ordinary value too, and a plain one is set', async () => {
  assert.equal(WHOLE.length, 24);
  for (const target of WHOLE) {
    const host = await mount(`<svg><a data-vd-bind-${target}="v" data-vd-bind-title="v"></a></svg>`, { v: 'x' });
    const a = host.querySelector('a');
    assert.equal(a.getAttribute('title'), 'x', `CONTROL: ${target}'s neighbor is bound`);
    assert.equal(a.hasAttribute(target), false, target);
    assert.ok(codes(a).includes('bind-refused-target'), `${target}: the code`);
    host.remove();
  }
});

test("a <meta http-equiv>'s content is refused, whatever its case, and an ordinary meta's and an iframe's allow bind", async () => {
  const state = { v: '0;url=https://example.com/' };
  for (const markup of ['<meta http-equiv="refresh" data-vd-bind-content="v" data-vd-bind-lang="v">', '<meta data-vd-bind-content="v" data-vd-bind-lang="v" http-equiv="refresh">', '<meta http-equiv="content-security-policy" data-vd-bind-content="v" data-vd-bind-lang="v">', '<meta HTTP-EQUIV="refresh" content="99" data-vd-bind-content="v" data-vd-bind-lang="v">']) {
    const host = await mount(markup, state);
    const meta = host.querySelector('meta');
    const authored = /content="(\d+)"/.exec(markup)?.[1] ?? null;
    assert.equal(meta.getAttribute('lang'), state.v, 'CONTROL: its neighbor is bound');
    assert.equal(meta.getAttribute('content'), authored, "the content is the author's");
    assert.ok(codes(meta).includes('bind-refused-target'), 'the code');
    host.remove();
  }
  const el = doc.createElementNS('http://www.w3.org/1999/xhtml', 'meta');
  el.setAttributeNS(null, 'HTTP-EQUIV', 'refresh');
  el.setAttributeNS(null, 'data-vd-bind-content', 'v');
  const kept = await mount('<p></p>', state);
  kept.append(el);
  await settled();
  assert.ok(el.hasAttributeNS(null, 'HTTP-EQUIV'), 'CONTROL: it kept its capitals');
  assert.equal(el.hasAttribute('content'), false, 'an http-equiv in capitals is one again when its markup is parsed');
  kept.remove();
  for (const [markup, target] of [['<meta name="description" data-vd-bind-content="v">', 'content'], ['<iframe data-vd-bind-allow="v"></iframe>', 'allow']]) {
    const host = await mount(markup, state);
    assert.equal(host.firstElementChild.getAttribute(target), state.v, `${target} binds`);
    host.remove();
  }
});

test("a directive's own attribute is refused as a target, in any namespace, and an ordinary data-* name binds", async () => {
  const REFUSED = ['data-vd-text', 'data-vd-fetch', 'data-vd-bind-title', 'data-vd-on-click', 'data-vd-state', 'data-vd-untrusted', 'data-vd-cloak', 'data-acme-vd-text', 'data-my-site-vd-fetch'];
  const BOUND = ['data-id', 'data-vdx', 'data-vd', 'data-avd-x', 'data-acme-vdx', 'data-x-vdy', 'aria-label'];
  const state = { v: 'secret', secret: 'the value of another key' };
  for (const target of REFUSED) {
    const host = await mount(`<p data-vd-bind-${target}="v" data-vd-bind-lang="v"></p>`, state);
    const p = host.querySelector('p');
    assert.equal(p.getAttribute('lang'), 'secret', `CONTROL: ${target}'s neighbor is bound`);
    assert.equal(p.hasAttribute(target), false, target);
    assert.equal(p.textContent, '', `${target}: nothing it names was run`);
    assert.ok(codes(p).includes('bind-refused-target'), `${target}: the code`);
    host.remove();
  }
  for (const target of BOUND) {
    const host = await mount(`<p data-vd-bind-${target}="v"></p>`, state);
    assert.equal(host.querySelector('p').getAttribute(target), 'secret', `${target} binds`);
    host.remove();
  }
  assert.deepEqual([REFUSED.length, BOUND.length], [9, 7]);
});

/** On an SVG element a case-keeping API leaves the capitals, and the markup it is saved as is lower-cased when it is parsed again. */
const svgBound = async (tag, target) => {
  const host = await mount('<svg></svg>', { v: 'x' });
  const el = doc.createElementNS('http://www.w3.org/2000/svg', tag);
  el.setAttributeNS(null, `data-vd-bind-${target}`, 'v');
  el.setAttributeNS(null, 'data-vd-bind-lang', 'v');
  host.firstElementChild.append(el);
  await settled();
  assert.equal(el.getAttribute('lang'), 'x', `CONTROL: ${target}'s neighbor is bound`);
  assert.ok(el.hasAttribute(`data-vd-bind-${target}`), `CONTROL: ${target} kept its spelling`);
  return { host, el };
};
for (const [tag, target] of [['a', 'ONCLICK'], ['a', 'OnClick'], ['a', 'STYLE'], ['a', 'SRCDOC'], ['a', 'HIDDEN'], ['a', 'HREF'], ['a', 'DATA-VD-TEXT'], ['a', 'DATA-Acme-VD-Text'], ['a', 'TO'], ['a', 'VaLuEs'], ['script', 'TYPE'], ['script', 'type'], ['SCRIPT', 'type'], ['SCRIPT', 'TYPE']])
  test(`a bound ${target} on an svg ${tag} is refused whatever its case`, async () => {
    const { host, el } = await svgBound(tag, target);
    assert.equal(el.hasAttribute(target), false, `${target} is not written`);
    assert.ok(codes(el).includes('bind-refused-target'), `${target}: the code`);
    const again = new JSDOM(`<!doctype html><body>${host.innerHTML}`).window.document.querySelector(`svg > ${tag.toLowerCase()}`);
    assert.equal(again.hasAttribute(target.toLowerCase()), false, `${target}: nor in the markup parsed again`);
    host.remove();
  });
test('a name that is refused nowhere is written as the author spelled it', async () => {
  for (const [tag, target] of [['svg', 'viewBox'], ['a', 'TYPE'], ['a', 'baseFrequency']]) {
    const { host, el } = await svgBound(tag, target);
    assert.equal(el.getAttribute(target), 'x', `${target} is written, capitals and all`);
    host.remove();
  }
});

test("an animation's values are refused by name, a javascript: URL and an ordinary one alike, and the authored one stays", async () => {
  const VALUES = ['javascript:alert(1)', ' \tjava\nscript:alert(1)', '#a;javascript:alert(1)', '#good', '100'];
  let rows = 0;
  for (const target of ['to', 'from', 'by', 'values'])
    for (const value of VALUES) {
      const host = await mount(`<svg><a><set attributeName="href" ${target}="#authored" data-vd-bind-${target}="v" data-vd-bind-lang="v"></set></a></svg>`, { v: value });
      const el = host.querySelector('set');
      assert.equal(el.getAttribute('lang'), value, `CONTROL: ${target}'s neighbor is bound`);
      assert.equal(el.getAttribute(target), '#authored', `${target} ${JSON.stringify(value)}`);
      assert.ok(codes(el).includes('bind-refused-target'), `${target}: the code`);
      host.remove();
      rows++;
    }
  assert.equal(rows, 20);
});

/** One row for each element `data-vd-text` wrote before it was refused there. */
const RAW = [
  ['a plain script', '<script data-vd-text="v">', 'script'], ['a JSON data block', '<script type="application/json" data-vd-text="v">', 'script'],
  ['a style', '<style data-vd-text="v">', 'style'], ...['iframe', 'noscript', 'xmp', 'noembed', 'noframes', 'plaintext'].map((name) => [name, `<${name} data-vd-text="v">`, name]),
];
for (const [what, open, name] of RAW)
  test(`text is refused on ${what}, and the authored text stays`, async () => {
    const host = doc.createElement('div');
    host.setAttribute('data-vd-state', `{ v: '${OUT}' }`);
    const el = doc.createElement(name);
    for (const [k, v] of Array.from(new JSDOM(open).window.document.querySelector(name).attributes, (a) => [a.name, a.value])) el.setAttribute(k, v);
    el.textContent = 'authored';
    const control = doc.createElement('p');
    control.setAttribute('data-vd-text', 'v');
    host.append(el, control);
    doc.body.append(host);
    await settled();
    assert.equal(control.textContent, OUT, 'CONTROL: ordinary text is the value itself');
    assert.equal(el.textContent, 'authored', 'nothing is written');
    assert.deepEqual(codes(el), ['text-refused-target'], 'the code');
    /** Saved from the DOM and parsed again, as an editor's publish does. */
    assert.equal(new JSDOM(`<!doctype html><body>${host.innerHTML}`).window.document.querySelectorAll('#out').length, 0, 'no element out of any text');
    host.remove();
  });

test('text: a script is a script by its local name and namespace, and a custom element is not one', async () => {
  const SVG = 'http://www.w3.org/2000/svg', HTML = 'http://www.w3.org/1999/xhtml';
  const ROWS = [
    ['an svg script with a prefix', SVG, 'svg:script', ''],
    ['an svg script', SVG, 'script', ''],
    ['an svg style, refused like an html one', SVG, 'style', ''],
    ['a MathML element named script: the name, not the namespace, decides', 'http://www.w3.org/1998/Math/MathML', 'script', ''],
    ['an element with no namespace named script', null, 'script', ''],
    ['an element with no namespace', null, 'p', 'v'],
    ['a prefixed html script', HTML, 'h:script', ''],
    ['a custom element named script-box', HTML, 'script-box', 'v'],
    ['a custom element named style-guide', HTML, 'style-guide', 'v'],
    /** Inert on the live page, and a script again once its saved markup is parsed. */
    ['an html element made as SCRIPT', HTML, 'SCRIPT', ''],
    ['an html element made as Script', HTML, 'Script', ''],
    ['an svg element made as SCRIPT', SVG, 'SCRIPT', ''],
    ['an svg element made as Script', SVG, 'Script', ''],
    ['an upper-case name that is nothing of the kind', SVG, 'SCRIPTS', 'v'],
  ];
  for (const [what, ns, name, want] of ROWS) {
    const host = doc.createElement('div');
    host.setAttribute('data-vd-state', "{ v: 'v' }");
    const el = doc.createElementNS(ns, name);
    el.setAttribute('data-vd-text', 'v');
    const control = doc.createElement('b');
    control.setAttribute('data-vd-text', 'v');
    host.append(el, control);
    doc.body.append(host);
    await settled();
    assert.equal(control.textContent, 'v', `CONTROL: ${what}`);
    assert.equal(el.textContent, want, what);
    host.remove();
  }
  assert.equal(ROWS.length, 14);
});

for (const [what, ns, name] of [
  ['an html script', null, 'script'], ['an svg script', 'http://www.w3.org/2000/svg', 'script'],
  ['a prefixed svg script', 'http://www.w3.org/2000/svg', 'svg:script'], ['a MathML script', 'http://www.w3.org/1998/Math/MathML', 'script'],
])
  test(`a bound type is refused on ${what}, and binds on an input and a button`, async () => {
    const host = doc.createElement('div');
    host.setAttribute('data-vd-state', "{ t: 'text/javascript', v: 'x' }");
    const el = ns ? doc.createElementNS(ns, name) : doc.createElement(name);
    el.setAttribute('type', 'application/json');
    const controls = ['input', 'button'].map((tag) => doc.createElement(tag));
    for (const node of [el, ...controls]) node.setAttribute('data-vd-bind-type', 't');
    host.append(el, ...controls);
    doc.body.append(host);
    await settled();
    for (const control of controls) assert.equal(control.getAttribute('type'), 'text/javascript', `CONTROL: ${control.localName}`);
    assert.equal(el.getAttribute('type'), 'application/json', "the type is the author's");
    assert.ok(codes(el).includes('bind-refused-target'), 'the code');
    host.remove();
  });

/** One server render in its own process, under this run's build. */
const serve = (script) =>
  JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--input-type=module', '-'],
    { input: script, encoding: 'utf8', cwd: new URL('..', import.meta.url), timeout: 60000 }).trim().split('\n').at(-1));
const check = (markup) => {
  const all = new JSDOM(`<!doctype html><body>${markup}`).window.document;
  const root = all.querySelector('template')?.content ?? all;
  assert.equal(root.querySelector('#control').textContent, 'ok', 'CONTROL: the directives ran');
  assert.equal(root.querySelector('#good').getAttribute('lang'), '#b', 'CONTROL: an ordinary attribute is served beside the refused one');
  assert.equal(root.querySelectorAll('#out').length, 0, 'no element out of any text');
  for (const id of ['plain', 'json', 'style', 'frame', 'none', 'typed']) assert.equal(root.querySelector(`#${id}`).textContent, '', `${id}: a refused element takes no value`);
  for (const id of ['good', 'bad']) assert.equal(root.querySelector(`#${id}`).getAttribute('to'), null, `${id}: no animation value is served from data`);
  assert.equal(root.querySelector('#link').getAttribute('xlink:href'), '#', 'the authored address is left as it was');
  assert.equal(root.querySelector('#typed').getAttribute('type'), 'application/json', 'a bound type on a script is refused');
  for (const id of ['refresh', 'refresh-after', 'policy']) assert.equal(root.querySelector(`#${id}`).hasAttribute('content'), false, `${id}: an instruction to the browser is not served from data`);
  assert.equal(root.querySelector('#description').getAttribute('content'), 'ok', 'CONTROL: a description is served');
  assert.equal(root.querySelector('#config').hasAttribute('data-vd-text'), false, "a directive's attribute is not served from data");
  assert.equal(root.querySelector('#config').getAttribute('data-id'), 'code', 'CONTROL: an ordinary data-* name is');
  assert.doesNotMatch(markup.replace(/data-vd-state="[^"]*"/, ''), /javascript:/i);
};

test("the server: vera's own DOM serves none of it", () => {
  check(serve(`
    import { pathToFileURL } from 'node:url';
    import { renderToString } from '@verajs/ssr';
    const { html } = await renderToString(pathToFileURL('tests/fixtures/ssr/directives-sinks.js'));
    console.log(JSON.stringify(html));`));
});

/** What a reader gets: the page as its serializer writes it, parsed again with scripting off. */
const PAYLOAD = 'a & b <i></noscript></iframe></xmp></noembed></noframes><b id=gone>x</b>';
/** No row for a `plaintext`: the parser gives the rest of the page to it as text, so no value can end it. */
const NEVER = [['noscript', PAYLOAD], ['noscript', 'a & b <i>'], ['iframe', PAYLOAD], ['xmp', PAYLOAD], ['noembed', PAYLOAD], ['noframes', PAYLOAD]];
/**
 * Scripting on is jsdom's `dangerously` (nothing here holds a script): only then does it write a `<noscript>` raw.
 * `outside-only` is scripting off to its parser and serializer.
 */
for (const [what, options, raw] of [['scripting off', {}, false], ['scripting on', { runScripts: 'dangerously' }, true]])
  test(`text on a never-shown element, a jsdom document with ${what}: no element out of it`, () => {
    const rows = serve(`
      import { JSDOM } from 'jsdom';
      const rows = ${JSON.stringify(NEVER)};
      const dom = new JSDOM('<!doctype html><body></body>', ${JSON.stringify(options)});
      const fresh = dom.window.document.createElement('noscript');
      fresh.textContent = '<';
      if ((fresh.innerHTML === '<') !== ${raw}) throw new Error('CONTROL: this document writes a noscript ' + fresh.innerHTML);
      for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement']) globalThis[k] = dom.window[k];
      globalThis._$ssr$ = true;
      const { wireDirectives, expressions, interactions, renderDirectives } = await import('@verajs/directives');
      wireDirectives([expressions, interactions]);
      const out = [];
      for (const [name, value] of rows) {
        dom.window.document.body.innerHTML = '<div><b data-vd-text="v"></b><' + name + ' data-vd-text="v"></' + name + '></div>';
        dom.window.document.querySelector('div').setAttribute('data-vd-state', "{ v: '" + value + "' }");
        renderDirectives(dom.window.document);
        out.push(dom.serialize());
      }
      console.log(JSON.stringify(out));`);
    assert.equal(rows.length, NEVER.length);
    rows.forEach((served, k) => {
      const [name, value] = NEVER[k];
      const again = new JSDOM(served).window.document;
      assert.equal(again.querySelectorAll('#gone').length, 0, `${name}: no element out of the text`);
      assert.equal(again.querySelector(name).textContent, '', `${name}: refused, so nothing is written`);
      assert.equal(again.querySelector('b').textContent, value, `CONTROL: ${name}'s neighbor is served`);
    });
  });

/**
 * A script's and a style's text on a jsdom server document: jsdom's serializer writes raw text as it is, so a value
 * written there could end the element and put markup in the served page. `text` writes nothing into either (a JSON data
 * block's included), so nothing ends them; the neighbor's text is the control that the directives ran.
 */
test('text on a JSON data block and on a style, a jsdom document: no element out of it', () => {
  const [served] = serve(`
    import { JSDOM } from 'jsdom';
    const dom = new JSDOM('<!doctype html><body><div id="r"><b data-vd-text="v"></b><script type="application/json" data-vd-text="v"></script><style data-vd-text="v"></style></div>');
    dom.window.document.querySelector('#r').setAttribute('data-vd-state', "{ v: '</script></style><img id=gone>' }");
    for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement']) globalThis[k] = dom.window[k];
    globalThis._$ssr$ = true;
    const { wireDirectives, expressions, interactions, renderDirectives } = await import('@verajs/directives');
    wireDirectives([expressions, interactions]);
    renderDirectives(dom.window.document);
    console.log(JSON.stringify([dom.serialize()]));`);
  const again = new JSDOM(served).window.document;
  assert.equal(again.querySelector('b').textContent, '</script></style><img id=gone>', 'CONTROL: the neighbor is served');
  assert.equal(again.querySelectorAll('#gone').length, 0, 'no element out of the text');
  assert.equal(again.querySelector('script').textContent, '', 'the JSON block: refused, nothing written');
  assert.equal(again.querySelector('style').textContent, '', 'the style: refused, nothing written');
});

test('the server: renderDirectives on a jsdom document serves none of it', () => {
  check(serve(`
    import { JSDOM } from 'jsdom';
    import { readFileSync } from 'node:fs';
    const source = readFileSync('tests/fixtures/ssr/directives-sinks.js', 'utf8');
    const dom = new JSDOM('<!doctype html><body>' + source.slice(source.indexOf('html\`') + 5, source.indexOf('</div>\`') + 6));
    for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement']) globalThis[k] = dom.window[k];
    globalThis._$ssr$ = true;
    const { wireDirectives, expressions, interactions, renderDirectives } = await import('@verajs/directives');
    wireDirectives([expressions, interactions]);
    renderDirectives(dom.window.document);
    console.log(JSON.stringify(dom.window.document.body.innerHTML));`));
});
