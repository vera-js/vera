/**
 * **`data-vd-css`, the directive** (`@verajs/styles/css`): the text's hash written back, the rules delivered once per
 * hash per tree, a shadow root's own copy, removal a frame after the last user leaves (and not for a keyed reorder),
 * nothing delivered without `@scope`, an authored hash trusted as nothing. jsdom has neither `@scope` nor adopted sheets:
 * the engine's `CSSScopeRule` is stood in where a row needs scoping, and delivery takes the `<style>` path. The pipeline's
 * own output is the spec's (`tests/scoped-css-spec.test.mjs`); here it is only compared with what landed.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load, isProduction } from './dist.mjs';

/** jsdom's CSS parser predates `@scope` and logs each block it cannot parse; that line is the only one dropped. */
const quiet = () => {
  const vc = new VirtualConsole();
  vc.on('jsdomError', (error) => {
    if (!String(error?.message).startsWith('Could not parse CSS stylesheet')) console.error(error);
  });
  return vc;
};
const dom = new JSDOM('<!doctype html><head></head><body></body>', { pretendToBeVisual: true, virtualConsole: quiet() });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment',
  'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'ShadowRoot']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, settled } = await load('directives');
const { scopedCss } = await load('styles/css');
const { scopeCss } = await import('@verajs/shared-utils');
wireDirectives([scopedCss]);

const doc = dom.window.document;
const frame = () => new Promise((resolve) => dom.window.requestAnimationFrame(() => resolve()));
const delivered = (root = doc.head) => [...root.querySelectorAll('style[data-vera-css]')];
const withScope = async (fn) => {
  dom.window.CSSScopeRule = function CSSScopeRule() {};
  try {
    return await fn();
  } finally {
    delete dom.window.CSSScopeRule;
  }
};
const mount = async (html, into = doc.body) => {
  const host = doc.createElement('div');
  host.innerHTML = html;
  into.appendChild(host);
  await settled();
  return host;
};
const said = async (fn) => {
  const lines = [];
  const saved = console.warn;
  console.warn = (...args) => lines.push(args.join(' '));
  try {
    await fn();
  } finally {
    console.warn = saved;
  }
  return lines;
};
/** After every row, pass or fail: no element, no block left in the head, so a red row cannot redden the next. */
test.afterEach(async () => {
  doc.body.replaceChildren();
  await settled();
  await frame();
  await frame();
  for (const style of delivered()) style.remove();
  delete doc._$veraCss$;
});

test('the text becomes its hash, and its rules land once in the head', () => withScope(async () => {
  const text = ':scope { padding: 1rem } h2 { margin: 0 }';
  const want = scopeCss(text, 'vd');
  assert.ok(want !== null && /^[0-9a-f]{16}$/.test(want.hash), 'CONTROL: the pipeline answers a hash');
  const host = await mount(`<article data-vd-css="${text}"><h2>t</h2></article><section data-vd-css="${text}"></section>`);
  const [a, b] = host.children;
  assert.equal(a.getAttribute('data-vd-css'), want.hash, 'the attribute holds the hash');
  assert.equal(b.getAttribute('data-vd-css'), want.hash, 'the second element too');
  const styles = delivered();
  assert.equal(styles.length, 1, 'one rule block for one text, however many elements');
  assert.equal(styles[0].textContent, want.css, 'what landed is the pipeline\'s output');
}));

test('a shadow root gets its own copy, and the document does not get one for it', () => withScope(async () => {
  const text = ':scope { color: teal }';
  const outer = doc.createElement('div');
  doc.body.appendChild(outer);
  const root = outer.attachShadow({ mode: 'open' });
  root.innerHTML = `<p data-vd-css="${text}">x</p>`;
  const { activate } = await load('directives');
  activate(root);
  await settled();
  assert.equal(delivered(root).length, 1, 'the shadow root holds the rules');
  assert.equal(delivered().length, 0, 'the document does not');
}));

test('the rules go a frame after the last user leaves, and a keyed reorder keeps them (CONTROL: removal does remove)', () => withScope(async () => {
  const text = '.x { color: plum }';
  const host = await mount(`<i data-vd-css="${text}"></i><b></b>`);
  const [user, other] = host.children;
  assert.equal(delivered().length, 1, 'CONTROL: delivered');
  let inserted = 0;
  const watch = new dom.window.MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1 && n.hasAttribute('data-vera-css')) inserted++;
  });
  watch.observe(doc.head, { childList: true });
  /** A keyed reorder: the element leaves and comes back in one task. */
  host.insertBefore(other, user);
  host.appendChild(user);
  await settled();
  await frame();
  await frame();
  watch.takeRecords();
  assert.equal(delivered().length, 1, 'still there after the reorder');
  assert.equal(inserted, 0, 'and never inserted again');
  user.remove();
  await settled();
  await frame();
  await frame();
  assert.equal(delivered().length, 0, 'gone once the frame has passed with no user');
  watch.disconnect();
}));

