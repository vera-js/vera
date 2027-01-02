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
/**
 * **A person's own element around their own words**, as an app's pages hold them. Tag, what must be true of the served
 * markup, and why. `shown`: the words are the element's own child, in no hidden element. `hidden`: they are in the
 * hidden element for unassigned content, because the browser puts them there too.
 */
const WORDS = '<p>Words of a person</p>';
const OWN = {
  'a class with nothing in it': ['st-bare', 'shown'],
  'one that only adds a class': ['st-class', 'shown'],
  'one that only listens for a click': ['st-click', 'shown'],
  'init with a setup that gives no render': ['st-nothing', 'shown'],
  'the same with a sheet of its own': ['st-styled', 'shown'],
  'init with a setup that gives null': ['st-setup-null', 'shown'],
  'a render that gives null (it is a render, and ends)': ['st-null', 'hidden'],
  'a render that gives undefined': ['st-undefined', 'hidden'],
  'one that reads its words in connectedCallback and draws them': ['st-reads', 'hidden'],
  'a template with no slot': ['st-slotless', 'hidden'],
  'an empty template': ['st-empty', 'hidden'],
  'a template with a slot': ['sc-light', 'slotted'],
  'a class that says its children are its own': ['st-owns', 'shown'],
};

/** The server in its own process (its shim installs a DOM, which must not meet this file's jsdom): `wired` says whether slots are. */
const serverRun = (wired, body) =>
  JSON.parse(
    execFileSync(process.execPath, [...process.execArgv, '--input-type=module', '-e', `
import { renderToString, renderToStringAsync } from '@verajs/ssr';
import { wire } from '@verajs/core';
const { styles } = await import('@verajs/styles');
wire([styles]);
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
out.swaps = (await renderToString(${JSON.stringify(FIXTURE)}, { tag: 'sc-swaps', children: ${JSON.stringify(KIDS)} })).html;
out.shadow = (await renderToString(${JSON.stringify(FIXTURE)}, { tag: 'sc-shadow', children: ${JSON.stringify(KIDS)} })).html;
out.waits = (await renderToStringAsync(${JSON.stringify(FIXTURE)}, { tag: 'sc-page', children: ${JSON.stringify(`<sc-waits>${KIDS}</sc-waits><sc-waits><b>x</b></sc-waits><sc-light>${KIDS}</sc-light>`)} })).html;
out.select = (await renderToString(${JSON.stringify(SELECT)}, { children: ${JSON.stringify(OPTIONS)} })).html;
for (const [name, [tag]] of Object.entries(${JSON.stringify(OWN)})) {
  const page = await renderToString(${JSON.stringify(FIXTURE)}, { tag, children: ${JSON.stringify(WORDS)} });
  out[name] = page.html;
  out[name + ' (styles)'] = page.styles;
}
try { await renderToString(${JSON.stringify(FIXTURE)}, { tag: 'st-throws', children: ${JSON.stringify(WORDS)} }); out.throws = 'nothing was thrown'; } catch (error) { out.throws = error.message; }
`);
const UNWIRED = serverRun(false, `
out.select = (await renderToString(${JSON.stringify(SELECT)}, { children: ${JSON.stringify(OPTIONS)} })).html;
try { await renderToString(${JSON.stringify(FIXTURE)}, { tag: 'st-throws', children: ${JSON.stringify(WORDS)} }); out.throws = 'nothing was thrown'; } catch (error) { out.throws = error.message; }
`);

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

/**
 * As many children as it was written with, the same first and the same last, and one of them another node: the list
 * made before the setup is not what the host holds, and is not served.
 */
test('a setup that changes its middle child for an element of its own: the server serves the new one and not the old', async () => {
  assert.equal(plain(SERVED.swaps), '<sc-swaps><main><!--[--><b>one</b><i>its own</i><b>two</b><!--]--></main></sc-swaps>');
  /**
   * KNOWN: the same three nodes on the client, in another order. Its element was put in after the client listed the
   * children, and the client places such a one ahead of them; the server lists what the host holds, in its order.
   */
  assert.equal(plain(await client('sc-swaps', KIDS)), '<sc-swaps><main><!--[--><i>its own</i><b>one</b><b>two</b><!--]--></main></sc-swaps>');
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

let own = 0;
for (const [name, [tag, how]] of Object.entries(OWN))
  test(`a person's words in their own element, ${how}: ${name}`, async () => {
    const served = SERVED[name];
    const drawn = plain(await client(tag, WORDS));
    assert.equal(plain(served), drawn, `the server's, then the client's:\n  ${served}\n  ${drawn}`);
    if (how === 'shown') {
      assert.ok(served.endsWith(`>${WORDS}</${tag}>`), `the words are the element's own child: ${served}`);
      assert.doesNotMatch(served, /<ins\b|data-vm-light|data-vm-unassigned/, `nothing hides them and no light tree is stated: ${served}`);
    } else if (how === 'hidden') {
      assert.ok(served.includes(`<ins hidden="" data-vm-unassigned="">${WORDS}</ins>`), `the hidden element holds them, as in the browser: ${served}`);
      assert.match(served, new RegExp(`^<${tag} data-vm-light="1:0">`), served);
    } else {
      assert.ok(served.includes(`<!--[-->${WORDS}<!--]-->`), `in the slot, between its markers: ${served}`);
    }
    own++;
  });

test('the one that reads its words in connectedCallback draws them, so they are read with no script', () => {
  assert.ok(SERVED['one that reads its words in connectedCallback and draws them'].endsWith('<em>Words of a person</em></st-reads>'));
});

test('the sheet of a component that draws nothing is still served', () => {
  assert.match(SERVED['the same with a sheet of its own (styles)'], /st-styled[\s\S]{0,40}color:\s*rebeccapurple/);
  assert.doesNotMatch(SERVED['init with a setup that gives no render (styles)'], /rebeccapurple/, 'CONTROL: and only its own');
});

test('a setup that throws reads as it did, slots wired or not', () => {
  assert.match(UNWIRED.throws, /<st-throws> threw while rendering.*the setup said no/s, 'CONTROL: the error names the tag and the cause');
  assert.equal(SERVED.throws, UNWIRED.throws);
});

test('CONTROL: six cases and thirteen elements of a person\'s own were compared', () => {
  assert.equal(compared, 6);
  assert.equal(own, 13);
});
