/**
 * **What `data-vd-untrusted` covers in markup, against a parser**: `coveredIn` (`packages/ssr/src/vera/cover.ts`) reads
 * tags and builds no tree, so over seeded markup each component jsdom's parser (parse5) puts on or under the marker must
 * be one it covers. The other way round is allowed, since it answers "covered" where it can't tell, but it is counted:
 * a reading that covers everything would pass the first line. Two kinds of markup, each with its own ceiling:
 *
 * - **tidy**: tags nest as written, and an end tag HTML lets an author leave out is sometimes left out;
 * - **rough**: end tags also left out where they may not be, doubled and crossed.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

const { coveredIn } = await import('../packages/ssr/dist/vera/cover.js');
const { freshScan, scanTag } = await import('../packages/ssr/dist/vera/tokenizer.js');
/** The component the markup belongs to, when nothing covers it. */
const HOST = { _attributes: new Map() };

/** One parser for every page: a window each filled the heap with thousands of them, and a run with rotated seeds never ended. */
const parser = new (new JSDOM().window.DOMParser)();
const SEEDS = extendSeeds([11, 29, 47, 83, 131, 197, 263, 331]);
const PAGES = 400;
/** What may stand inside what, for the tidy kind: only pairs every parser keeps as written. */
const FLOW = ['div', 'section', 'ul', 'dl', 'p', 'span', 'small', 'b', 'a', 'x-box', 'h2', 'button', 'table', 'svg', 'select', 'ruby', 'form'];
const PHRASE = ['span', 'small', 'b', 'i', 'x-box'];
const INSIDE = { ul: ['li'], dl: ['dt', 'dd'], table: ['tbody'], tbody: ['tr'], tr: ['td', 'th'], svg: ['g', 'path'], g: ['g', 'path'], path: [], select: ['option'], option: [], ruby: ['rt'], rt: PHRASE, p: PHRASE, h2: PHRASE, span: PHRASE, small: PHRASE, b: PHRASE, i: PHRASE, a: PHRASE, button: PHRASE, dt: PHRASE };
/** Where a component may stand, for the tidy kind: not directly in a table, a list's select or SVG. */
const HOLDS = new Set(['div', 'section', 'p', 'span', 'small', 'b', 'i', 'a', 'x-box', 'h2', 'button', 'li', 'dt', 'dd', 'td', 'th', 'rt', 'form']);
/** End tags an author may leave out when the parent's follows. */
const OPTIONAL = new Set(['li', 'dt', 'dd', 'p', 'option', 'rt']);
/** The end tags that then end them: `</span>` or `</x-box>` over an open `<p>` is not tidy. */
const ENDS = new Set(['div', 'section', 'ul', 'dl', 'button', 'form', 'li', 'dd', 'td', 'th']);
const ANY = [...new Set([...FLOW, ...Object.values(INSIDE).flat()])];

const random = (seed) => {
  let s = seed;
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x80000000;
};

/** The ways the marker is written in a start tag, as a parser reads every one: the marker, whatever its case or what stands beside it. */
const SPELLINGS = [
  ' data-vd-untrusted',
  ' DATA-VD-Untrusted',
  ' title="a"data-vd-untrusted',
  ' data-vd-untrusted/',
  ' data-vd-untrusted data-vd-untrusted=""',
  ' a<b data-vd-untrusted',
];
/** On an end tag a parser drops it, and it covers nothing. */
const ON_END = ' data-vd-untrusted';

/**
 * One markup and where each of its components starts. How the marker is spelled, and which end tags carry one, comes from
 * `spell`, a stream of its own, so the pages stand as `next` draws them. `written` counts each spelling.
 */