test('each text is remembered once, and the memory leaves with its rules: cycling texts does not grow it (CONTROL: remembered while in use)', () => withScope(async () => {
  /** Five texts, two elements each, three rounds of new texts, then none: the memo holds what is in use, nothing more. */
  const round = (r) => Array.from({ length: 10 }, (_, i) => `<i data-vd-css=".x { padding-top: ${r * 5 + (i % 5)}px }"></i>`).join('');
  const host = await mount(round(0));
  assert.equal(doc._$veraCss$.texts.size, 5, 'CONTROL: one entry per text in use');
  for (const r of [1, 2, 3]) {
    host.innerHTML = round(r);
    await settled();
    await frame();
    await frame();
    assert.equal(delivered().length, 5, `round ${r}: only the texts in use are delivered`);
    assert.equal(doc._$veraCss$.texts.size, 5, `round ${r}: the memo holds only the texts in use`);
  }
  host.remove();
  await settled();
  await frame();
  await frame();
  assert.equal(delivered().length, 0, 'every rule gone');
  assert.equal(doc._$veraCss$.texts.size, 0, 'and every remembered text with it');
}));

test('a move split across tasks within one frame keeps the rules (CONTROL: no return, removed at the frame)', () => withScope(async () => {
  /** Frames driven by hand: the directive reads the window's requestAnimationFrame when its last user leaves. */
  const view = dom.window;
  const real = view.requestAnimationFrame;
  const queue = [];
  const flush = () => queue.splice(0).forEach((fn) => fn(0));
  const task = () => new Promise((resolve) => setTimeout(resolve, 0));
  view.requestAnimationFrame = (fn) => queue.push(fn);
  try {
    const host = await mount('<i data-vd-css=":scope { color: teal }"></i>');
    const user = host.firstElementChild;
    assert.equal(delivered().length, 1, 'CONTROL: delivered');
    user.remove();
    await settled();
    await task();
    host.append(user);
    await settled();
    flush();
    assert.equal(delivered().length, 1, 'back before the frame: kept');
    user.remove();
    await settled();
    await task();
    flush();
    assert.equal(delivered().length, 0, 'CONTROL: not back by the frame: removed');
  } finally {
    view.requestAnimationFrame = real;
  }
}));

test('two copies share one record: the served entry\'s copy holds the full entry\'s rules until its own user leaves', () => withScope(async () => {
  /** A second bundle, as another engine's page would load it: its own module instance, its own inlined record code. */
  const other = await load('styles/css-served', '?copy');
  const host = await mount('<i data-vd-css=":scope { color: maroon }"></i>');
  const hash = host.firstElementChild.getAttribute('data-vd-css');
  assert.equal(delivered().length, 1, 'CONTROL: the full entry delivered');
  /** Detached, so the wired engine never sees it; its tree is still the document. */
  const theirs = doc.createElement('b');
  const release = other.servedCss.apply(theirs, hash);
  assert.equal(typeof release, 'function', 'the other copy found the rules in the record');
  host.remove();
  await settled();
  await frame();
  await frame();
  assert.equal(delivered().length, 1, 'the other copy\'s user keeps them');
  release();
  await frame();
  await frame();
  assert.equal(delivered().length, 0, 'gone after the last user of either copy');
}));

test('the served entry: CSS text styles nothing and development says so once; an unknown hash styles nothing', () => withScope(async () => {
  const { servedCss } = await load('styles/css-served', '?refusal');
  const el = doc.createElement('p');
  const lines = await said(async () => {
    assert.equal(servedCss.apply(el, ':scope { color: red }'), undefined);
    assert.equal(servedCss.apply(el, ':scope { color: blue }'), undefined);
    assert.equal(servedCss.apply(el, '0123456789abcdef'), undefined, 'no rules for it in the tree');
  });
  assert.equal(delivered().length, 0);
  if (isProduction) assert.deepEqual(lines, []);
  else assert.equal(lines.filter((l) => l.startsWith('[vera] ') && l.includes('(css-not-served)')).length, 1, JSON.stringify(lines));
}));

test('a refused :wrapper selector is dropped, the rest delivered, and development names it', () => withScope(async () => {
  const lines = await said(async () => {
    await mount('<p data-vd-css=".card:wrapper { color: navy } .title { margin: 0 }"></p>');
  });
  const rules = delivered();
  assert.equal(rules.length, 1, 'the rest is delivered');
  assert.ok(rules[0].textContent.includes('.title') && !rules[0].textContent.includes(':wrapper'), rules[0].textContent);
  if (isProduction) assert.deepEqual(lines, []);
  else assert.equal(lines.filter((l) => l.startsWith('[vera] ') && l.includes('(css-refused)') && l.includes('.card:wrapper')).length, 1, JSON.stringify(lines));
}));

