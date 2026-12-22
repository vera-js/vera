/**
 * The renderer's attribute-name scan (`TAG_END`, renderer.ts) writes the name as one first character (`=` or a quote
 * may open it) then the name class, in place of an optional `=` and an alternation (`(=?[^…=]+|=)`), which cost more to
 * scan. This row holds the two to the same language: the SHIPPED literal, read from the built bundle under test, and
 * the reference form built from that literal's own tail, run over EVERY string of up to 5 characters drawn from the
 * characters that decide a name (whitespace, `=`, both quotes, `<`, `>`, `/`, a letter, a backtick), must give the same
 * matches, indices and groups. A planted wrong class (the first character refusing `=`) must differ, so the comparison
 * can fail.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { distUrl } from './dist.mjs';

const source = readFileSync(fileURLToPath(distUrl('renderer')), 'utf8');
const literals = source.match(/\/>\|\[ \\t\\n\\f\\r\]\(\?:.*?\|\$\)\/g/g) ?? [];
const NAME = String.raw`([^\t\n\f\r >/][^\t\n\f\r >=/]*)`;
const REFERENCE_NAME = String.raw`(=?[^\t\n\f\r >=/]+|=)`;
const CHARS = [' ', '\t', '=', '"', "'", '<', '>', '/', 'a', '`'];

/** Every match of `re` over `s`, as text: index, whole match and every group. */
const matches = (re, s) => {
  re.lastIndex = 0;
  const out = [];
  let m;
  while ((m = re.exec(s)) !== null) {
    out.push([m.index, ...m]);
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  return JSON.stringify(out);
};

/** Counts and the first differing string, over every string of up to `depth` characters. */
const compare = (a, b, depth) => {
  let strings = 0, withMatch = 0, differ = 0, first;
  const walk = (s, d) => {
    strings++;
    const x = matches(a, s);
    if (x !== '[]') withMatch++;
    if (x !== matches(b, s)) { differ++; first ??= s; }
    if (d > 0) for (const c of CHARS) walk(s + c, d - 1);
  };
  walk('', depth);
  return { strings, withMatch, differ, first };
};

test('the shipped TAG_END is found once, with the one-first-character name', () => {
  assert.equal(literals.length, 1, `TAG_END literal found ${literals.length} times`);
  assert.ok(literals[0].includes(NAME), `the name group is not ${NAME}: ${literals[0]}`);
});

test('the shipped name matches exactly what the optional `=` and its alternation matched, on every string up to 5 characters', () => {
  const shipped = new RegExp(literals[0].slice(1, -2), 'g');
  const reference = new RegExp(shipped.source.replace(NAME, REFERENCE_NAME), 'g');
  assert.notEqual(reference.source, shipped.source);
  const r = compare(shipped, reference, 5);
  assert.deepEqual(r, { strings: 111111, withMatch: 64003, differ: 0, first: undefined }, `differs first on ${JSON.stringify(r.first)}`);
});

test('a planted wrong class (the first character refusing `=`) differs, so the comparison can fail', () => {
  const shipped = new RegExp(literals[0].slice(1, -2), 'g');
  const reference = new RegExp(shipped.source.replace(NAME, REFERENCE_NAME), 'g');
  const planted = new RegExp(shipped.source.replace(NAME, NAME.replace('>/][', '>=/][')), 'g');
  assert.notEqual(planted.source, shipped.source);
  const r = compare(planted, reference, 5);
  assert.equal(r.strings, 111111);
  assert.ok(r.differ > 0, 'the planted class was not seen');
  assert.equal(matches(planted, ' =a=x') === matches(reference, ' =a=x'), false);
});
