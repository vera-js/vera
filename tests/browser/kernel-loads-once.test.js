/**
 * **ONE KERNEL PER PAGE, BY CONSTRUCTION: the browser evaluates the kernel module once.**
 *
 * A pack never contains the kernel; the page's modules import it by URL and wire into it. That design rests on a
 * platform fact, that an ES module is evaluated once per URL per page, so it is measured here on every engine rather
 * than read from the spec: two pack modules and the test itself import one URL, and the kernel's development-only
 * question event (each kernel asks, on load, whether one is already on the page) must be dispatched exactly once.
 * The seam pack-a contributes is read by pack-b, which only one shared registry can give.
 */
import { expect } from '@esm-bundle/chai';
import { until } from './until.js';

const KERNEL = '../../packages/directives/dist/development/vera-directives-kernel.js';

describe('the kernel module on a modular page', () => {
  it('two packs and the page import one URL: one evaluation, one registry', async () => {
    let asked = 0;
    document.addEventListener('vera-kernel', () => { asked++; });
    const said = [];
    const warn = console.warn;
    console.warn = (...args) => { said.push(args.join(' ')); warn(...args); };
    let first;
    let second;
    let b;
    try {
      [first, second] = await Promise.all([import(KERNEL), import(KERNEL)]);
      await import('./fixtures/kernel-packs/pack-a.js');
      b = await import('./fixtures/kernel-packs/pack-b.js');
    } finally {
      console.warn = warn;
    }
    expect(asked, 'the kernel module was evaluated exactly once').to.equal(1);
    expect(first === second, 'both imports answer the same module').to.equal(true);
    expect(b.readFromA, 'pack-b reads the seam pack-a contributed: one registry').to.equal('a');
    expect(said.filter((line) => line.includes('kernel-twice')), 'no second kernel was reported').to.deep.equal([]);

    /** CONTROL: the kernel really activates through that one registry, so the counts above describe a working kernel. */
    const name = `once${Date.now()}`;
    let ran = false;
    first.wireDirectives({ name, init: () => { ran = true; } });
    const el = document.createElement('div');
    el.setAttribute(`data-vd-${name}`, '1');
    document.body.appendChild(el);
    await until(() => ran, 'the activation', 2000);
    el.remove();
  });
});
