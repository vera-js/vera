/**
 * A bound URL reaches no link through a directive, in a real engine: `bind-xlink:href`, and an SVG animation's `to`,
 * `from`, `by` and `values`, whatever the value. And no script, style or never-shown element takes a value from `data-vd-text`.
 * The control is the same markup with the URL written by hand: the engine runs it on a click.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, interactions, expressions, renderDirectives, settled, rejections } from '../../packages/directives/dist/development/vera-directives.js';
import { until } from './until.js';

wireDirectives([expressions, interactions]);

const URL_ = 'javascript:void(window.sinkRan=1)';
const mount = async (markup, value = URL_) => {
  window.sinkRan = 0;
  const host = document.createElement('div');
  host.setAttribute('data-vd-state', `{ v: '${value}' }`);
  host.innerHTML = markup;
  document.body.append(host);
  await settled();
  return host;
};
const click = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

it('CONTROL: a hand-written animation value runs on a click', async () => {
  const host = await mount(`<svg><a><set attributeName="href" begin="0s" fill="freeze" to="${URL_}"></set><text y="20">t</text></a></svg>`);
  await until(() => host.querySelector('a').href.animVal !== '', 'the animation sets the address', 3000);
  click(host.querySelector('a'));
  await until(() => window.sinkRan === 1, 'the click runs the URL', 3000);
  host.remove();
});

for (const target of ['to', 'from', 'by', 'values'])
  it(`${target} is refused, a javascript: URL and an ordinary value alike, and a click runs nothing`, async () => {
    for (const value of [URL_, '#good', '0;50;100']) {
      const host = await mount(`<svg><a><set attributeName="href" begin="0s" fill="freeze" data-vd-bind-${target}="v" data-vd-bind-lang="v"></set><text y="20">t</text></a></svg>`, value);
      const set = host.querySelector('set');
      expect(set.getAttribute('lang'), 'CONTROL: its neighbor is bound').to.equal(value);
      expect(set.getAttribute(target), value).to.equal(null);
      expect(rejections(set).map((r) => r.code)).to.include('bind-refused-target');
      click(host.querySelector('a'));
      expect(window.sinkRan, 'the click runs nothing').to.equal(0);
      host.remove();
    }
  });

it('CONTROL: every other attribute of an animation binds', async () => {
  const host = await mount('<svg><rect><animate attributeName="x" data-vd-bind-dur="v"></animate></rect></svg>', '9s');
  expect(host.querySelector('animate').getAttribute('dur')).to.equal('9s');
  host.remove();
});

it('bind-xlink:href is refused, and the link keeps its authored address', async () => {
  const host = await mount('<svg><a xlink:href="#" data-vd-bind-xlink:href="v" data-vd-bind-title="v"><text y="20">t</text></a></svg>');
  const a = host.querySelector('a');
  expect(a.getAttribute('title'), 'CONTROL: its neighbor is bound').to.equal(URL_);
  expect(a.getAttribute('xlink:href')).to.equal('#');
  host.remove();
});

it('no element whose text is code or is read raw takes a text', async () => {
  window.sinkRan = 0;
  const region = document.createElement('div');
  region.setAttribute('data-vd-state', "{ v: 'window.sinkRan=2' }");
  const rows = [['script', ''], ['script', 'application/json'], ['style', ''], ['iframe', ''], ['noscript', ''], ['xmp', ''], ['noembed', ''], ['noframes', ''], ['plaintext', '']];
  for (const [name, type] of rows) {
    /** Made by hand: a script from `innerHTML` never runs, whatever its text. */
    const el = document.createElement(name);
    if (type) el.type = type;
    el.setAttribute('data-vd-text', 'v');
    region.append(el);
  }
  const control = document.createElement('p');
  control.setAttribute('data-vd-text', 'v');
  region.append(control);
  document.body.append(region);
  await settled();
  expect(control.textContent, 'CONTROL: an ordinary element takes it').to.equal('window.sinkRan=2');
  const els = [...region.children].filter((el) => el !== control);
  expect(els.map((el) => el.textContent)).to.deep.equal(rows.map(() => ''));
  for (const el of els) expect(rejections(el).map((r) => r.code), el.localName).to.deep.equal(['text-refused-target']);
  expect(window.sinkRan).to.equal(0);
  region.remove();
});

