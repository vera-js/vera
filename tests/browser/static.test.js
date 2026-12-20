import { expect } from '@esm-bundle/chai';
import * as staticDev from '../../packages/static/dist/development/vera-static.js';
import * as staticMin from '../../packages/static/dist/vera-static.min.js';
import { activate, settled, stateOf } from '../../packages/directives/dist/vera-directives-standalone.min.js';
import { failedLoad } from './until.js';

/**
 * **`@verajs/static` in real engines**, both builds (2026-11-18): the engine's own reading of what static writes — a
 * script URL refused, a value never markup, SVG and MathML in their namespaces, an unquoted value before `/>` keeping its
 * slash out. Then **`@verajs/directives` on a static page**: the standalone engine, watching the document, enhances
 * markup a static component writes after load; a SHADOW root is the engine's only once the page activates it (static
 * does not: the engine is a separate package), so that is pinned here rather than claimed.
 */
const TIERS = { 'static dev': staticDev, 'static min': staticMin };
let seq = 0;

for (const [name, { define, html, svg, mathml }] of Object.entries(TIERS)) {
  const tag = (what) => `st-${name.replace(' ', '-')}-${what}-${seq++}`;

  it(`${name}: the engine reads script URLs as refused, values as text, SVG and MathML in their namespaces`, async () => {
    const t = tag('engine');
    window.zqStatic = 0;
    define(t, () => () =>
      html`<a href=${'\u0001 java\tscript:alert(1)'}>a</a><a href=${'/ok'}>ok</a><p>${'<img src=x onerror="window.zqStatic++">'}</p><svg>${svg`<circle r=${'5'}/>`}</svg><math>${mathml`<mi>${'x'}</mi>`}</math>`);
    const el = document.body.appendChild(document.createElement(t));
    const [bad, ok] = el.querySelectorAll('a');
    expect(ok.getAttribute('href'), 'CONTROL: a safe URL written').to.equal('/ok');
    expect(/script/i.test(bad.getAttribute('href') ?? '')).to.equal(false);
    expect(el.querySelectorAll('img').length).to.equal(0);
    expect(el.querySelector('circle').namespaceURI).to.equal('http://www.w3.org/2000/svg');
    expect(el.querySelector('circle').getAttribute('r'), 'no slash taken').to.equal('5');
    expect(el.querySelector('mi').namespaceURI).to.equal('http://www.w3.org/1998/Math/MathML');
    await failedLoad();
    expect(window.zqStatic).to.equal(0);
    el.remove();
  });

  /**
   * **Static's attribute rules in a real engine** (2026-11-19, S1–S4 of the tier suites): `?name` honored; a `.prop`,
   * `!live` or `@event` binding and a function value write NOTHING (they had been written as attributes literally named,
   * a function's source included — measured in all three engines); a nullish whole attribute removed; an iterable child
   * listed; and a value the parser drops (a duplicated attribute) refused, never silently lost.
   */
  it(`${name}: ?name honored; .prop, !live, @event and a function write nothing; null removes; a Set lists; a dropped value refuses`, () => {
    const t = tag('attrs');
    define(t, () => () =>
      html`<p ?hidden=${true} ?inert=${false} class=${null} title=${() => 'app code'}>${new Set(['a', 'b'])}</p><input .value=${'v'} !checked=${true}><button @click=${() => {}}>b</button>`);
    const el = document.body.appendChild(document.createElement(t));
    const p = el.querySelector('p');
    expect(p.hasAttribute('hidden') && !p.hasAttribute('inert'), '?name: present when true, absent when false').to.equal(true);
    expect(p.hasAttribute('class') || p.hasAttribute('title'), 'null and a function: no attribute').to.equal(false);
    expect(p.textContent, 'a Set renders its items').to.equal('ab');
    const junk = [...el.querySelectorAll('*')].flatMap((e) => [...e.attributes].map((a) => a.name)).filter((n) => /^[?.!@]/.test(n));
    expect(junk.join(' '), 'no binding written as an attribute literally named').to.equal('');
    expect(el.innerHTML.includes('app code') || el.innerHTML.includes('=>'), 'no function source in the markup').to.equal(false);
    el.remove();
    /** Called directly, so the refusal throws here rather than reaching the page's error handler (the runner fails on one). */
    const d = tag('dup');
    const Dup = define(d, () => () => html`<b title="a" title=${'dropped'}>t</b>`);
    let thrown;
    try {
      new Dup().connectedCallback();
    } catch (error) {
      thrown = error;
    }
    expect(/static-hole/.test(String(thrown?.message)), `a dropped value is refused: ${thrown?.message}`).to.equal(true);
  });

  /**
   * **Attribute names from tag soup, in the engine** (2026-12-20): every engine's `setAttribute` refuses a name starting
   * with `=`, so a value there is refused, coded; names jsdom refuses and engines take (a quote, a leading digit — the
   * placement fuzz's rotated-seed case among them) render with their value, as written. Called directly (see above).
   */
  it(`${name}: a value under a leading-\`=\` name is refused, coded; a quote or a leading digit in a name renders the value`, () => {
    const render = (draw) => {
      const Class = define(tag('names'), () => () => draw());
      const el = new Class();
      try {
        el.connectedCallback();
      } catch (error) {
        return { error };
      }
      return { el };
    };
    for (const draw of [() => html`<p =x=${'zq'}>y</p>`, () => html`<p ="${'zq'}">y</p>`]) {
      const { error } = render(draw);
      expect(/static-hole\)?$/.test(String(error?.message)), `refused, coded: ${error?.name} ${error?.message}`).to.equal(true);
    }
    const found = ['<a data-x = class = "=', '/>c', " title=' x <!-->"];
    const taken = [
      [() => html(Object.assign([...found], { raw: found }), 'zq', 'zq'), 'a', '"'],
      [() => html`<p a"b=${'zq'}>y</p>`, 'p', 'a"b'],
      [() => html`<p 1a=${'zq'}>y</p>`, 'p', '1a'],
    ];
    for (const [draw, selector, attr] of taken) {
      const { el, error } = render(draw);
      expect(error, `${attr}: not refused (${error?.message})`).to.equal(undefined);
      expect(el.querySelector(selector).getAttribute(attr)?.startsWith('zq'), `${attr}: the value written: ${el.innerHTML}`).to.equal(true);
      expect(el.innerHTML.includes('\u0001'), 'no sentinel left').to.equal(false);
    }
  });
}

