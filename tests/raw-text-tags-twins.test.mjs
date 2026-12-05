/**
 * **The raw-text tag list has two copies, held equal** (2026-12-05): the renderer's production scan reads its own
 * `RAW_TEXT_TAGS`, and shared-utils' development `tagShape` (the scan the renderer and lite share) reads another —
 * imported from shared-utils, the list moved the renderer bundle's bytes. A list changed in one copy only would let lite
 * and the renderer disagree on what is raw text in development. Read from the sources, as each declares it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const DECLARED = /^const RAW_TEXT_TAGS = (\/.+\/[a-z]*);$/m;
const listIn = (path) => DECLARED.exec(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'))?.[1];

test('the renderer and shared-utils declare the same raw-text tag list', () => {
  const renderer = listIn('packages/renderer/src/renderer.ts');
  const shared = listIn('packages/shared-utils/src/tag-shape.ts');
  /** CONTROL: both declarations found, and the list holds the tags the scan is about. */
  assert.ok(renderer?.includes('title') && renderer.includes('style'), `renderer list not found: ${renderer}`);
  assert.ok(shared !== undefined, 'shared-utils list not found');
  assert.equal(shared, renderer);
});

test('CONTROL: a list changed in one copy reads as different', () => {
  const renderer = listIn('packages/renderer/src/renderer.ts');
  assert.notEqual(renderer.replace('xmp|', ''), renderer);
});