it('a bound type never turns a JSON block into a script that runs', async () => {
  window.sinkRan = 0;
  const block = (type) => {
    const script = document.createElement('script');
    script.type = type;
    return script;
  };
  const control = block('text/javascript');
  control.textContent = 'window.sinkRan = 3';
  document.body.append(control);
  expect(window.sinkRan, 'CONTROL: the same script runs with its type written by hand').to.equal(3);
  control.remove();
  window.sinkRan = 0;
  const region = document.createElement('div');
  region.setAttribute('data-vd-state', "{ t: 'text/javascript', v: 'window.sinkRan=4' }");
  const script = block('application/json');
  const input = document.createElement('input');
  for (const el of [script, input]) el.setAttribute('data-vd-bind-type', 't');
  script.setAttribute('data-vd-text', 'v');
  region.append(script, input);
  document.body.append(region);
  await settled();
  expect(input.getAttribute('type'), 'CONTROL: its neighbor is bound').to.equal('text/javascript');
  /** First: whether it ran is the point, and the old answer differs by engine. */
  expect(window.sinkRan, 'the text never ran').to.equal(0);
  expect(script.type, "the author's type").to.equal('application/json');
  expect(script.textContent, 'the text is refused too').to.equal('');
  expect(rejections(script).map((r) => r.code)).to.include('bind-refused-target');
  region.remove();
});

it("data is never a directive: bound in the page, and bound in served markup the page then activates", async () => {
  const REGION = `<div data-vd-state="{ v: 'secret', secret: 'another key' }"><p data-vd-bind-data-vd-text="v" data-vd-bind-data-id="v"></p></div>`;
  const box = document.createElement('div');
  box.innerHTML = REGION;
  renderDirectives(box);
  for (const [what, markup] of [['bound in the page', REGION], ['served', box.innerHTML]]) {
    const host = document.createElement('div');
    host.innerHTML = markup;
    document.body.append(host);
    await settled();
    const p = host.querySelector('p');
    expect(p.getAttribute('data-id'), `CONTROL: ${what}, an ordinary name is bound`).to.equal('secret');
    expect(p.textContent, `${what}: the directive it names did not run`).to.equal('');
    expect(p.hasAttribute('data-vd-text'), what).to.equal(false);
    host.remove();
  }
});

/**
 * A frame, since the thing to see is a navigation. The bound one is ready before the control frame starts, so when the
 * control has left its page the bound one has had longer to leave its own.
 */
it('a bound content on a refresh meta does not navigate, and a hand-written one does', async () => {
  /** The file this page's own import loaded: the production pass serves another one and refuses the development build. */
  const pack = performance.getEntriesByType('resource').find(({ name }) => /\/vera-directives\.(?:min\.)?js(?:\?|$)/.test(name)).name;
  const away = new URL('../../package.json', import.meta.url).href;
  const frame = (markup) => {
    const el = document.createElement('iframe');
    el.loads = 0;
    el.addEventListener('load', () => el.loads++);
    el.srcdoc = markup;
    document.body.append(el);
    return el;
  };
  const bound = ['<meta http-equiv="refresh" data-vd-bind-content="v">', '<meta data-vd-bind-content="v" HTTP-EQUIV="refresh">', '<meta http-equiv="refresh" content="99" data-vd-bind-content="v">'].map((meta) =>
    frame(`<div data-vd-state="{ v: '0;url=${away}' }"><i data-vd-bind-title="v"></i>${meta}</div>
      <script type="module">import * as d from '${pack}'; d.wireDirectives([d.expressions, d.interactions]); d.activate(document); await d.settled(); window.ready = 1;</script>`));
  for (const el of bound) {
    await until(() => el.contentWindow?.ready === 1, 'the bound frame is ready', 8000);
    expect(el.contentDocument.querySelector('i').title, 'CONTROL: the directives ran').to.equal(`0;url=${away}`);
  }
  const control = frame(`<meta http-equiv="refresh" content="0;url=${away}">`);
  await until(() => control.loads === 2, 'CONTROL: the hand-written one navigates', 8000);
  for (const el of bound) expect(el.loads, 'the bound frame stayed').to.equal(1);
  for (const el of [...bound, control]) el.remove();
});
