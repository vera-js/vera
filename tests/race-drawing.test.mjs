/**
 * **Every race of a candidate asks whether it draws as its base**, and what the comparison answers. A candidate that drops part
 * of a look, or an element, does less work and reads as faster; 31 of the 45 races once had no such check. The reading itself
 * needs layout: `tests/browser/race-drawing.test.js` plants each kind of difference in the engines.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { apart, said } from '../bench/drawing.mjs';

const RACE = fileURLToPath(new URL('../bench/components/race.mjs', import.meta.url));

const element = (name, more = {}) => ({ name, at: `x-a #shadow ${name}`, text: '', box: [0, 0, 100, 20], styles: { '': { color: 'red', width: '100px' }, '::before': { content: 'none' }, '::after': { content: 'none' } }, ...more });
const page = (...elements) => ({ elements, roots: 1 });
const BASE = page(element('button[part="trigger"]'), element('ul'), element('li', { text: 'One' }));
const changed = (k, more) => page(...BASE.elements.map((one, i) => (i === k ? { ...one, ...more } : one)));

test('equal readings are not apart, and a box half a pixel off is equal', () => {
  assert.deepEqual(apart(BASE, structuredClone(BASE)).found, []);
  assert.deepEqual(apart(BASE, changed(1, { box: [0.5, 0, 100, 20.5] })).found, []);
});

test('a length one layout unit off is equal, a larger step is not, and what is around the length still counts', () => {
  const styled = (value) => page(element('ul', { styles: { '': { transform: value } } }));
  const apartBy = (was, now) => apart(styled(was), styled(now)).found.length;
  assert.equal(apartBy('2556.39px', '2556.4px'), 0);
  assert.equal(apartBy('translate(-1.02px, 3px)', 'translate(-1px, 3px)'), 0);
  for (const [was, now] of [['2556.39px', '2556.44px'], ['1px', '2px'], ['1px', '-1px'], ['1px 2px', '1px'], ['1px solid red', '1px solid blue'], ['0.39', '0.4'], ['auto', '4px']])
    assert.equal(apartBy(was, now), 1, `${was} against ${now}`);
});

test('each kind of difference is named with its element, its property and both values', () => {
  const style = { ...BASE.elements[0].styles };
  for (const [other, line] of [
    [changed(0, { styles: { ...style, '': { color: 'blue', width: '100px' } } }), 'style x-a #shadow button[part="trigger"]: color: red, here blue'],
    [changed(0, { styles: { ...style, '::before': { content: '""' } } }), 'pseudo x-a #shadow button[part="trigger"]: ::before content: none, here ""'],
    [changed(1, { box: [0, 0, 100, 24] }), 'box x-a #shadow ul: box: 0,0,100,20, here 0,0,100,24'],
    [changed(1, { box: null }), 'box x-a #shadow ul: box: 0,0,100,20, here not shown'],
    [changed(2, { text: 'Two' }), 'text x-a #shadow li: text: One, here Two'],
    [page(BASE.elements[0], BASE.elements[2]), 'element element 2: 3 elements, 2 here: x-a #shadow ul, here x-a #shadow li'],
    [page(...BASE.elements, element('li')), 'element element 4: 3 elements, 4 here: (none), here x-a #shadow li'],
  ])
    assert.deepEqual(apart(BASE, other).found.map(said), [line]);
});

test('a declared change passes on its own element and property alone, and one that was not met is told apart', () => {
  const allows = [{ element: 'ul', property: 'box', why: 'a taller list' }, { element: 'ul', property: 'color', why: 'stale' }];
  const taller = { box: [0, 0, 100, 24] };
  const { found, used } = apart(BASE, changed(1, taller), allows);
  assert.deepEqual([found, [...used]], [[], [allows[0]]]);
  assert.equal(apart(BASE, changed(0, taller), allows).found.length, 1, 'the same change on another element');
  assert.throws(() => apart(BASE, BASE, [{ element: 'ul', property: 'box' }]), /its property and why/);
});

test('all 45 races are asked: the check depends on there being a candidate, and on nothing a race declares', () => {
  const { stdout, stderr, status } = spawnSync(process.execPath, [RACE], { env: { ...process.env, VERA_RACE_LIST: '1' }, encoding: 'utf8', timeout: 60_000 });
  assert.equal(status, 0, stderr);
  const races = stdout.trim().split('\n');
  assert.equal(new Set(races).size, 45, 'a race was added or removed: read its DRAWS line once, then move this count');
  const source = readFileSync(RACE, 'utf8');
  const from = source.indexOf("if (CANDIDATE !== undefined && process.env.VERA_RACE_DRY !== '1') {");
  const check = source.slice(from, source.indexOf('DRAWS took', from));
  assert.ok(from > 0 && check.includes("Object.keys(VERA).filter((arm) => arm.endsWith(' cand'))"), 'every candidate arm');
  assert.deepEqual([...new Set([...check.matchAll(/\brace\.(\w+)/g)].map(([, name]) => name))], ['drawsAllows'], 'what the check reads of a race');
  assert.ok(from < source.indexOf('for (const arm of order) {'), 'before the first sample');
});
