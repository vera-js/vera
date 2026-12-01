import { expect } from '@esm-bundle/chai';
import { CASES, ANSWERS, answer } from '../ssr-disabled-cases.mjs';

/**
 * **The engines are the oracle for the server's `:disabled` / `:enabled`**, so their recorded answers must stay theirs.
 * Each engine answers every case through the same `answer()` the server test uses, and is held to its own column of
 * `ANSWERS`. A failure here is an ENGINE that changed its answer (a Playwright update, say), not a server bug: update
 * the table and `docs/BROWSER-LEDGER.md`, then see whether the server's answer (`expected`) should follow.
 */
const ua = navigator.userAgent;
const column = ua.includes('Firefox/') ? 1 : ua.includes('Chrome/') ? 0 : 2;
const ENGINE = ['Chromium', 'Firefox', 'WebKit'][column];

describe(`:disabled / :enabled, ${ENGINE}'s answers are the recorded ones`, () => {
  it('every case, through the shared answer()', () => {
    expect(CASES.length === ANSWERS.length).to.equal(true);
    const changed = [];
    CASES.forEach((c, i) => {
      const got = answer(window, c);
      if (got !== ANSWERS[i][column]) changed.push(`engine ${ENGINE} changed its answer for row ${i}: now ${got}, recorded ${ANSWERS[i][column]} (${c[1]} in ${c[0]}): update the table in tests/ssr-disabled-cases.mjs and docs/BROWSER-LEDGER.md`);
    });
    expect(changed.join('\n')).to.equal('');
  });
});
