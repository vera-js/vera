/**
 * **`allowRefresh`: a page lets its own bound refresh through**, by an entry of its own (`@verajs/renderer/allow-refresh`,
 * `@verajs/directives/allow-refresh`). By default every tier refuses a bound `content` on a `<meta http-equiv>`
 * (`tests/meta-instruction-binding.test.mjs`). Each rule is held on both writers: a template's hole and `data-vd-bind`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://page.example/at' });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event',
  'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'CSSStyleSheet', 'MutationObserver', 'location', 'history']) globalThis[key] = dom.window[key];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
const doc = dom.window.document;

const gates = { template: (await load('renderer/allow-refresh')).allowRefresh, directive: (await load('directives/allow-refresh')).allowRefresh };
let made = 0;

/** What `console.warn` said while `run` ran. */
const saying = async (run) => {
  const lines = [];
  const { warn } = console;
  console.warn = (...args) => lines.push(args.join(' '));
  try {
    await run();
  } finally {
    console.warn = warn;
  }
  return lines;
};

/** A page's writer: fresh copies, wired with `option`; `write(value)` binds it to the meta's content and returns the attribute after. */
const WRITERS = {
  template: async (option, meta = '<meta http-equiv="refresh"') => {
    const q = `?allow-refresh-${++made}`;
    const { html, wire } = await load('core', q);
    const { renderer, renderInto } = await load('renderer', q);
    const said = await saying(() => wire([renderer(option === undefined ? {} : { allowRefresh: option })]));
    const host = doc.createElement('div');
    /** One template, called for every write: two literals would be two templates. */
    const strings = Object.assign([`${meta} content=`, '>'], { raw: [`${meta} content=`, '>'] });
    return {
      said,
      write: async (value) => {
        renderInto(html(strings, value), host);
        return host.querySelector('meta').getAttribute('content');
      },
      element: () => host.querySelector('meta'),
    };
  },
  directive: async (option, meta = '<meta http-equiv="refresh"') => {
    const v = await load('directives', `?allow-refresh-${++made}`);
    let said;
    said = await saying(() => v.wireDirectives([v.expressions, option === undefined ? v.interactions : v.interactions({ allowRefresh: option })]));
    const host = doc.createElement('div');
    host.innerHTML = `<div data-vd-state="{ to: null }">${meta} data-vd-bind-content="to"></div>`;
    doc.body.append(host);
    await v.settled();
    return {
      said: said.filter((line) => line.includes('refresh-gate')),
      write: async (value) => {
        v.stateOf(host.firstElementChild).to = value;
        await v.settled();
        return host.querySelector('meta').getAttribute('content');
      },
      element: () => host.querySelector('meta'),
      close: async () => {
        host.remove();
        await v.settled();
      },
    };
  },
};