test('a keyframes block named by a keyword is namespaced like any name, and development says so', () => withScope(async () => {
  const lines = await said(async () => {
    await mount('<p data-vd-css="@keyframes ease { to { opacity: 0 } } .title { animation: 1s ease }"></p>');
  });
  const rules = delivered();
  assert.equal(rules.length, 1);
  assert.match(rules[0].textContent, /@keyframes vd-[0-9a-f]{16}-ease /, 'namespaced, not dropped');
  if (isProduction) assert.deepEqual(lines, []);
  else assert.equal(lines.filter((l) => l.startsWith('[vera] ') && l.includes('(css-keyframes-keyword)') && l.includes('@keyframes ease')).length, 1, JSON.stringify(lines));
}));

test('an element moved into a shadow root is restyled there when its attribute is written again (CONTROL: the document\'s copy goes at the frame)', () => withScope(async () => {
  const { activate } = await load('directives');
  const host = await mount('<p data-vd-css=":scope { color: plum }">x</p>');
  const el = host.firstElementChild;
  assert.equal(delivered().length, 1, 'CONTROL: delivered in the document');
  const outer = doc.createElement('div');
  doc.body.append(outer);
  const root = outer.attachShadow({ mode: 'open' });
  activate(root);
  root.append(el);
  /** The engine does not restart a directive on a move across trees; writing the attribute again does. */
  el.setAttribute('data-vd-css', el.getAttribute('data-vd-css'));
  await settled();
  await frame();
  await frame();
  assert.equal(delivered(root).length, 1, 'the shadow root has the rules');
  assert.equal(delivered(root)[0].getAttribute('data-vera-css'), el.getAttribute('data-vd-css'), 'under the same hash');
  assert.equal(delivered().length, 0, 'the document\'s copy went with its last user');
}));

test('without @scope nothing is delivered, and development says so once', async () => {
  const lines = await said(async () => {
    await mount('<p data-vd-css=".x { color: red }"></p><p data-vd-css=".y { color: red }"></p>');
  });
  assert.equal(delivered().length, 0, 'nothing delivered: it would style the whole page');
  if (isProduction) assert.deepEqual(lines, []);
  else {
    assert.equal(lines.filter((l) => l.includes('(css-no-scope)')).length, 1, `once: ${JSON.stringify(lines)}`);
    assert.match(lines[0], /^\[vera\] /);
  }
});

test('a server\'s rules for a hash are taken over: counted, and removed after the last user leaves', () => withScope(async () => {
  const out = scopeCss(':scope { color: olive }', 'vd');
  const style = doc.createElement('style');
  style.setAttribute('data-vera-css', out.hash);
  style.textContent = out.css;
  doc.head.appendChild(style);
  const host = await mount(`<p data-vd-css="${out.hash}"></p><p data-vd-css="${out.hash}"></p>`);
  assert.equal(delivered().length, 1, 'the server\'s block, not a second copy');
  assert.equal(delivered()[0], style, 'the very node the server wrote');
  host.firstElementChild.remove();
  await settled();
  await frame();
  await frame();
  assert.equal(delivered().length, 1, 'kept while one user remains');
  host.remove();
  await settled();
  await frame();
  await frame();
  assert.equal(delivered().length, 0, 'gone after the last');
}));

test('on the server: a <style> in the head once per hash, the hash in the attribute, and the client takes it over', () => withScope(async () => {
  const { renderDirectives } = await load('directives');
  const server = new JSDOM('<!doctype html><head></head><body><p data-vd-css=":scope { color: navy }"></p><p data-vd-css=":scope { color: navy }"></p></body>', { virtualConsole: quiet() });
  const sdoc = server.window.document;
  renderDirectives(sdoc);
  const want = scopeCss(':scope { color: navy }', 'vd');
  const html = server.serialize();
  assert.equal(html.split('data-vera-css=').length - 1, 1, 'one block for two elements');
  assert.equal(sdoc.querySelector('style[data-vera-css]').textContent, want.css, 'in the markup, as text');
  assert.equal(html.includes(want.css.split('\n')[0]), true, 'CONTROL: the block is in the serialized markup');
  const ps = [...sdoc.body.querySelectorAll('p')].map((p) => p.getAttribute('data-vd-css'));
  assert.deepEqual(ps, [want.hash, want.hash], 'both attributes hold the hash');
  /** The client receives that markup: its own document, the server's block taken over, nothing delivered twice. */
  doc.head.insertAdjacentHTML('beforeend', sdoc.head.innerHTML);
  const host = await mount(sdoc.body.innerHTML);
  assert.equal(delivered().length, 1, 'the server\'s block, not a second copy');
  host.remove();
  await settled();
  await frame();
  await frame();
  assert.equal(delivered().length, 0, 'removed after the last user, like a delivered one');
}));

test('an authored hash styles nothing, and an empty or blank text delivers nothing', () => withScope(async () => {
  for (const value of ['0123456789abcdef', '', '   ', '@import']) {
    await mount(`<p data-vd-css="${value}"></p>`);
    assert.equal(delivered().length, 0, JSON.stringify(value));
  }
  await mount('<p data-vd-css=":scope { color: red }"></p>');
  assert.equal(delivered().length, 1, 'CONTROL: a real text delivers');
}));
