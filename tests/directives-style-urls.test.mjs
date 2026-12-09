/**
 * **`data-vd-style` writes no value that can make the browser fetch, unless the page lifts it at wiring.** The default
 * `interactions` refuses the URL-function family, its case variants and any backslash (both escape spellings of `url(`),
 * on a custom property too (a `var()` carries it into a property that loads it); `interactions({ allowUrls: true })`
 * writes them. The corpus is motion's (`tests/motion-host-twins.test.mjs`): one refusal, shared. On the client (jsdom)
 * and on the server (a jsdom document under `renderDirectives`), each with a control written beside the refused value.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const REFUSED = [
  'url(x.png)', 'URL(x.png)', 'Url(x.png)', 'src(x.png)', 'SRC(x.png)', 'image-set("a.png" 1x)',
  '-webkit-image-set(url(a.png) 1x)', 'image(a.png)', 'cross-fade(url(a.png), url(b.png))', 'element(#a)',
  'u\\72l(x.png)', '\\75 rl(x.png)', 'linear-gradient(red, blue), url(x.png)',
];
const ACCEPTED = ['blue', 'linear-gradient(red, blue)', 'rgb(1 2 3)', '0 0 4px red'];
const ALL = [...REFUSED, ...ACCEPTED];

/** One element per value, its value as DATA in state, written to a custom property; `color` is the control beside it. */
const MARKUP = ALL.map((v, i) => `<b id="v${i}" data-vd-state="{ v: '${v.replace(/"/g, '&quot;')}' }"data-vd-style="{ '--x': v, color: 'red' }"></b>`).join('');

let n = 0;
/** A fresh page and kernel per mode, so the two wirings never share a registry. */
const page = async (markup, lifted) => {
  const dom = new JSDOM(`<!doctype html><body>${markup}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment',
    'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  const key = `?style-urls-${++n}`;
  const { wireDirectives, interactions, settled, rejections } = await load('directives', key);
  const { expressions } = await load('directives/expressions', key);
  const warn = console.warn;
  console.warn = () => {};
  try {
    wireDirectives([expressions, lifted ? interactions({ allowUrls: true }) : interactions]);
    await settled();
  } finally {
    console.warn = warn;
  }
  return { doc: dom.window.document, rejections };
};
const client = async (lifted) => {
  const { doc, rejections } = await page(MARKUP, lifted);
  return ALL.map((v, i) => {
    const el = doc.getElementById(`v${i}`);
    return { v, x: el.style.getPropertyValue('--x').trim(), color: el.style.color, codes: rejections(el).map((r) => r.code) };
  });
};

test('the default refuses every URL-loading value and names the property; the controls are written', async () => {
  const rows = await client(false);
  for (const row of rows) assert.equal(row.color, 'red', `CONTROL: the plain property beside ${row.v} is written`);
  for (const row of rows.slice(0, REFUSED.length)) {
    assert.equal(row.x, '', `${row.v}: not written`);
    assert.deepEqual(row.codes, ['style-url-refused'], `${row.v}: refused by name`);
  }
  for (const row of rows.slice(REFUSED.length)) {
    assert.equal(row.x, row.v, `CONTROL: ${row.v} is written under the default`);
    assert.deepEqual(row.codes, [], `CONTROL: ${row.v} draws no refusal`);
  }
});

test('interactions({ allowUrls: true }) writes them all, and refuses nothing', async () => {
  const rows = await client(true);
  for (const row of rows) {
    assert.equal(row.x, row.v, `${row.v}: written under the lift`);
    assert.deepEqual(row.codes, [], `${row.v}: no refusal under the lift`);
  }
});

/** One server render in its own process, under this run's build: the default or the lift, then the served markup. */
const serve = (lifted) =>
  JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--input-type=module', '-'], {
    input: `
      import { JSDOM } from 'jsdom';
      const dom = new JSDOM(${JSON.stringify(`<!doctype html><body>${MARKUP}</body>`)});
      for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement']) globalThis[k] = dom.window[k];
      globalThis._$ssr$ = true;
      console.warn = () => {};
      const { wireDirectives, expressions, interactions, renderDirectives } = await import('@verajs/directives');
      wireDirectives([expressions, ${lifted ? 'interactions({ allowUrls: true })' : 'interactions'}]);
      renderDirectives(dom.window.document);
      console.log(JSON.stringify(dom.serialize()));`,
    encoding: 'utf8', cwd: new URL('..', import.meta.url), timeout: 60000,
  }).trim().split('\n').at(-1));

for (const lifted of [false, true])
  test(`the server${lifted ? ' under the lift' : ''}: ${lifted ? 'every value is served' : 'no URL-loading value is served'}`, () => {
    const doc = new JSDOM(serve(lifted)).window.document;
    ALL.forEach((v, i) => {
      const el = doc.getElementById(`v${i}`);
      assert.equal(el.style.color, 'red', `CONTROL: ${v}'s neighbor property is served`);
      const served = el.style.getPropertyValue('--x').trim();
      if (lifted || i >= REFUSED.length) assert.equal(served, v, `${v}: served`);
      else assert.equal(served, '', `${v}: not served`);
    });
  });

