/**
 * **Motion's sentences reach the reader on their own** (2026-10-09). Motion's prose lives in `@verajs/motion`'s own
 * table, and `@verajs/motion` ON ITS OWN, unwired — the embedder this table was moved for — prints the sentence from ITS
 * OWN development bundle, and the bare code with its arguments in production. The scenario runs in its own process:
 * motion's reporter is module state.
 *
 * Routes A–D (the pack's connector, an extension's reporter, the parse refusals, the sequence tick) and the prose
 * seam's merge rule ran through directives' motion pack, retired 2026-12-05; they are on the porting checklist, and the
 * kernel's prose seam needs a row of its own on the directives side.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { printed } from './console-args.mjs';

const SCENARIO = process.env.VERA_MOTION_ROUTE;

if (SCENARIO) {
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const k of ['window', 'document', 'HTMLElement', 'HTMLCanvasElement', 'customElements', 'Node', 'Element',
    'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
    'MutationObserver', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  const said = [];
  console.warn = (...args) => said.push(printed(args).map(String).join(' '));
  const report = (rejected) => process.stdout.write(JSON.stringify({ said, rejected }));
  const { pageProblem } = await load('motion/internal');
  pageProblem('motion-function-not-function', ['bad', 'number']);
  report([]);
} else {
  const run = (scenario) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
      encoding: 'utf8',
      env: { ...process.env, VERA_MOTION_ROUTE: scenario },
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };

  test('@verajs/motion on its own, unwired: its own bundle says the sentence (development) or the bare code (production)', () => {
    const { said } = run('standalone');
    assert.equal(said.length, 1, said.join(' | '));
    if (isProduction) assert.equal(said[0], '[vera] motion-function-not-function: the page (bad, number)');
    else assert.match(said[0], /^\[vera\] motion: the page — wireFunctions: 'bad' is number, not a function[\s\S]*\(motion-function-not-function\)$/);
  });
}
