/**
 * **`scripts/bundle-diff.mjs --same-program` says "the same" only of a module that runs the same.** A bundle shown so
 * needs no timing, so a change it lets through is a change nobody measures: each row below plants one and must read
 * NOT SHOWN, with the reason. The controls are the changes a pure move makes, and must read the same.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOL = fileURLToPath(new URL('../scripts/bundle-diff.mjs', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'vera-bundle-diff-'));
after(() => rmSync(dir, { recursive: true, force: true }));

const BASE = [
  'import{m as e}from"@x/y";',
  'const t=(n,r)=>n.size-r,o=n=>t(n,1)+t(n,2);',
  'const{p:z}=globalThis.q;',
  'const s=new Map,i=({k:n})=>({n}),l=1;',
  's.set(l,o);e(s,i,z);globalThis.go(t);',
  'export{s as store,o};',
].join('');
/** The same module with its declarations moved and every local called something else. */
const MOVED = [
  'import{m as a}from"@x/y";',
  'const g=1,h=({k:b})=>({n:b}),c=(b,d)=>b.size-d;',
  'const{p:y}=globalThis.q;',
  'const f=new Map,u=w=>c(w,1)+c(w,2);',
  'f.set(g,u);a(f,h,y);globalThis.go(c);',
  'export{f as store,u as o};',
].join('');

const read = (before, after, ...flags) => {
  const [a, b] = [join(dir, 'a.js'), join(dir, 'b.js')];
  writeFileSync(a, before);
  writeFileSync(b, after);
  const { status, stdout, stderr } = spawnSync(process.execPath, [TOOL, a, b, ...flags], { encoding: 'utf8', timeout: 60_000 });
  assert.equal(stderr, '');
  return { status, stdout };
};
const swap = (from, to) => {
  assert.equal(MOVED.split(from).length, 2, `the plant's text stands once: ${from}`);
  return MOVED.replace(from, to);
};

test('a module whose declarations moved and whose locals were renamed is the same program', () => {
  for (const other of [BASE, MOVED]) {
    const { status, stdout } = read(BASE, other, '--same-program');
    assert.equal(status, 0, stdout);
    assert.match(stdout, /^THE SAME PROGRAM$/m);
  }
});

/** Each plant, and what the tool must say of it. */
const PLANTS = {
  'an operator': ['b.size-d', 'b.size+d', /CHANGE, only in/],
  'swapped operands': ['b.size-d', 'd-b.size', /CHANGE, only in/],
  'swapped arguments': ['f.set(g,u)', 'f.set(u,g)', /a name maps two ways/],
  'a constant': ['c(w,2)', 'c(w,3)', /CHANGE, only in/],
  'another function called': ['globalThis.go(c)', 'globalThis.go(u)', /a name maps two ways/],
  'another global': ['new Map', 'new Set', /CHANGE, only in/],
  'const made let': ['const f=', 'let f=', /CHANGE, only in/],
  'a property name': ['globalThis.go(', 'globalThis.no(', /a property name: p:go → p:no/],
  'a shorthand key': ['({n:b})', '({x:b})', /a property name: p:n → p:x/],
  'an export renamed': ['u as o', 'u as v', /a property name: p:o → p:v/],
  'the order of two calls': ['a(f,h,y);globalThis.go(c);', 'globalThis.go(c);a(f,h,y);', /stands in another order/],
};
for (const [what, [from, to, says]] of Object.entries(PLANTS)) {
  test(`planted: ${what}, is not the same program`, () => {
    const { status, stdout } = read(BASE, swap(from, to), '--same-program');
    assert.equal(status, 1, stdout);
    assert.match(stdout, says);
    assert.match(stdout, /^NOT SHOWN to be the same program/m);
  });
}

test('a call moved ahead of a constant it reaches is refused, though the calls keep their order', () => {
  const made = 'const n=1,r=()=>n;globalThis.go(r);export{r};';
  const early = 'const r=()=>n;globalThis.go(r);const n=1;export{r};';
  const { status, stdout } = read(made, early, '--same-program');
  assert.equal(status, 1, stdout);
  assert.match(stdout, /REFUSED, a unit that runs before something it can reach: globalThis\.go\(r\)/);
});

for (const [what, one, two] of [
  ['imports', 'import"x";import"y";globalThis.go();', 'import"y";import"x";globalThis.go();'],
  ['named imports', 'import{a}from"x";import{b}from"y";globalThis.go(a,b);', 'import{b}from"y";import{a}from"x";globalThis.go(a,b);'],
  ['re-exports', 'export{a}from"x";export{b}from"y";globalThis.go();', 'export{b}from"y";export{a}from"x";globalThis.go();'],
])
  test(`planted: two ${what} in the other order are not the same program, since the modules run in that order`, () => {
    assert.equal(read(one, one, '--same-program').status, 0, 'CONTROL');
    const { status, stdout } = read(one, two, '--same-program');
    assert.equal(status, 1, stdout);
    assert.match(stdout, /the modules it loads stand in another order: x, y → y, x/);
  });

test('two units nothing tells apart are refused, never paired by where they stand', () => {
  const twins = 'const a=()=>1,b=()=>1;globalThis.go();';
  const { status, stdout } = read(twins, twins, '--same-program');
  assert.equal(status, 1, stdout);
  assert.match(stdout, /REFUSED, 2 units nothing tells apart/);
});

test('without the flag a property renamed everywhere is still order and names only: the build mangles properties', () => {
  const { status, stdout } = read(BASE, swap('globalThis.go(', 'globalThis.no('));
  assert.equal(status, 0, stdout);
  assert.match(stdout, /^ORDER AND NAMES ONLY$/m);
});
