/**
 * **A server-rendered motion value stays inside the rule it is written into.** `renderMotion` writes rules as TEXT into
 * a `<style>`, and that text is serialized into a page. Two things can go wrong there that cannot on the client, where
 * `CSS.supports` and the CSSOM stand between a value and the sheet (measured 2026-12-03):
 *
 * - the HTML parser ends a `<style>` at `</style`, inside a CSS string too, so a value could put an element in the page
 *   (a paint value, and a `when` selector holding it in an attribute string);
 * - a `}` or an unclosed quote or bracket carries the text into a rule of its own, or swallows the rules after it.
 *
 * The same corpus runs on every value a motion attribute supplies, in the sheet and the inline form, with jsdom's document
 * and with vera's server DOM. Read by re-parsing the serialized page: no element the page did not have, and no rule
 * that is not about this element.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';

const OUT = '</style><img id=pwn>';
const PAINTS = ['background', 'color', 'border-color', 'shadow', 'text-shadow'];
const OPACITY = "keyframes: { opacity: '0, 1' }";

const quiet = () => ({ virtualConsole: new VirtualConsole() });
const frames = (key, value, rest = '') => `{ keyframes: { '${key}': '0% ${value}, 100% red' }${rest} }`;
const when = (selector) => `{ ${OPACITY}, play: 0.5, when: '${selector}' }`;

/** Each escape a value could try, in the positions that reach the sheet as text. */
const ATTACKS = {
  ...Object.fromEntries(PAINTS.flatMap((key) => [
    [`${key}: bare end tag`, frames(key, OUT)],
    [`${key}: end tag in a string`, frames(key, `"${OUT}"`)],
    [`${key}: end tag in a function`, frames(key, `color(${OUT})`)],
    /** Played, a value is in an ordinary rule; scrolled, it is inside `@keyframes` and has to close that block first. */
    [`${key}: a rule of its own, played`, frames(key, 'red } body { color: blue', ', play: 1')],
    [`${key}: a rule of its own, scrolled`, frames(key, 'red } } body { color: blue } @media x { y {')],
    [`${key}: an open function`, frames(key, 'rgb(1')],
    [`${key}: an open string`, frames(key, '"red')],
    [`${key}: an open comment`, frames(key, 'red /*')],
    [`${key}: a second declaration, scrolled`, frames(key, 'red; position: fixed')],
    [`${key}: a second declaration, played`, frames(key, 'red; position: fixed', ', play: 1')],
    [`${key}: important, scrolled`, frames(key, 'red !important')],
    [`${key}: important, played`, frames(key, 'red !important', ', play: 1')],
  ])),
  'when: end tag in an attribute string': when(`[data-x="${OUT}"]`),
  'when: an element in an attribute string': when('[data-x="<img id=pwn>"]'),
  'when: an open string': when('[data-x="zz'),
  'when: an open function': when(':is(.zz'),
  'when: an open comment': when('.zz /*'),
  'when: a trailing escape': when('.zz\\'),
  'ease: end tag': `{ ${OPACITY}, ease: 'linear${OUT}' }`,
  'perspective: end tag': `{ keyframes: { 'rotate-x': '0, 1' }, perspective: '10px${OUT}' }`,
  'unit: end tag': `{ keyframes: { 'translate-y': '0px${OUT}, 1px' } }`,
};

/** Values that must still render, each with a text its sheet carries: without them "everything is refused" would pass. */
const KEPT = [
  [frames('background', 'linear-gradient(to right, red, rgb(0 0 0 / 50%))'), 'rgb(0 0 0 / 50%)'],
  [frames('color', 'color-mix(in oklab, red 50%, blue)'), 'color-mix(in oklab, red 50%, blue)'],
  [frames('shadow', 'inset 0 1px 2px rgba(0, 0, 0, 0.5)'), 'inset 0 1px 2px rgba(0, 0, 0, 0.5)'],
  [frames('background', 'var(--a, hsl(calc(1 * 2) 10% 10%))'), 'calc(1 * 2)'],
  [when('.open'), ':where(.open)'],
  [when('.a, .b'), ':where(.a, .b)'],
  [when('[data-x="a(b}"]'), '[data-x="a(b}"]'],
  /** A width band's own range query keeps its `<` (the one `inert` keeps): escaped, the query is invalid in every engine. */
  ["{ keyframes: { opacity: '0% 0, 100% 1; [0-560]: 0% 0.5, 100% 0.5' } }", '@media (width < 561px)'],
];
/** vera's server DOM refuses an escape and `:is()` in a selector before anything here is asked, so these two run under jsdom only. */
const KEPT_IN_JSDOM = [
  [when('.a\\:b'), '.a\\:b'],
  [when(':is(.a, .b)'), ':is(.a, .b)'],
];