for (const [writer, open] of Object.entries(WRITERS)) {
  const allowRefresh = gates[writer];
  /** One case: a writer wired with `option`, closed after, and the lines its writes said. */
  const row = (name, option, run, meta) =>
    test(`${writer}: ${name}`, async () => {
      const p = await open(option, meta);
      try {
        const lines = [];
        const write = async (value) => {
          let after;
          lines.push(...(await saying(async () => { after = await p.write(value); })));
          return after;
        };
        await run({ ...p, write, lines });
      } finally {
        await p.close?.();
      }
    });

  row('CONTROL: with no option a bound refresh is refused', undefined, async (p) => {
    assert.equal(await p.write('0;url=/next'), null);
  });

  row('allowRefresh(true) writes any target, a later one too, and nullish removes it', allowRefresh(true), async (p) => {
    assert.equal(await p.write('5;url=/next'), '5;url=/next');
    assert.equal(await p.write('5;url=https://elsewhere.example/'), '5;url=https://elsewhere.example/');
    assert.equal(await p.write(null), null);
    assert.deepEqual(p.lines, []);
  });

  /** Each writer treats the two as it does on any attribute: a template writes the word, a directive takes them for off and on. */
  row('false and true as the whole content are what they are on any attribute of this writer', allowRefresh(true), async (p) => {
    assert.equal(await p.write('0;url=/next'), '0;url=/next', 'CONTROL');
    assert.equal(await p.write(false), writer === 'template' ? 'false' : null);
    assert.equal(await p.write(true), writer === 'template' ? 'true' : '');
  });
  const plain = '<meta name="description"';
  row('CONTROL: the same two on a meta that is no instruction', undefined, async (p) => {
    assert.equal(await p.write(false), writer === 'template' ? 'false' : null);
    assert.equal(await p.write(true), writer === 'template' ? 'true' : '');
  }, plain);

  const asked = [];
  row('a function is asked with the URL and the element, once a text, and its true writes', allowRefresh((url, element) => (asked.push([url.href, element]), url.origin === 'https://page.example')), async (p) => {
    assert.equal(await p.write("0; url='next?a=1'"), "0; url='next?a=1'");
    assert.equal(await p.write("0; url='next?a=1'"), "0; url='next?a=1'");
    assert.deepEqual(asked, [['https://page.example/next?a=1', p.element()]]);
    assert.equal(await p.write('0;url=//elsewhere.example/'), "0; url='next?a=1'", 'refused: the element keeps what it had');
    assert.equal(asked.length, 2);
    assert.equal(p.lines.length, 1);
    assert.match(p.lines[0], /^\[vera\] allowRefresh: <meta> — .*refresh-refused/);
    if (!isProduction) assert.match(p.lines[0], /did not answer true/);
    assert.equal(await p.write('30'), '30', 'no URL: the document\'s own is asked about');
    assert.equal(asked[2][0], 'https://page.example/at');
  });

  row('an answer that is not true is a no: a promise, a word, nothing', allowRefresh((url) => ({ '/promise': Promise.resolve(true), '/word': 'yes' })[url.pathname]), async (p) => {
    for (const to of ['/promise', '/word', '/none']) assert.equal(await p.write(`0;url=${to}`), null, to);
    assert.equal(p.lines.length, 3);
  });

  row('a function that throws refuses', allowRefresh(() => { throw new Error('boom'); }), async (p) => {
    assert.equal(await p.write('0;url=/next'), null);
    assert.match(p.lines[0], /refresh-refused/);
    if (!isProduction) assert.match(p.lines[0], /threw: "boom"/);
  });

  let unread = 0;
  row('a content that goes nowhere: the function is not asked, and it is refused', allowRefresh(() => (unread++, true)), async (p) => {
    assert.equal(await p.write('soon'), null);
    assert.equal(unread, 0);
    assert.equal(await p.write('0;url=/next'), '0;url=/next', 'CONTROL');
  });
  row('a content that goes nowhere is written under true', allowRefresh(true), async (p) => {
    assert.equal(await p.write('soon'), 'soon');
  });

  for (const [how, rule] of [['true', true], ['a function that answers true', () => true]])
    row(`a javascript: or data: target is refused under ${how}`, allowRefresh(rule), async (p) => {
      for (const to of ['javascript:alert(1)', ' JaVa\nScript:alert(1)', '"javascript:alert(1)', 'data:text/html,x']) assert.equal(await p.write(`0;url=${to}`), null, to);
      assert.equal(p.lines.length, 4);
      assert.equal(await p.write('0;url=/next'), '0;url=/next', 'CONTROL');
    });

  row('another http-equiv is refused under true', allowRefresh(true), async (p) => {
    assert.equal(await p.write("default-src 'none'"), null);
    assert.match(p.lines[0], /refresh-refused/);
  }, '<meta http-equiv="Content-Security-Policy"');

  row('the http-equiv is read without case, and a meta with none binds as always', allowRefresh(() => false), async (p) => {
    assert.equal(await p.write('0;url=/next'), null);
  }, '<meta http-equiv="REFRESH"');
  row('a named meta binds as always', allowRefresh(() => false), async (p) => {
    assert.equal(await p.write('0;url=/next'), '0;url=/next');
    assert.deepEqual(p.lines, []);
  }, '<meta name="description"');

  for (const [what, given] of [['a bare true', true], ['a bare function', () => true], ['a function marked by nobody', Object.assign(() => true, { refresh: true })]])
    row(`${what} is no gate: said at wiring, and the refresh stays refused`, given, async (p) => {
      assert.equal(p.said.length, 1, 'said once');
      assert.match(p.said[0], /^\[vera\] .*refresh-gate/);
      if (!isProduction) assert.ok(p.said[0].includes(`from '@verajs/${writer === 'template' ? 'renderer' : 'directives'}/allow-refresh'`), p.said[0]);
      assert.equal(await p.write('0;url=/next'), null);
    });
}

