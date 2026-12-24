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
  'after two spreads': (s, x, t) => html`<p ${s} ${t} id=${x}></p>`,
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
  assert.equal(cases, 432, 'CONTROL: every case is asked');
  assert.equal(wrong.size, 0, [...wrong].map(([what, rows]) => `${what}: ${rows.length} wrong, the first ${rows[0]}`).join('\n'));
});

/** Markup drawn from one set of values and adopted with another: a server whose data has moved on since. */
test('adopted with other values than were served: as a client render of the new ones', () => {
  const wrong = new Map();
  let cases = 0;
  for (const [what, view] of Object.entries(TAGS))
    for (const was of BAGS)
      for (const bag of BAGS)
        for (const [from, to] of [['w', null], ['w', undefined], [null, 'w'], ['w', 'y'], [true, false], [false, true]]) {
          /** What a spread alone put there and no longer names is a difference of its own, and not one of these. */
          if (Object.keys(was).some((key) => !(key in bag))) continue;
          const draw = (host, s, x) => renderInto(view(spread(s), x, spread({ lang: 'en' })), host);
          const server = document.createElement('div');
          const client = document.createElement('div');
          const host = document.createElement('div');
          quiet(() => draw(server, was, from));
          quiet(() => draw(client, bag, to));
          host.innerHTML = served(server);
          const element = host.firstElementChild;
          quiet(() => draw(host, bag, to));
          cases++;
          if (host.firstElementChild !== element) wrong.set(what, [...(wrong.get(what) ?? []), 'another element']);
          else if (attributes(host) !== attributes(client)) wrong.set(what, [...(wrong.get(what) ?? []), `${JSON.stringify(was)} to ${JSON.stringify(bag)}, ${from} to ${to}: adopted ${attributes(host)}, client ${attributes(client)}`]);
        }
  assert.ok(cases > 700, `CONTROL: ${cases} cases`);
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
  const writes = async (view, markup = '<p id="w" lang="en"></p>') => {
    const host = document.createElement('div');
    host.innerHTML = markup;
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
  assert.deepEqual(await writes(html`<p ${spread({})} id=${null}></p>`, '<p id="w"></p>'), ['id'], 'one served and now null is taken away, once');
  /** Nothing of the client's runs against markup it does not match: the page is drawn afresh, and the served tag is left as it was. */
  assert.deepEqual(await writes(html`<p ${spread({})} id=${null}></p><b></b>`, '<p id="w"></p><i></i>'), []);
});

test('adopted: each name served and now null goes, before the spread, which is applied once', () => {
  const adopt = (view) => {
    const host = document.createElement('div');
    host.innerHTML = '<p id="w" lang="en" title="t" class="c"></p>';
    const element = host.firstChild;
    const said = quiet(() => renderInto(view, host));
    assert.deepEqual([host.querySelector('p') === element, said], [true, []], 'the served element is adopted');
    return attributes(host);
  };
  const calls = [];
  const counted = (bag) => {
    const value = spread(bag);
    const apply = value._$apply$;
    return Object.assign(value, { _$apply$(...args) { calls.push([args[0].attributes.length, args.length]); return apply.apply(this, args); } });
  };
  assert.equal(adopt(html`<p ${counted({ class: 'c' })} id=${null} lang=${undefined} title=${null}></p>`), '[["p","class=\\"c\\""]]');
  assert.deepEqual(calls.splice(0), [[1, 4]], 'once, with every argument, after the three names had gone');
  assert.equal(adopt(html`<p ${counted({ id: 'z' })} id=${null} lang=${null} title="t" class="c"></p>`), '[["p","class=\\"c\\"","id=\\"z\\"","title=\\"t\\""]]', "the spread's own value for the name stands");
  assert.equal(calls.length, 1);
});