/**
 * The server renderer and the paint rows, from motion's own internal entry (directives' motion pack that re-exported
 * both is retired, 2026-12-05). `paint` is the rows themselves: `renderMotion`'s wire takes vocabulary as it is.
 */
const serverMotion = async () => {
  const { renderMotion, paintRows } = await load('motion/internal');
  return { renderMotion, paint: paintRows };
};

/** The page after a render, serialized and parsed again as a browser parses it. */
const rendered = ({ renderMotion, paint }, text, inline) => {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="t">x</div></body></html>', quiet());
  const { document } = dom.window;
  document.getElementById('t').setAttribute('data-vd-motion', text);
  const report = renderMotion(document, { wire: [paint], inline, diagnostics: false });
  const again = new JSDOM(dom.serialize(), quiet()).window.document;
  return {
    report,
    css: [...document.querySelectorAll('style')].map((style) => style.textContent).join('\n'),
    extra: [...again.querySelectorAll('body *, head *')].map((el) => el.localName).filter((name) => !['style', 'div'].includes(name)),
    /** Rules a parser reads in each sheet that are not about this element (jsdom reads `@property --x` as a selector; it is not one). */
    stray: [...again.querySelectorAll('style')].flatMap((style) => [...(style.sheet?.cssRules ?? [])])
      .filter((rule) => rule.selectorText !== undefined && !/^@|data-vm-motion/.test(rule.selectorText))
      .map((rule) => rule.cssText),
  };
};

