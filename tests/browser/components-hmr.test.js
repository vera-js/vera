/**
 * **A component's registration guard lets hmr swap it, on a real engine** (the jsdom rows are
 * `tests/components-hmr.test.mjs`). With `@verajs/hmr` wired first, `<vera-button>`'s register module evaluated a
 * second time (a fresh URL, as Vite's re-run is) defines again instead of standing down: the live element, upgraded
 * by the engine to the first class, now runs the second evaluation's members, and no `defined-twice` is said. Core,
 * the renderer and hmr come in by the bare names the button bundle itself imports, so all share one core.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { hmr } from '@verajs/hmr';
import { ON } from './engine.js';

wire([renderer, hmr]);
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const BUTTON = '/packages/components/button/dist/development/vera-button.js';

/** Every function on a prototype (methods, getters, setters), by key: a swap renews the ones the new class brings. */
const functionsOf = (proto) => {
  const out = new Map();
  for (const key of Reflect.ownKeys(proto)) {
    const d = Reflect.getOwnPropertyDescriptor(proto, key);
    if (typeof d.get === 'function') out.set(`${String(key)}:get`, d.get);
    if (typeof d.set === 'function') out.set(`${String(key)}:set`, d.set);
    if (typeof d.value === 'function') out.set(`${String(key)}:value`, d.value);
  }
  return out;
};

describe('components under hmr', () => {
  it(`${ON}: <vera-button>'s register evaluated again swaps the live element, and says no defined-twice`, async () => {
    await import(`${BUTTON}?hmr-guard=1`);
    const live = document.body.appendChild(document.createElement('vera-button'));
    live.textContent = 'Save';
    await frame();
    const Registered = customElements.get('vera-button');
    expect(Registered[Symbol.for('vera.hot')] === true, `${ON}: CONTROL, hmr registered and marked the class`).to.equal(true);
    expect(live instanceof Registered, `${ON}: CONTROL, the engine upgraded the live element`).to.equal(true);
    const before = functionsOf(Registered.prototype);
    expect(before.size > 0, `${ON}: CONTROL, the prototype carries functions to compare`).to.equal(true);
    const said = [];
    const warn = console.warn;
    console.warn = (...args) => said.push(args.map(String).join(' '));
    try {
      await import(`${BUTTON}?hmr-guard=2`);
      await frame();
    } finally {
      console.warn = warn;
    }
    expect(said.filter((line) => line.includes('defined-twice')), `${ON}: ${JSON.stringify(said)}`).to.deep.equal([]);
    expect(customElements.get('vera-button') === Registered, `${ON}: hmr keeps the registered class`).to.equal(true);
    const renewed = [...functionsOf(Object.getPrototypeOf(live))].filter(([key, f]) => before.has(key) && before.get(key) !== f).length;
    expect(renewed > 0, `${ON}: the live element runs the second evaluation's members (${renewed} of ${before.size} renewed)`).to.equal(true);
    expect(live.isConnected && live.textContent.includes('Save'), `${ON}: the element and its content are kept`).to.equal(true);
    live.remove();
  });
});
