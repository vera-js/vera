/**
 * **The shared scoped-CSS cases, run by Vera's engine** (`docs/scoped-css-spec/fixtures/scoped-css-cases.json`). Each
 * case's expected output, with Vera's prefix for `{prefix}`, is what `scopeCss` gives now; the count is exact, so a
 * case dropped from the file is a red, not a smaller pass. The file's freshness is the gate's
 * `node scripts/scoped-css-cases.mjs --check`; this runs the cases themselves, in both builds.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { scopeCss } from '@verajs/shared-utils';

const CASES = 72;
const spec = JSON.parse(readFileSync(new URL('../docs/scoped-css-spec/fixtures/scoped-css-cases.json', import.meta.url), 'utf8'));

test(`the spec holds exactly ${CASES} cases`, () => {
  assert.equal(spec.cases.length, CASES);
  assert.equal(new Set(spec.cases.map((c) => c.name)).size, CASES, 'every case named once');
});

test('every case gives its expected output with the vd prefix', () => {
  let delivered = 0;
  for (const { name, raw, out } of spec.cases) {
    const got = scopeCss(raw, 'vd', spec.tokens);
    const want = out === null ? null : { hash: out.hash, css: out.css.split('{prefix}').join('vd'), refused: out.refused ?? [] };
    assert.deepEqual(got, want, name);
    if (want !== null) delivered++;
  }
  assert.ok(delivered >= CASES - 5, `CONTROL: most cases deliver (${delivered})`);
});