const run = async (where, kept) => {
  const pack = await serverMotion();
  let reached = 0;
  for (const [text, carries] of kept) {
    const { report, css } = rendered(pack, text, false);
    assert.equal(report.rendered, 1, `${where}: CONTROL ${text} renders`);
    assert.ok(css.includes(carries), `${where}: CONTROL ${carries} reaches the sheet; it is ${css}`);
    reached++;
  }
  assert.equal(reached, kept.length);
  assert.ok(reached >= 8, `the controls are whole: ${reached}`);
  let tried = 0;
  const escaped = [];
  for (const inline of [false, true]) for (const [name, text] of Object.entries(ATTACKS)) {
    const { extra, stray, css } = rendered(pack, text, inline);
    const at = `${name} (${inline ? 'inline' : 'sheet'})`;
    if (extra.length) escaped.push(`${at}: element ${extra}`);
    if (stray.length) escaped.push(`${at}: rule ${stray}`);
    /** Every `<` is escaped but a width band's own query, `(width < 561px)`, which `inert` keeps by its exact shape. */
    if (/<(?!number>)/.test(css.replace(/\(width < \d+px\)/g, ''))) escaped.push(`${at}: a bare < in the sheet`);
    if (/position:|!important/.test(css)) escaped.push(`${at}: a declaration of its own`);
    /** An unclosed token reaches the next rule; the sheet's own closing tail is the one that must survive it. */
    const open = css.replace(/\\[^]/g, '_').replace(/"[^"\n]*"|'[^'\n]*'/g, ' ');
    if (/["']|\/\*/.test(open) || (open.match(/\(/g) ?? []).length !== (open.match(/\)/g) ?? []).length) escaped.push(`${at}: an unclosed token`);
    tried++;
  }
  assert.equal(tried, 2 * Object.keys(ATTACKS).length);
  assert.ok(tried >= 100, `the corpus is whole: ${tried}`);
  assert.equal(escaped.length, 0, `${where}: ${escaped.length} findings over ${tried} renders\n${escaped.join('\n')}`);
};

test('PLANT: the reading sees an element a sheet lets out, and a rule that is not the element\'s', () => {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', quiet());
  const style = dom.window.document.createElement('style');
  style.textContent = `body { color: blue }${OUT}`;
  dom.window.document.head.append(style);
  const again = new JSDOM(dom.serialize(), quiet()).window.document;
  assert.notEqual(again.getElementById('pwn'), null);
  assert.equal(again.querySelector('style').sheet.cssRules[0].selectorText, 'body');
});

/** What the check refuses, then what it must keep: a check that refused the second list would break real pages. */
const LEAVES = [
  '"a\nb"', '"a\rb"', "'a\fb'", '"red', "it's", 'a(]', 'a[)', '(a', 'a)', ')(', 'rgb(1 2 3', 'url(a"b)', 'url(a/*b)', 'red /*', 'red\\',
  'red; color: blue', 'red } b { c: d', 'rgb({)', 'a{b}', 'red !important', '<b', 'a(<)',
  /** Inside an unquoted `url(` CSS has no strings and no comments, whatever its name is spelled with. */
  'url(a"b)} b { c: d } e { f: "g)', 'URL(a"b) c"', 'u\\72l(a"b) c"', '\\75 rl(a"b) c"', 'ur\\6c\r\n(a"b) c"', '\\url(a"b) c"', 'u\\r\\l(a"b) c"', 'f(url(a"b) c")', 'url(a/*b) c */',
  'url(a.png)', 'url( a)', 'url( "a")', 'url(\u00a0"a) c"', '#url(/*)',
];
const STAYS = [
  'red', 'rgb(1 2 3 / 50%)', 'linear(0, 0.5 50%, 1)', '"a\\"b"', '"a\\\nb"', "'}'", '"<b>"', 'red /* x */', 'f(a, g(b)) h([c])', 'a(;)',
  'url("a")', "URL('a;b{}' )", 'curl', '\\(a', '"\\<b"', '"\\\\<b"',
];
const SELECTORS = ['.sm\\:w-1', '.\\32xl\\:w-1', '.w-\\[calc\\(1px\\)\\]', '[a="\\<b"]', '[a="url(x)"]', '[href="a;b{c}"]', ':not(.zz)', 'a > b', '[a="x<y"]', ':is(.a, .b)'];

test('the check itself: a third-party text row and `when`, refused and kept', async () => {
  globalThis.document = new JSDOM('').window.document;
  try {
    const { parseMeasure } = await load('motion/internal');
    const pack = await serverMotion();
    /** A text row that validates nothing itself, as a page's own vocabulary may. */
    const row = { key: 'x', category: 'paint', cssProperty: 'x', defaultUnit: '', units: [''], initial: 0, parseText: (raw) => raw };
    assert.ok(LEAVES.length >= 35 && STAYS.length >= 16 && SELECTORS.length >= 10, 'the lists are whole');
    for (const text of LEAVES) assert.equal(parseMeasure(text, row), null, `refused: ${JSON.stringify(text)}`);
    for (const text of STAYS) assert.equal(parseMeasure(text, row)?.text, text, `kept: ${JSON.stringify(text)}`);
    const asWhen = (selector) => rendered(pack, when(selector), false);
    for (const selector of SELECTORS) {
      const { css, report } = asWhen(selector);
      assert.ok(css.includes(':where('), `when kept: ${selector}; ${JSON.stringify(report.problems)}`);
    }
    /** A text row has no length limit of its own, so the check must be linear: each of these is 200,000 characters. */
    const N = 200_000;
    const long = { nested: ['('.repeat(N / 2) + ')'.repeat(N / 2), true], comments: ['/*'.repeat(N / 2), false], open: ['('.repeat(N), false], string: [`"${'a'.repeat(N)}"`, true] };
    for (const [name, [text, kept]] of Object.entries(long)) {
      const from = performance.now();
      assert.equal(parseMeasure(text, row) !== null, kept, `long: ${name}`);
      assert.ok(performance.now() - from < 2000, `long: ${name} took ${(performance.now() - from).toFixed(0)} ms`);
    }
    for (const text of ['[a="zz', ':is(.zz', '.zz /*', '.zz\\', '.a{}', ':is(.a, url(a"b)c"))']) {
      const { css, report } = asWhen(text);
      assert.equal(css.includes(':where('), false, `when refused: ${text}`);
      assert.ok(report.problems.some((p) => p.code === 'motion-setting-selector' || p.code === 'motion-parse-failed'), `when refused by name: ${text}; ${JSON.stringify(report.problems)}`);
    };
  } finally { delete globalThis.document; }
});

test("with jsdom's document: nothing a motion value says leaves its rule", async () => {
  globalThis.document = new JSDOM('').window.document;
  try { await run("jsdom's document", [...KEPT, ...KEPT_IN_JSDOM]); } finally { delete globalThis.document; }
});

/**
 * **`when` is the only selector setting written into a rule.** The check sits at the one place that writes it, so nothing
 * else would stop a new selector option from being written without one: this renders every setting of type `selector` with
 * a marked string and reads which marks reach the CSS. A new one turns it red, and whoever added it decides.
 */
test('every selector setting, marked: exactly `when` reaches the CSS, in the sheet and inline', async () => {
  globalThis.document = new JSDOM('').window.document;
  try {
    /** One module for both: each bundle inlines its own registry, and the vocabulary has to be wired into the one that is read. */
    const { settings, renderMotion, pathRows, sequenceRows, paintRows } = await load('motion/internal');
    const empty = new JSDOM('<!doctype html><head></head><body></body>', quiet()).window.document;
    renderMotion(empty, { wire: [pathRows, sequenceRows, paintRows], diagnostics: false });
    const keys = settings().filter((setting) => setting.type === 'selector').map((setting) => setting.key).sort();
    for (const key of ['anchor', 'path-selector', 'when']) assert.ok(keys.includes(key), `CONTROL: ${key} is a selector setting; the list is ${keys}`);
    const reach = [];
    for (const key of keys) {
      const mark = `[data-mark="${key}-mark"]`;
      for (const inline of [false, true]) {
        const text = key === 'path-selector'
          ? `{ keyframes: { path: '0, 100' }, 'path-selector': '${mark}', play: 0.5 }`
          : `{ ${OPACITY}, play: 0.5, ${key}: '${mark}' }`;
        const dom = new JSDOM('<!doctype html><html><head></head><body><div id="t">x</div></body></html>', quiet());
        dom.window.document.getElementById('t').setAttribute('data-vd-motion', text);
        renderMotion(dom.window.document, { inline, diagnostics: false });
        const css = [...dom.window.document.querySelectorAll('style')].map((style) => style.textContent).join('');
        if (css.includes(`${key}-mark`)) reach.push(`${key} ${inline ? 'inline' : 'sheet'}`);
      }
    }
    assert.deepEqual(reach, ['when sheet', 'when inline']);
  } finally { delete globalThis.document; }
});

test('the server writes `<` as a CSS escape: an escape that is already there stays the same string', async () => {
  globalThis.document = new JSDOM('').window.document;
  try {
    const pack = await serverMotion();
    const rows = [['[data-x="a<b"]', '[data-x="a\\3c b"]'], ['[data-x="a\\<b"]', '[data-x="a\\3c b"]'], ['[data-x="a\\\\<b"]', '[data-x="a\\\\\\3c b"]']];
    for (const inline of [false, true]) for (const [authored, written] of rows) {
      const { css } = rendered(pack, when(authored), inline);
      assert.ok(css.includes(`:where(${written})`), `${authored}: the sheet has ${written}; it is ${css}`);
    }
  } finally { delete globalThis.document; }
});

test("with vera's server DOM: nothing a motion value says leaves its rule", async () => {
  await import('@verajs/ssr');
  assert.equal(typeof globalThis.document, 'object', "CONTROL: vera's server DOM is installed");
  await run("vera's server DOM", KEPT);
});
