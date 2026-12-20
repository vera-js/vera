/**
 * **`@verajs/motion/starter` carries exactly the kernel's API and the four names a reveal page wires**
 * (`packages/motion/src/starter-entry.ts`). The starter is a page's ONE file: a name the kernel adds later and the
 * starter lacks would send that page to `@verajs/directives/core` for it, which boots a second kernel. So the list is
 * read from both built bundles, never written here: a kernel export added later fails this until the starter has it.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './dist.mjs';

const FOUR = ['enableMotion', 'intersection', 'motion', 'presets'];

test('the starter exports the kernel\'s names plus motion, enableMotion, intersection and presets, nothing else', async () => {
  const kernel = Object.keys(await load('directives/core', '?starter-exports')).sort();
  const starter = Object.keys(await load('motion/starter', '?starter-exports')).sort();
  /** CONTROL: a scan that read nothing would compare two empty lists; the kernel has its six (wireDirectives … trust). */
  assert.ok(kernel.includes('wireDirectives') && kernel.length >= 6, `the kernel's list read ${kernel.join(', ')}`);
  for (const name of FOUR) assert.ok(!kernel.includes(name), `the kernel now exports ${name}: say which one the starter carries`);
  assert.deepEqual(starter, [...kernel, ...FOUR].sort());
});

test('each name is a function the page can call', async () => {
  const starter = await load('motion/starter', '?starter-exports');
  for (const [name, value] of Object.entries(starter)) assert.equal(typeof value, 'function', `${name} is ${typeof value}`);
});
