/**
 * The `allow` screen, shared with omni: docs/motion-spec/fixtures/bind-allow-screen.json, every case through the real
 * `bind` of the interactions pack. A bound `allow` keeps every everyday feature; a device feature passes only when the
 * same `<iframe>` carries a static `data-vd-allow-devices` naming it; each dropped feature is reported once with
 * `bind-allow-dropped`. The fixture is the spec: omni's twin reads the same file.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, interactions, settled, rejections, stateOf } = await load('directives');
const doc = dom.window.document;
wireDirectives(interactions);

const fixture = JSON.parse(readFileSync(new URL('../docs/motion-spec/fixtures/bind-allow-screen.json', import.meta.url), 'utf8'));

test('the fixture holds its floor: the 15 device features, each alone, plus the shared cases', () => {
  assert.equal(fixture.devices.length, 15);
  assert.equal(fixture.cases.length, 27, 'every case is counted: a case added or lost changes this number');
  for (const device of fixture.devices)
    assert.ok(fixture.cases.some((c) => c.value === device && c.dropped?.[0] === device), `${device} has its own case`);
});

for (const c of fixture.cases) {
  test(`allow screen: ${c.name}`, async () => {
    const target = c.target ?? 'allow';
    const host = doc.createElement('div');
    host.setAttribute('data-vd-state', "{ v: '' }");
    const el = doc.createElement(c.element);
    if (c.cap !== undefined) el.setAttribute('data-vd-allow-devices', c.cap);
    el.setAttribute(`data-vd-bind-${target}`, 'v');
    host.appendChild(el);
    doc.body.appendChild(host);
    await settled();
    stateOf(host).v = c.value;
    await settled();
    const codes = rejections(el).map((r) => r.code);
    if (c.refused) {
      assert.ok(codes.includes(c.refused), `refused with ${c.refused}`);
      assert.equal(el.hasAttribute(target), false, 'and nothing written');
    } else {
      assert.equal(el.getAttribute(target), c.expect, 'the written value');
      const dropped = rejections(el).filter((r) => r.code === 'bind-allow-dropped');
      assert.equal(dropped.length, c.dropped.length, 'one report per dropped feature');
      if (!isProduction) for (const feature of c.dropped) assert.ok(dropped.some((r) => r.message.includes(`"${feature}"`)), `${feature} is named`);
    }
    host.remove();
  });
}