/**
 * **Static is immune to a type swap** (2026-11-18): it judges a script AFTER its parse, on the final type. A false
 * `?type` removes nothing real and a `.type` binding is not written (2026-11-19; until then both were written as
 * attributes literally named), so the script stays a JSON block, live and after a round trip.
 */
it('static: a JSON block with a ?type / .type "binding" stays a JSON block after a round trip (static has no such bindings)', () => {
  for (const [i, draw] of [
    (h) => h`<script type="application/json" ?type=${false}>${'alert(1)'}</script>`,
    (h) => h`<script type="application/json" .type=${'text/javascript'}>${'alert(1)'}</script>`,
  ].entries()) {
    const tag = `st-typeswap-${i}-${seq++}`;
    staticMin.define(tag, () => () => draw(staticMin.html));
    const el = document.body.appendChild(document.createElement(tag));
    const back = new DOMParser().parseFromString(`<body>${el.outerHTML}`, 'text/html').querySelector('script');
    expect(back.getAttribute('type'), `shape ${i}: still a JSON block after a round trip`).to.equal('application/json');
    el.remove();
  }
});

it('directives (standalone) enhances markup a static component writes after load; a shadow root once the page activates it', async () => {
  const light = `st-directives-light-${seq++}`;
  const shadow = `st-directives-shadow-${seq++}`;
  activate(document);
  staticDev.define(light, () => () => staticDev.html`<div data-vd-state="{ n: 1 }">x</div>`);
  staticDev.define({ tag: shadow, shadow: 'open' }, () => () => staticDev.html`<div data-vd-state="{ n: 2 }">y</div>`);
  const a = document.body.appendChild(document.createElement(light));
  const b = document.body.appendChild(document.createElement(shadow));
  await settled();
  expect(stateOf(a.querySelector('div'))?.n, 'light DOM: the engine saw the markup static wrote after load').to.equal(1);
  const inShadow = b.shadowRoot.querySelector('div');
  expect(inShadow !== null, 'CONTROL: static rendered into the shadow root').to.equal(true);
  expect(stateOf(inShadow) === null, 'a shadow root is not the engine\'s until activated').to.equal(true);
  activate(b.shadowRoot);
  await settled();
  expect(stateOf(inShadow)?.n, 'activated by the page, the shadow root is enhanced').to.equal(2);
  a.remove();
  b.remove();
});