test('directive: an http-equiv the element gains after its bind is live is asked about at the next write', async () => {
  const p = await WRITERS.directive(gates.directive(() => false), '<meta');
  assert.equal(await p.write('0;url=/first'), '0;url=/first', 'CONTROL: no http-equiv yet');
  p.element().setAttribute('http-equiv', 'refresh');
  let after;
  await saying(async () => { after = await p.write('0;url=/second'); });
  assert.equal(after, '0;url=/first');
  await p.close();
});

test('template: the parts of a content are judged joined, and a bound http-equiv stays refused', async () => {
  const q = `?allow-refresh-${++made}`;
  const { html, wire } = await load('core', q);
  const { renderer, renderInto } = await load('renderer', q);
  wire([renderer({ allowRefresh: gates.template((url) => url.pathname === '/next/7') })]);
  const host = doc.createElement('div');
  const draw = (id) => renderInto(html`<meta http-equiv="refresh" content="0;url=/next/${id}">`, host);
  draw(7);
  assert.equal(host.firstElementChild.getAttribute('content'), '0;url=/next/7');
  await saying(() => draw(8));
  assert.equal(host.firstElementChild.getAttribute('content'), '0;url=/next/7');
  await saying(() => renderInto(html`<meta http-equiv=${'refresh'} content="0;url=/x">`, host));
  assert.equal(host.querySelector('meta').hasAttribute('http-equiv'), false);
});

/**
 * The target is judged where the browser will resolve it. A template's element is asked about before it is inserted, so its own
 * document is not that place yet: not for a plain element of the other window, nor for a component of this page moved there.
 */
test('template: in another window a target is resolved against that window, the first write included', async () => {
  const frame = doc.createElement('iframe');
  doc.body.append(frame);
  const there = frame.contentDocument;
  there.head.append(Object.assign(there.createElement('base'), { href: 'https://other.example/x/' }));
  dom.window.customElements.define('refresh-moved', class extends dom.window.HTMLElement {});
  for (const [what, host, base] of [
    ['CONTROL: this page', doc.createElement('div'), 'https://page.example/'],
    ["the other window's own element", there.createElement('div'), 'https://other.example/x/'],
    ['a component of this page moved there', doc.createElement('refresh-moved'), 'https://other.example/x/'],
  ]) {
    const q = `?allow-refresh-${++made}`;
    const { html, wire } = await load('core', q);
    const { renderer, renderInto } = await load('renderer', q);
    const asked = [];
    wire([renderer({ allowRefresh: gates.template((url) => asked.push(url.href) > 0) })]);
    (base.includes('other') ? there : doc).body.append(host);
    const draw = (to) => renderInto(html`<meta http-equiv="refresh" content="0;url=${to}">`, host);
    draw('first');
    draw('second');
    assert.deepEqual(asked, [`${base}first`, `${base}second`], what);
    assert.equal(host.firstElementChild.baseURI, base === 'https://page.example/' ? 'https://page.example/at' : base, `${what}: where the browser resolves it`);
    host.remove();
  }
  frame.remove();
});

test('allowRefresh takes true or a function, and says so', () => {
  for (const rule of [undefined, false, 'true', {}]) for (const allowRefresh of Object.values(gates)) assert.throws(() => allowRefresh(rule), { name: 'TypeError', message: /refresh-rule/ });
});