/**
 * **A camelCase key sets nothing, and development says so** (Brian, 2026-12-09). A style key is a CSS name, as
 * `setProperty` takes it: `backgroundColor` writes nothing on either side, and the development build records
 * `style-camel-key` naming it; production records nothing (the branch folds). A dashed key, a custom property with
 * capitals and an all-lower-case key draw no warning.
 */
test('a camelCase style key writes nothing; development names it, production stays silent', async () => {
  const { doc, rejections } = await page(`<b id="k" data-vd-style="{ backgroundColor: 'red', 'background-color': 'blue', color: 'green', '--Gap': '1px' }"></b>`, false);
  const el = doc.getElementById('k');
  assert.equal(el.style.color, 'green', 'CONTROL: the plain key is written');
  assert.equal(el.style.backgroundColor, 'blue', 'the dashed key is written, and the camelCase one before it wrote nothing');
  assert.equal(el.style.getPropertyValue('--Gap'), '1px', 'CONTROL: a custom property keeps its capitals');
  const codes = rejections(el).map((r) => r.code);
  assert.deepEqual(codes, isProduction ? [] : ['style-camel-key'], `exactly one warning in development, none in production (${codes})`);
  if (!isProduction) {
    assert.match(rejections(el)[0].message, /"backgroundColor"/, 'it names the key');
    assert.equal(rejections(el)[0].fix, "Write 'background-color'.", 'and the dashed spelling');
  }
});

/**
 * **The server warns too** (2026-12-09). The server is where a camelCase key once painted (the SSR shim set
 * `background-color` for it); it now writes nothing a browser reads, so the development warning is the only sign left.
 * One render through `@verajs/ssr`'s own DOM in a child process, under this run's build: development prints exactly one
 * `[vera]` warning naming the key, production none; the dashed key beside it is served either way.
 */
test('a camelCase style key rendered through @verajs/ssr warns in development, and only there', () => {
  const out = JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--input-type=module', '-'], {
    input: `
      await import('@verajs/ssr');
      const warned = [];
      console.warn = (...a) => warned.push(a.map(String).join(' '));
      const { wireDirectives, expressions, interactions, renderDirectives } = await import('@verajs/directives');
      const el = document.createElement('b');
      el.setAttribute('data-vd-style', "{ backgroundColor: 'red', color: 'green' }");
      wireDirectives([expressions, interactions]);
      renderDirectives(el);
      console.log(JSON.stringify({ warned, color: el.style.color, dashed: el.style.getPropertyValue('background-color') }));`,
    encoding: 'utf8', cwd: new URL('..', import.meta.url), timeout: 60000,
  }).trim().split('\n').at(-1));
  assert.equal(out.color, 'green', 'CONTROL: the dashed-name key beside it is served');
  assert.equal(out.dashed, '', 'the camelCase key served no background-color');
  const ours = out.warned.filter((w) => w.includes('backgroundColor'));
  assert.equal(ours.length, isProduction ? 0 : 1, `exactly one warning in development, none in production: ${JSON.stringify(out.warned)}`);
  if (!isProduction) assert.match(ours[0], /\[vera\] .*style-camel-key/, 'it is a [vera] warning with its code');
});
