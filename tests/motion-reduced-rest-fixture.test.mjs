/**
 * The shared fixture `docs/motion-spec/fixtures/motion-reduced-rest.json`, every row through vera's own code: the
 * centered rest at each stated geometry (the range resolved by the shared grammar's parser), the zero-size step, the
 * `hold` parse and its refusals, the server's rest with no geometry, and a played transition's hold. Every expected
 * value in the file is hand-derived from the spec's arithmetic, so a pass here is vera agreeing with the spec, not
 * with itself. Omni runs the same rows.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<body></body>', { pretendToBeVisual: true, url: 'https://x.test/' });
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'DocumentFragment', 'MutationObserver',
  'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];

const { parseMotion, centeredRest, staticRest } = await load('motion/internal');
const { renderMotion } = await load('motion/ssr');
const fixture = JSON.parse(readFileSync(new URL('../docs/motion-spec/fixtures/motion-reduced-rest.json', import.meta.url), 'utf8'));
const round = (x) => Math.round(x * 1e4) / 1e4;

/** One value through the real parser: its normalized settings and its refusals. */
const parse = (body) => {
  const node = dom.window.document.createElement('div');
  const ctx = { rejected: [], dropped: [] };
  const parsed = parseMotion(node, `{ keyframes: { opacity: '0, 1' }${body ? `, ${body}` : ''} }`, ctx);
  const rejected = [...(parsed?.rejected ?? []), ...ctx.dropped.flatMap((d) => d.rejected)].map((r) => r.code);
  return { settings: parsed?.settings ?? {}, rejected };
};

test('the fixture holds every row the spec derives (floors, unique names)', () => {
  assert.equal(fixture.centered.length, 14);
  assert.equal(fixture.steps.length, 2);
  assert.equal(fixture.hold.length, 13);
  assert.equal(fixture.serverRest.length, 11);
  assert.equal(fixture.transitions.length, 5);
  assert.equal(new Set(fixture.centered.map((c) => c.name)).size, fixture.centered.length);
});

/** The range as the runtime resolves it: each end `e p` at `top + e·size − p·viewport`, defaults (0, 1) and (1, 0). */
const ends = (scroll) => {
  const [first, second] = (scroll ?? '').split(',');
  const [e1, p1] = first ? first.split(' ').map(Number) : [0, 1];
  const [e2, p2] = second ? second.split(' ').map(Number) : [1, 0];
  return { e1, p1, e2, p2 };
};

for (const c of fixture.centered) {
  test(`centered: ${c.name} rests at ${c.rest}`, () => {
    const { settings, rejected } = parse(c.scroll ? `scroll: '${c.scroll}'` : '');
    assert.deepEqual(rejected, [], 'the range parses');
    const { e1, p1, e2, p2 } = ends(settings.scroll);
    const { top, size } = c.element;
    const start = top + e1 * size - p1 * c.viewport;
    const end = top + e2 * size - p2 * c.viewport;
    assert.equal(round(centeredRest(top, size, c.viewport, start, end - start)), c.rest, c.derived);
  });
}

for (const c of fixture.steps) {
  test(`steps: ${c.name}`, () => {
    assert.equal(centeredRest(c.element.top, c.element.size, c.viewport, c.rangeStart, c.rangeSize), c.rest, c.derived);
  });
}

for (const h of fixture.hold) {
  test(`hold: ${h.raw} → ${h.rest ?? h.rejected}`, () => {
    const { settings, rejected } = parse(`hold: ${h.raw}`);
    if (h.rest === null) {
      assert.deepEqual(rejected, [h.rejected], 'refused by name');
      assert.equal(settings.hold, undefined, 'and not read');
    } else {
      assert.deepEqual(rejected, [], 'accepted');
      assert.equal(settings.hold, h.rest);
    }
  });
}

for (const r of fixture.serverRest) {
  test(`serverRest: { ${r.settings} } → ${r.rest}`, () => {
    const { settings, rejected } = parse(r.settings);
    assert.deepEqual(rejected, [], 'the settings parse');
    assert.equal(round(staticRest(settings)), r.rest, r.derived);
    /** And as the server writes it: the rest inline, or nothing for 1 (the tail's own fallback). */
    const doc = new JSDOM(`<body><div id="e" data-vd-motion="{ keyframes: { opacity: '0, 1' }${r.settings ? `, ${r.settings}` : ''} }"></div><div id="elsewhere"></div></body>`).window.document;
    renderMotion(doc);
    assert.equal(doc.getElementById('e').style.getPropertyValue('--vm-rest'), r.rest === 1 ? '' : String(r.rest), 'written by the server');
  });
}

for (const t of fixture.transitions) {
  test(`transitions: { ${t.settings} } → ${t.holdStart ? 'start' : 'end'}`, () => {
    const doc = new JSDOM(`<body><div id="e" data-vd-motion="{ keyframes: { opacity: '0, 1' }, ${t.settings} }"></div></body>`).window.document;
    const report = renderMotion(doc);
    assert.equal(doc.getElementById('e').hasAttribute('data-vm-hold-start'), t.holdStart, t.derived);
    assert.deepEqual(report.problems.map((p) => p.code).filter((code) => code.startsWith('motion-hold')), t.rejected ? [t.rejected] : []);
  });
}
