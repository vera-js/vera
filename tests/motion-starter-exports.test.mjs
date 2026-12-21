/**
 * **`@verajs/motion/starter` carries exactly the kernel's API and the whole motion bundle's names** (the package root:
 * `motion` and the parts it wires)
 * (`packages/motion/src/starter-entry.ts`). The starter is a page's ONE file: a name the kernel adds later and the
 * starter lacks would send that page to `@verajs/directives/core` for it, which boots a second kernel. So the list is
 * read from both built bundles, never written here: a kernel export added later fails this until the starter has it.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './dist.mjs';

const ROOT = ['enableMotion', 'intersection', 'motion', 'pointer', 'presets', 'scroll'];

test('the starter exports the kernel\'s names plus the root\'s (motion, enableMotion, intersection, scroll, pointer, presets), nothing else', async () => {
  const kernel = Object.keys(await load('directives/core', '?starter-exports')).sort();
  const starter = Object.keys(await load('motion/starter', '?starter-exports')).sort();
  /** CONTROL: a scan that read nothing would compare two empty lists; the kernel has its six (wireDirectives … trust). */
  assert.ok(kernel.includes('wireDirectives') && kernel.length >= 6, `the kernel's list read ${kernel.join(', ')}`);
  for (const name of ROOT) assert.ok(!kernel.includes(name), `the kernel now exports ${name}: say which one the starter carries`);
  assert.deepEqual(starter, [...kernel, ...ROOT].sort());
});

test('each name is a function the page can call', async () => {
  const starter = await load('motion/starter', '?starter-exports');
  for (const [name, value] of Object.entries(starter)) assert.equal(typeof value, 'function', `${name} is ${typeof value}`);
});

/** **`./starter-lite` is the kernel's API, `motionLite` and its three parts' own exports**, read from the built bundles, as above. */
const LITE = ['enableMotion', 'intersection', 'motionLite', 'presets'];

test('the lite starter exports the kernel\'s names plus motionLite, enableMotion, intersection and presets, nothing else', async () => {
  const kernel = Object.keys(await load('directives/core', '?starter-lite-exports')).sort();
  const lite = Object.keys(await load('motion/starter-lite', '?starter-lite-exports')).sort();
  assert.ok(kernel.includes('wireDirectives') && kernel.length >= 6, `the kernel's list read ${kernel.join(', ')}`);
  assert.deepEqual(lite, [...kernel, ...LITE].sort());
  assert.ok(!lite.includes('scroll') && !lite.includes('motion') && !lite.includes('motionHost'), 'CONTROL: the lite file carries no scroll driver, no whole bundle and no bare host');
});
