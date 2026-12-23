/**
 * SSR emission — stage 7's server half, under jsdom.
 *
 * `renderMotion(document, { wire })` runs the same parser and generator the client runs and emits
 * what the client would have delivered: markers on in-scope elements, one `data-vm-sheet` style
 * per tree, `@property` declarations document-level, the `(scripting: none)` neutralizer LAST.
 * The claims here are about the EMITTED TEXT and the marks — value-level "frame 0 actually
 * paints" claims are browser-truth and live in the hydration suite.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><head></head><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'CSSStyleSheet', 'MutationObserver', 'getComputedStyle',
  'IntersectionObserver', 'ResizeObserver']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

/**
 * Motion's own server entry, with the presets module wired as a page wires it (and as `vera-motion-emit` does): the
 * one preset table reaches this parse through the vocabulary registrar `renderMotion` contributes.
 */
const { renderMotion } = await load('motion/ssr');
const { presets } = await load('motion/presets');
const doc = dom.window.document;

const reset = () => {
  doc.body.innerHTML = '';
  for (const style of [...doc.head.children]) style.remove();
};

test('an in-scope element is marked, and its sheet carries the whole delivery in client order', () => {
  reset();
  doc.body.innerHTML = `
    <div id="a" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1', translate-y: '0% 40px, 100% 0px' } }">x</div>`;
  const report = renderMotion(doc);

  assert.equal(report.rendered, 1);
  const el = doc.querySelector('#a');
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'marked with the content hash');

  const style = doc.head.querySelector('style[data-vm-sheet="motion"]');
  assert.ok(style, 'one owned style in head');
  const css = style.textContent;
  assert.match(css, /@property --vm-p \{ syntax: '<number>'; inherits: false; initial-value: 0; \}/,
    'the variable is typed and defaults to 0 — frame 0 with no JS');
  assert.match(css, /@keyframes vm-[0-9a-z]{14}/, 'the generated rule');
  assert.match(css, new RegExp(`\\[data-vm-motion="${el.getAttribute('data-vm-motion')}"\\]`), 'the element rule');
  assert.ok(css.trimEnd().endsWith('@media (scripting: none) { [data-vm-motion][data-vm-motion] { animation: none; } }'),
    'the neutralizer is LAST — its position is its function');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ [^}]*\[data-vm-motion\]\[data-vm-motion\]/,
    'reduced motion neutralizes with it — the designed page, journey skipped');
  /** DOUBLED, structurally pinned: a single-attribute tail loses 0-1-0 vs 0-2-0 to every
   *  element rule regardless of order — and no harness can disable scripting to catch it, so
   *  the selector arithmetic is the only possible witness. */
  assert.ok(!/\{ \[data-vm-motion\] \{/.test(css), 'no single-attribute neutralizer survives');
  assert.ok(css.indexOf('@property') < css.indexOf('@keyframes'), 'declarations before rules');
});

test('two identical elements share every rule; a tuned third adds its own', () => {
  reset();
  doc.body.innerHTML = `
    <div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</div>
    <div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</div>
    <div data-vd-motion="{ keyframes: { opacity: '0% 0.5, 100% 1' } }">x</div>`;
  const report = renderMotion(doc);
  assert.equal(report.rendered, 3);
  const css = doc.head.querySelector('style[data-vm-sheet="motion"]').textContent;
  const keyframes = css.match(/@keyframes vm-[0-9a-z]{14}/g) ?? [];
  assert.equal(keyframes.length, 2, 'two distinct animations, three elements — content-hash dedupe');
  const [first, second] = [...doc.querySelectorAll('[data-vm-motion]')];
  assert.equal(first.getAttribute('data-vm-motion'), second.getAttribute('data-vm-motion'), 'twins share identity');
});

test('a preset resolves through the SAME wire array the page uses', () => {
  reset();
  doc.body.innerHTML = `<div data-vd-motion="fade-up">x</div>`;
  const report = renderMotion(doc, { wire: [presets] });
  assert.equal(report.rendered, 1, 'the preset expanded server-side');
  assert.match(doc.querySelector('div').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/);
});

test('stagger renders SERVER-SIDE since 8a — % offsets go out inline; tick-only still waits for JS', () => {
  reset();
  doc.body.innerHTML = `
    <div data-vd-motion="{ stagger: '10%' }">
      <div id="m0" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</div>
      <div id="m1" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</div>
    </div>
    <div data-vd-motion="{ function: 'drawFrame', scroll: '100%, 0%' }">x</div>`;
  const report = renderMotion(doc);
  assert.equal(report.rendered, 2, 'both members paint frame 0 now');
  /** Two skips: the stagger HOST (a real shape, animates nothing itself) and the tick element. */
  assert.equal(report.skipped, 2, 'the host and the tick element are honestly JS/none-first');
  const m0 = doc.querySelector('#m0');
  const m1 = doc.querySelector('#m1');
  assert.equal(m0.getAttribute('data-vm-motion'), m1.getAttribute('data-vm-motion'),
    'siblings share one identity — the offset is a var, not a rule fork');
  assert.equal(m0.style.getPropertyValue('--vm-so'), '', 'index 0 carries no offset');
  assert.equal(m1.style.getPropertyValue('--vm-so'), '0.1', 'index 1 is one step in, inline from the server');
  const css = doc.head.querySelector('style[data-vm-sheet="motion"]').textContent;
  assert.match(css, /- var\(--vm-so, 0\)/, 'the seek subtracts the offset for everyone, fallback 0');
});

