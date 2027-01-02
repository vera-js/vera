/**
 * **On the server a component's setup finds its children, as it does in the browser, with slots wired.** The client's
 * slots module records a host when it comes to life and moves nothing until its first render ends; the server took every
 * host's children out before its setup ran. So a select read no options and served none, and a light host's setup saw
 * an empty element. The server now leaves them through setup: a shadow host's never move, and a light host's leave it
 * as its first render is written, by the client's rule (what the host holds then is its light content).
 *
 * Each case is rendered by the real server in a process of its own and by the client here, in jsdom, from one fixture,
 * and the two are compared; what a setup counted is drawn, so the markup says what it saw. The cases are the ones a
 * moved capture could get wrong: a comment among the children, text where the render begins, a host that keeps what
 * it did not draw, a setup that takes a child away or wraps one, and the asynchronous chain with a sibling prepared
 * while a callback waits. CONTROL: each case's children are in both answers, and the cases are counted.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const FIXTURE = new URL('./fixtures/ssr/setup-children-ssr.js', import.meta.url).href;
const SELECT = new URL('../packages/components/select/kit/vera-select.js', import.meta.url).href;
const KIDS = '<b>one</b>text<b>two</b>';
/** Tag, the children it is written with, and a word that must be in both answers. */
const CASES = {
  'a light host with a slot': ['sc-light', KIDS, '<p>2</p>'],
  'a comment among the children': ['sc-light', '<b>one</b><!--c-->text<!--d-->', '<p>1</p>'],
  'text where the render begins': ['sc-text', '<b>one</b>tail', 'tail'],
  'a host that keeps what it did not draw': ['sc-keeps', KIDS, 'two'],
  'a setup that takes its first child away': ['sc-takes', KIDS, 'two'],
  'a setup that wraps a child in an element of its own': ['sc-wraps', KIDS, '<section><b>one</b></section>'],
};
const OPTIONS = '<option value="v">Vanilla</option><option value="p" selected>Pistachio</option>';

/** The server in its own process (its shim installs a DOM, which must not meet this file's jsdom): `wired` says whether slots are. */
const serverRun = (wired, body) =>
  JSON.parse(
    execFileSync(process.execPath, [...process.execArgv, '--input-type=module', '-e', `
import { renderToString, renderToStringAsync } from '@verajs/ssr';
import { wire } from '@verajs/core';
${wired ? "const { slots } = await import('@verajs/renderer/slots'); wire([slots]);" : ''}
console.warn = () => {};
const out = {};
${body}
process.stdout.write(JSON.stringify(out));
`], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
  );
const SERVED = serverRun(true, `
for (const [name, [tag, children]] of Object.entries(${JSON.stringify(CASES)})) {
  out[name] = (await renderToString(${JSON.stringify(FIXTURE)}, { tag, children })).html;
  out[name + ' (async)'] = (await renderToStringAsync(${JSON.stringify(FIXTURE)}, { tag, children })).html;
}
out.shadow = (await renderToString(${JSON.stringify(FIXTURE)}, { tag: 'sc-shadow', children: ${JSON.stringify(KIDS)} })).html;
out.waits = (await renderToStringAsync(${JSON.stringify(FIXTURE)}, { tag: 'sc-page', children: ${JSON.stringify(`<sc-waits>${KIDS}</sc-waits><sc-waits><b>x</b></sc-waits><sc-light>${KIDS}</sc-light>`)} })).html;
out.select = (await renderToString(${JSON.stringify(SELECT)}, { children: ${JSON.stringify(OPTIONS)} })).html;
`);
const UNWIRED = serverRun(false, `out.select = (await renderToString(${JSON.stringify(SELECT)}, { children: ${JSON.stringify(OPTIONS)} })).html;`);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'MutationObserver', 'ShadowRoot', 'CSSStyleSheet', 'Event', 'CustomEvent'])
  globalThis[key] = dom.window[key];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
const { wire, flush } = await load('core');
const { renderer } = await load('renderer');
const { slots } = await load('renderer/slots');
wire([renderer, slots]);
await import(FIXTURE);
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

/**
 * What differs and is no disagreement: the client's empty anchor comments, the inline style of its hidden element, and
 * the host's statement of its light tree, which the server writes for the page that hydrates.
 */
const plain = (markup) => markup.replace(/ style="[^"]*"/g, '').replace(/<!---->/g, '').replace(/ data-vm-light="[^"]*"/g, '');
const client = async (tag, children) => {
  const wrap = document.body.appendChild(document.createElement('div'));
  const quiet = console.warn;
  console.warn = () => {};
  try {
    wrap.innerHTML = `<${tag}>${children}</${tag}>`;
    flush();
    await settle();
  } finally {
    console.warn = quiet;
  }
  const markup = wrap.innerHTML;
  wrap.remove();
  return markup;
};

let compared = 0;
for (const [name, [tag, children, word]] of Object.entries(CASES))
  test(`the server serves what the client draws: ${name}`, async () => {
    const drawn = plain(await client(tag, children));
    assert.ok(drawn.includes(word), `CONTROL: the case is in the client's answer: ${drawn}`);
    assert.equal(plain(SERVED[name]), drawn, `the server's, then the client's:\n  ${SERVED[name]}\n  ${drawn}`);
    assert.equal(SERVED[`${name} (async)`], SERVED[name], 'and the chain that waits serves the same');
    compared++;
  });

test('a shadow host that reads its children in setup counts them, and they stay its light children', () => {
  assert.equal(SERVED.shadow, `<sc-shadow><template shadowrootmode="open"><p>2</p><slot></slot></template>${KIDS}</sc-shadow>`);
});

test('the chain that waits: two hosts whose callbacks wait and one that does not each count their own children', () => {
  const counts = [...SERVED.waits.matchAll(/<p>(\d)<\/p>/g)].map(([, n]) => n);
  assert.deepEqual(counts, ['2', '1', '2'], SERVED.waits);
  assert.equal(SERVED.waits.split('<b>one</b>text<b>two</b>').length, 3, `each host's children are served once, in its own slot: ${SERVED.waits}`);
  assert.equal(SERVED.waits.split('<b>x</b>').length, 2, SERVED.waits);
});

test('a select served with slots wired is the select served without them: its value and both options', () => {
  assert.ok(UNWIRED.select.includes('>Pistachio</span>'), 'CONTROL: the unwired server writes the chosen value');
  assert.equal((UNWIRED.select.match(/role="option"/g) ?? []).length, 2, 'CONTROL: and both options');
  assert.equal(SERVED.select, UNWIRED.select);
});

test('CONTROL: six cases were compared', () => {
  assert.equal(compared, 6);
});