const page = (next, rough, spell, written) => {
  const count = (what) => written.set(what, (written.get(what) ?? 0) + 1);
  const mark = () => {
    const spelling = SPELLINGS[Math.floor(spell() * SPELLINGS.length)];
    count(spelling);
    return spelling;
  };
  const end = (name) => {
    if (spell() >= 0.03) return `</${name}>`;
    count('end tag');
    return `</${name}${ON_END}>`;
  };
  const pick = (list) => list[Math.floor(next() * list.length)];
  const at = [];
  let out = '';
  const component = () => {
    at.push(out.length);
    out += `<x-c id="c${at.length - 1}"${next() < 0.05 ? mark() : ''}></x-c>`;
  };
  const element = (name, depth) => {
    out += `<${name}${next() < 0.12 ? mark() : ''}>`;
    let last = '';
    for (let n = Math.floor(next() * 4); n > 0; n--) {
      /** Only the LAST child's end tag is left out: one with a sibling after it is written. */
      if (last !== '') out += end(last);
      last = '';
      if (next() < 0.4 && (rough || HOLDS.has(name))) component();
      else if (depth < 5) {
        const inside = rough && next() < 0.3 ? ANY : (INSIDE[name] ?? FLOW);
        if (inside.length > 0) last = element(pick(inside), depth + 1);
      }
      if (rough && next() < 0.12) out += end(pick(ANY));
    }
    /** The last child's end tag was left out, and this one's ends it. */
    if (last !== '' && !(OPTIONAL.has(last) && (ENDS.has(name) || rough))) out += end(last);
    if (rough && next() < 0.15) return '';
    if (next() < 0.5 && OPTIONAL.has(name)) return name;
    out += end(name);
    return '';
  };
  /** Now and then a `<body>` or `<html>` tag before the second of the three, half of them marked, and its end tag after it. */
  const shell = next() < 0.04 ? pick(['body', 'html']) : '';
  for (let n = 3; n > 0; n--) {
    if (shell !== '' && n === 2) out += `<${shell}${next() < 0.5 ? mark() : ''}>`;
    if (shell !== '' && n === 1) out += end(shell);
    const left = element(pick(rough ? ANY : FLOW), 0);
    if (left !== '') out += end(left);
    component();
  }
  return { markup: out, at };
};

/** [kind, the largest share of the components a parser leaves free that may be covered all the same]: a fifth over what the
 *  standing seeds read (3.5% and 28.0%, 2026-12-24). Rough markup is covered so often because nearly every page of it breaks
 *  its nesting inside a region, and from there the reading covers all that follows. */
for (const [kind, ceiling] of [['tidy', 0.042], ['rough', 0.336]]) {
  test(`${kind} markup: every component a parser puts under the marker is covered`, () => {
    let under = 0;
    let free = 0;
    let needless = 0;
    let marked = 0;
    const written = new Map();
    for (const seed of SEEDS) {
      const next = random(seed);
      const spell = random(seed + 1);
      for (let k = 0; k < PAGES; k++) {
        const { markup, at } = page(next, kind === 'rough', spell, written);
        const covered = coveredIn(markup, HOST);
        /** What the render asks with: the scan's own word on whether any tag is marked. */
        const tags = [];
        scanTag(markup, freshScan(0), undefined, tags);
        if (tags.marked) marked++;
        assert.deepEqual(coveredIn(markup, HOST, tags.marked === true) ?? new Set(), covered ?? new Set(), `seed ${seed}, page ${k}: the scan saw no marker in\n${markup}`);
        const document = parser.parseFromString(`<!doctype html><body>${markup}`, 'text/html');
        for (const element of document.querySelectorAll('x-c')) {
          const mine = covered !== null && covered.has(at[Number(element.id.slice(1))]);
          if (element.closest('[data-vd-untrusted]')) {
            under++;
            assert.ok(mine, `seed ${seed}, page ${k}: #${element.id} is under the marker and was not covered in\n${markup}`);
          } else {
            free++;
            if (mine) needless++;
          }
        }
      }
    }
    console.log(`${kind}: ${under} under the marker, ${free} free, ${needless} of them covered without need (${((needless / free) * 100).toFixed(1)}%)`);
    assert.ok(under > 500 && free > 500, 'CONTROL: both answers were asked for');
    assert.ok(marked > 500 && marked < SEEDS.length * PAGES, `CONTROL: the scan saw a marker in ${marked} of ${SEEDS.length * PAGES} pages, some and not all`);
    for (const what of [...SPELLINGS, 'end tag']) assert.ok((written.get(what) ?? 0) > 100, `CONTROL: written ${written.get(what)} times: ${what}`);
    assert.ok(needless / free <= ceiling, `${needless} of ${free} free components were covered`);
  });
}
