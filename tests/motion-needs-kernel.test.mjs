/**
 * **A motion module wired through the full `@verajs/directives` says what is wrong** (2026-12-23). That entry's
 * `wireDirectives` hands a module no kernel, so none of them can start. Development names the entry to import instead;
 * production stops at the module's first call to what is missing, and `split`, which makes no such call, is taken in
 * silence there and does nothing. CONTROL: each is wired in silence through
 * `@verajs/directives/core`, so the refusal is the entry's and not the module's.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment',
  'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'location']) globalThis[key] = dom.window[key];

/** Every entry a page wires, and its module's name there. */
const MODULES = {
  motion: 'motion', 'motion/host': 'motionHost', 'motion/intersection': 'intersection', 'motion/scroll': 'scroll', 'motion/pointer': 'pointer',
  'motion/tilt': 'tilt', 'motion/kinetics': 'kinetics', 'motion/keyframes': 'keyframes', 'motion/presets': 'presets', 'motion/springs': 'springs',
  'motion/stagger': 'stagger', 'motion/paint': 'paint', 'motion/path': 'path', 'motion/sequence': 'sequence', 'motion/split': 'split',
};
const full = await load('directives');
const core = await load('directives/core');

for (const [entry, name] of Object.entries(MODULES)) {
  test(`${name}, from ${entry}: refused by the full entry, wired by the core one`, async () => {
    const { [name]: module } = await load(entry);
    assert.equal(typeof module, 'function', 'CONTROL: the module is there');
    if (isProduction && name === 'split') {
      assert.doesNotThrow(() => full.wireDirectives([module]));
      document.body.innerHTML = '<p data-vd-split="chars">three words here</p>';
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(document.body.innerHTML, '<p data-vd-split="chars">three words here</p>', 'it does nothing there: the text is left whole');
      document.body.textContent = '';
    } else assert.throws(() => full.wireDirectives([module]), isProduction ? TypeError : /\(motion-needs-kernel\)/);
    if (!isProduction) assert.throws(() => full.wireDirectives([module]), /@verajs\/directives\/core/);
    assert.doesNotThrow(() => core.wireDirectives([module]));
  });
}

test('called with options first, as a page does, it is refused the same way', async () => {
  const { motion } = await load('motion');
  assert.throws(() => full.wireDirectives([motion({ play: 0.6 })]), isProduction ? TypeError : /\(motion-needs-kernel\)/);
});
