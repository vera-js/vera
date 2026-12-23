/**
 * **What every engine takes for a selector and what it refuses**: the table the server's DOM is held to
 * (`tests/fixtures/selector-grammar.mjs`, read by `tests/ssr-selector-grammar.test.mjs`).
 */
import { expect } from '@esm-bundle/chai';
import { CHROMIUM_REFUSES, ENGINES_ALONE, REFUSED, TAKEN, UNANSWERED, takes } from '../fixtures/selector-grammar.mjs';
import { ENGINE, ON } from './engine.js';

it('the engine takes and refuses what the table says', () => {
  const differ = [];
  for (const [rows, expected] of [[TAKEN, true], [UNANSWERED, true], [ENGINES_ALONE, true], [CHROMIUM_REFUSES, ENGINE?.name !== 'Chromium'], [REFUSED, false]])
    for (const selector of rows)
      for (const filled of [false, true]) {
        const got = takes(document, selector, filled);
        if (got !== expected) differ.push(`${JSON.stringify(selector)}: ${got}, table ${expected}`);
      }
  expect([...new Set(differ)].join('\n'), ON).to.equal('');
  expect(TAKEN.length + REFUSED.length + ENGINES_ALONE.length > 100).to.equal(true);
});
