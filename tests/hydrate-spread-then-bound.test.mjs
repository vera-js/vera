/**
 * **A binding written after a spread wins at adoption, as it does in a client render.** Bindings commit in the order the
 * tag writes them. A bound attribute the server had served right was taken as committed when the page was adopted, and
 * the spread before it, which is applied afterwards, then wrote its own value over it: `<p ${spread({ id: null })}
 * id=${x}>` lost its id.
 *
 * Each tag is drawn by the client, that markup is adopted, and the page is compared with the client render; then a second
 * draw must leave it so.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { hydrating } from './hydration.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver'])
  globalThis[key] = dom.window[key];

const { html } = await load('core');
const { spread } = await load('renderer/spread');
const renderInto = await hydrating();

const TAGS = {
  'an attribute': (s, x) => html`<p ${s} id=${x}></p>`,
  'before it too': (s, x) => html`<p id=${x} ${s}></p>`,
  'composed': (s, x) => html`<p ${s} id="a ${x} b"></p>`,
  'a boolean': (s, x) => html`<p ${s} ?hidden=${x}></p>`,
  'a URL': (s, x) => html`<a ${s} href=${x}></a>`,
  'after another binding': (s, x) => html`<p ${s} lang=${x} id=${x}></p>`,
  'between two spreads': (s, x, t) => html`<p ${s} id=${x} ${t}></p>`,
  'on the element inside': (s, x) => html`<p ${s}><b id=${x}></b></p>`,
};
const BAGS = [{}, { id: null }, { id: 'z' }, { '?hidden': false }, { '?hidden': true }, { href: null }, { href: '/z' }, { '.id': 'z' }];
const VALUES = ['w', '', null, undefined, false, true];
const attributes = (host) => JSON.stringify([...host.querySelectorAll('*')].map((el) => [el.localName, ...[...el.attributes].map((a) => `${a.name}=${JSON.stringify(a.value)}`).sort()]));
const quiet = (work) => {
  const { warn } = console, said = [];
  console.warn = (...args) => said.push(args.join(' '));
  try { work(); } finally { console.warn = warn; }
  return said;
};
/** The markup a server sends: the client's own, without the renderer's comments. */
const served = (host) => host.innerHTML.replace(/<!--.*?-->/g, '');

test('adopted: every attribute is as a client render leaves it, and stays so on the next draw', () => {
  const wrong = new Map();
  let cases = 0;
  for (const [what, view] of Object.entries(TAGS))
    for (const bag of BAGS)
      for (const x of VALUES) {
        const draw = (host) => renderInto(view(spread(bag), x, spread({ lang: 'en' })), host);
        const client = document.createElement('div');
        quiet(() => draw(client));
        const right = attributes(client);
        const host = document.createElement('div');
        host.innerHTML = served(client);
        const nodes = [...host.querySelectorAll('*')];
        const said = quiet(() => draw(host)).filter((line) => line.includes('hydration'));
        const label = `${what}, ${JSON.stringify(bag)}, ${String(x)}`;
        const add = (why) => wrong.set(what, [...(wrong.get(what) ?? []), `${label}: ${why}`]);
        cases++;
        if (said.length || nodes.some((node, i) => host.querySelectorAll('*')[i] !== node)) add(said[0] ?? 'another element');
        else if (attributes(host) !== right) add(`adopted ${attributes(host)}, client ${right}`);
        else {
          quiet(() => draw(host));
          quiet(() => draw(client));
          if (attributes(host) !== attributes(client)) add(`drawn again ${attributes(host)}, client ${attributes(client)}`);
        }
      }
  assert.equal(cases, 384, 'CONTROL: every case is asked');
  assert.equal(wrong.size, 0, [...wrong].map(([what, rows]) => `${what}: ${rows.length} wrong, the first ${rows[0]}`).join('\n'));
});

test('adopted: on a select too, the binding after the spread wins', () => {
  /** Its own row: a client render applies a select's spread after its options, so there is no client answer to compare. */
  for (const bag of [{ id: null }, { id: 'z' }]) {
    const host = document.createElement('div');
    host.innerHTML = '<select id="w"><option>o</option></select>';
    const select = host.firstChild;
    renderInto(html`<select ${spread(bag)} id=${'w'}><option>o</option></select>`, host);
    assert.equal([...host.querySelectorAll('select')].indexOf(select), 0, 'the served element is kept');
    assert.equal(select.id, 'w', JSON.stringify(bag));
  }
});

test('adopted: with no spread before it, a served attribute is still not written', async () => {
  const writes = async (view) => {
    const host = document.createElement('div');
    host.innerHTML = '<p id="w" lang="en"></p>';
    const seen = [];
    const observer = new MutationObserver((records) => seen.push(...records.map((r) => r.attributeName)));
    observer.observe(host, { attributes: true, subtree: true });
    renderInto(view, host);
    await Promise.resolve();
    seen.push(...observer.takeRecords().map((r) => r.attributeName));
    observer.disconnect();
    return seen;
  };
  assert.deepEqual(await writes(html`<p id=${'w'} lang=${'en'}></p>`), []);
  assert.deepEqual(await writes(html`<p id=${'w'} ${{ value: null }} lang=${'en'}></p>`), [], 'a ref object writes nothing');
  assert.ok((await writes(html`<p id=${'w'} ${spread({ title: 't' })} lang="en"></p>`)).includes('title'), 'CONTROL: a write is seen');
});
