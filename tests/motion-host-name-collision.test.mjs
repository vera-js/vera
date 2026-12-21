/**
 * **Two different motions under one rule name: in DEVELOPMENT the second is refused and named, never dressed in the
 * first's rules; production trusts the 64-bit name** (`packages/motion/src/host/host.ts`, `collides`). A collision is a
 * pure function of the motion texts, so a page that would collide in production collides the same way in development
 * first. Production's outcome, both elements under the one name, is pinned below as the documented behavior. A rule name is a 64-bit hash of the text it names, so a
 * real collision is about 1 in 370 billion at ten thousand rules and cannot be produced here; instead the built host is
 * copied with its hash planted constant (every text hashes to one name), which makes every different motion a
 * collision. The retired directives motion pack refused this too; the lean host lost it when the pack went (2026-12-05).
 *
 * A name read back from a server-rendered sheet carries no text, so the first client text under it is adopted: a
 * DIFFERENT server text under that name is the one case this cannot see (pinned below as a named gap).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { distUrl, isProduction, load } from './dist.mjs';

/**
 * The host bundle with FNV-1a's input emptied: the loop never runs, so every text hashes to the offset basis. Matched
 * by the basis's low limb (0x2325 in development, 8997 once minified, where the parameter loses its parentheses), exactly once, or the plant failed.
 */
const source = readFileSync(fileURLToPath(distUrl('motion/host')), 'utf8');
const PLANT = /(\w+)(\)?\s*=>\s*\{)(\s*)let (\w+)\s*=\s*(0x2325|8997)\b/g;
const sites = [...source.matchAll(PLANT)].length;
const planted = join(mkdtempSync(join(tmpdir(), 'vera-collide-')), 'host.js');
writeFileSync(planted, source.replace(PLANT, (_, param, arrow, space, limb, value) => `${param}${arrow}${param}='';${space}let ${limb}=${value}`));

let count = 0;
const page = async (head, body) => {
  const dom = new JSDOM(`<!doctype html><head>${head}</head><body>${body}</body>`, { url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent']) globalThis[k] = dom.window[k];
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} };
  const key = `?collide-${++count}`;
  const kernel = await load('directives/core', key);
  const { motionHost } = await import(`${pathToFileURL(planted).href}${key}`);
  const { intersection } = await load('motion/intersection', key);
  const seen = [];
  const warn = console.warn;
  console.warn = (...args) => seen.push(args.map(String).join(' '));
  try {
    kernel.wireDirectives([motionHost, intersection]);
  } finally {
    console.warn = warn;
  }
  const doc = dom.window.document;
  const marks = ['a', 'b', 'c'].map((id) => doc.getElementById(id)?.getAttribute('data-vm-motion') ?? null);
  return { marks, seen: seen.filter((line) => line.includes('motion-rule-name-collision')) };
};

const FADE = `{ keyframes: { opacity: '0, 1' }, play: 0.6 }`;
const RISE = `{ keyframes: { 'translate-y': '0% 40px, 100% 0px' }, play: 0.6 }`;

test('CONTROL: the plant took, once, and every motion now hashes to one name', async () => {
  assert.equal(sites, 1, `the hash's offset basis matched ${sites} times in the built host`);
  const { marks } = await page('', `<div id="a" data-vd-motion="${FADE}"></div>`);
  assert.match(marks[0] ?? '', /^vm[0-9a-z]{14}$/, 'the first motion is marked with the planted name');
});

test('the same motion twice shares its rules; a different motion under the held name is refused in development', async () => {
  const { marks, seen } = await page('', `<div id="a" data-vd-motion="${FADE}"></div><div id="b" data-vd-motion="${FADE}"></div><div id="c" data-vd-motion="${RISE}"></div>`);
  assert.equal(marks[1], marks[0], 'CONTROL: an equal text under the held name is no collision');
  if (isProduction) {
    assert.equal(marks[2], marks[0], 'production trusts the name: the colliding element is marked under it (documented)');
    assert.equal(seen.length, 0, String(seen));
  } else {
    assert.equal(marks[2], null, 'development: the different text is not dressed in the first one\'s rules');
    assert.equal(seen.length, 1, `development names it once: ${seen}`);
  }
});

test('NAMED GAP (development): a server-rendered name holds no text, so the first client text under it is adopted', { skip: isProduction && 'production does not check (above)' }, async () => {
  const plantedName = (await page('', `<div id="a" data-vd-motion="${FADE}"></div>`)).marks[0];
  const head = `<style data-vm-sheet="motion">[data-vm-motion="${plantedName}"] { opacity: 0.5; }</style>`;
  const { marks, seen } = await page(head, `<div id="a" data-vd-motion="${RISE}"></div><div id="b" data-vd-motion="${FADE}"></div>`);
  assert.equal(marks[0], plantedName, 'the first client text is adopted under the server\'s name (unverifiable: its text is not kept)');
  assert.equal(marks[1], null, 'from then on that text is held, and a different one is refused');
  assert.equal(seen.length, 1, String(seen));
});