test('a shadow tree gets its OWN sheet — keyframes are tree-scoped — and @property stays in head', () => {
  reset();
  const host = doc.createElement('div');
  doc.body.appendChild(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</div>`;
  const report = renderMotion(doc);

  assert.equal(report.rendered, 1);
  const inner = root.querySelector('style[data-vm-sheet="motion"]');
  assert.ok(inner, 'the sheet lives INSIDE the tree that uses it');
  assert.match(inner.textContent, /@keyframes vm-/);
  assert.ok(inner.textContent.trimEnd().endsWith('@media (scripting: none) { [data-vm-motion][data-vm-motion] { animation: none; } }'),
    'each tree carries its own neutralizers — document rules do not cross the boundary');
  assert.ok(!inner.textContent.includes('@property'), 'registration is document-global, not repeated');
  const head = doc.head.querySelector('style[data-vm-sheet="motion"]');
  assert.ok(head && head.textContent.includes('@property --vm-p'), 'the declaration has a home in head');
});

test('re-rendering the same document converges instead of accumulating', () => {
  reset();
  doc.body.innerHTML = `<div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</div>`;
  renderMotion(doc);
  const once = doc.head.querySelector('style[data-vm-sheet="motion"]').textContent;
  renderMotion(doc);
  assert.equal(doc.head.querySelectorAll('style[data-vm-sheet="motion"]').length, 1, 'one owned style, reused');
  assert.equal(doc.head.querySelector('style[data-vm-sheet="motion"]').textContent, once, 'byte-identical');
});

test('a width band emits its segments and switches, switches after the element rule', () => {
  reset();
  doc.body.innerHTML =
    `<div data-vd-motion="{ keyframes: { opacity: '0% 0.6, 100% 0.6; [0-560]: 0% 0.1, 100% 0.1' } }">x</div>`;
  const report = renderMotion(doc);
  assert.equal(report.rendered, 1);
  const css = doc.head.querySelector('style[data-vm-sheet="motion"]').textContent;
  assert.match(css, /@media \(width < 561px\)/, 'the band is an @media switch, half-open at max + 1');
  const marker = doc.querySelector('[data-vm-motion]').getAttribute('data-vm-motion');
  assert.ok(css.indexOf(`[data-vm-motion="${marker}"][data-vm-motion] { animation:`) <
    css.indexOf('@media (width < 561px)'),
  'cascade order: the switch enters AFTER the element rule or it loses everywhere');
});

/**
 * An element with keyframes and no served rules arrives as the page's own CSS draws it, then jumps when the client drives
 * it, so the report says which one and why. A stagger's parent and a tick function draw nothing here, and are quiet.
 */
test('an element the server cannot serve is named with its reason; one with nothing to draw is not', () => {
  const codes = (value) => {
    reset();
    doc.body.innerHTML = `<div data-vd-motion="${value}">x</div>`;
    const report = renderMotion(doc, { diagnostics: false });
    return [report.rendered, report.skipped, report.problems.map(({ code }) => code)];
  };
  assert.deepEqual(codes(`{ keyframes: { opacity: '0% 0, 100% 1' } }`), [1, 0, []], 'CONTROL: this one is served');
  assert.deepEqual(codes(`{ keyframes: { opacity: '0px 0, 200px 1' } }`), [0, 1, ['motion-ssr-needs-layout']]);
  assert.deepEqual(
    codes(`{ keyframes: { blur: { frames: '0% 4px, 100% 0px', ease: 'ease-in' }, brightness: { frames: '0% 0.5, 100% 1', ease: 'ease-out' } } }`),
    [0, 1, ['motion-inexpressible']], 'two eases on one filter, as the client names it');
  assert.deepEqual(codes(`{ stagger: '10%' }`), [0, 1, ['motion-stagger-no-descendants']], 'a parent of nothing, as the client names it');
  assert.deepEqual(codes(`{ function: 'drawFrame', scroll: '100%, 0%' }`), [0, 1, []]);
});

/** The full engine's half: a plain timed play gates on a state only CSS sees; anything script drives still refuses it. */
test('a state only CSS sees gates a plain play in its rule, and is refused where script drives the element', () => {
  const pass = (value) => {
    reset();
    doc.body.innerHTML = `<div data-vd-motion="${value}">x</div>`;
    const report = renderMotion(doc, { diagnostics: false });
    return { codes: report.problems.map(({ code }) => code), css: doc.querySelector('style[data-vm-sheet="motion"]')?.textContent ?? '' };
  };
  const PLAIN = `keyframes: { 'translate-y': '0% 10px, 100% 0px' }`;
  const hover = pass(`{ ${PLAIN}, play: 0.3, when: '.c:hover *' }`);
  assert.deepEqual(hover.codes, []);
  assert.match(hover.css, /@media \(hover: hover\) \{ :where\(\.c:hover \*\)\[data-vm-motion/);
  assert.match(hover.css, /@media \(hover: none\) \{ :where\(\.c:not\(\*\) \*\)\[data-vm-motion/);
  const focus = pass(`{ ${PLAIN}, play: 0.3, when: '.c:focus-within *' }`);
  assert.deepEqual([focus.codes, focus.css.includes(':where(.c:focus-within *)'), focus.css.includes('(hover:')], [[], true, false]);

  for (const [value, why] of [
    [`{ ${PLAIN}, when: '.c:hover *' }`, 'a scrub'],
    [`{ ${PLAIN}, play: 0.3, run-once: true, when: '.c:hover *' }`, 'a latch'],
    [`{ keyframes: { opacity: '0% 0, 50% 1, 100% 0.5' }, play: 0.3, when: '.c:hover *' }`, 'a stop between'],
    [`{ ${PLAIN}, play: 0.3, when: 'a:visited *' }`, ':visited'],
  ]) assert.deepEqual(pass(value).codes, ['motion-when-blind'], why);
});
