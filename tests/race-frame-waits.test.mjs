/**
 * **Every frame wait in the component race fails by name, none hangs.**
 *
 * A page that draws no frame (the display off, the session locked, the window hidden) stalls any wait that needs one,
 * and a stalled race prints nothing: two overnight Firefox runs hung that way with no message. So the race bounds
 * each kind of frame wait it holds and says VOID with the arm:
 *
 * 1. **Ready waits.** Playwright polls `waitForFunction` on frames. There is one, in `readyWithin`, and every ready
 *    wait goes through it (the sample loop's and the LOOK pages', through `lookPage`).
 * 2. **The LOOK capture's reads.** Each waits two frames inside a node-side `page.evaluate`, so each is wrapped in
 *    `lookWithin`.
 * 3. **The sample's first frame.** It races its own timer, `frameLimit`, and returns `{ noFrame: true }`.
 * 4. **Page-side waits** (served code): the settle before `window.ready` is set (bounded by the ready wait, or, inside a
 *    mount, by the sample's own bound), and `until`'s poll, which gives up by itself after 5 s.
 *
 * The corpus is every `requestAnimationFrame(` call in the file; each must have one of these four shapes, so a new
 * frame wait of any other shape fails here until it is placed. The counts are exact.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RACE = fileURLToPath(new URL('../bench/components/race.mjs', import.meta.url));
const source = readFileSync(RACE, 'utf8');
const count = (re) => (source.match(re) ?? []).length;

/** The four shapes, each a pair of calls but the poll. */
const SHAPES = {
  poll: /requestAnimationFrame\(frame\)/g,
  settle: /requestAnimationFrame\(\(\) => requestAnimationFrame\(framed\)\)/g,
  look: /requestAnimationFrame\(\(\) => requestAnimationFrame\(done\)\)/g,
  sample: /requestAnimationFrame\(\(\) => requestAnimationFrame\(\(\) => \{/g,
};
const CALLS = { poll: 1, settle: 2, look: 2, sample: 2 };
const EXPECTED = { poll: 28, settle: 3, look: 2, sample: 1 };

test('every requestAnimationFrame call in the race has one of the four bounded shapes, by exact count', () => {
  const all = count(/requestAnimationFrame\(/g);
  assert.ok(all >= 30, `the corpus is the race's frame waits: ${all} calls read, fewer than its floor of 30`);
  const found = Object.fromEntries(Object.entries(SHAPES).map(([kind, re]) => [kind, count(re)]));
  const placed = Object.entries(found).reduce((sum, [kind, n]) => sum + n * CALLS[kind], 0);
  assert.equal(placed, all, `${all - placed} requestAnimationFrame call(s) of a new shape: bound it by name and add its shape here`);
  assert.deepEqual(found, EXPECTED, 'the count of each shape moved: place the new or removed frame wait');
});

test('waitForFunction is called once, in readyWithin, and every ready wait goes through readyWithin', () => {
  assert.equal(count(/waitForFunction\(/g), 1, 'a ready wait outside readyWithin can stall on a page that draws no frame');
  const helper = source.slice(source.indexOf('const readyWithin = '), source.indexOf('const lookWithin = '));
  assert.ok(helper.includes('waitForFunction('), 'readyWithin holds the one waitForFunction');
  assert.ok(helper.includes("error?.name !== 'TimeoutError'") && helper.includes('VOID: '), 'readyWithin names a timeout as VOID');
  assert.equal(count(/await readyWithin\(page, arm, said/g), 2, 'the sample loop and lookPage each wait through readyWithin');
});

test('each LOOK read that waits on frames is bounded by lookWithin', () => {
  const look = [...source.matchAll(SHAPES.look)].map((m) => m.index);
  assert.equal(look.length, EXPECTED.look);
  for (const at of look) {
    const opened = source.lastIndexOf('page.evaluate(', at);
    assert.ok(opened > 0, 'a LOOK frame wait sits in a page.evaluate');
    assert.equal(source.slice(opened - 'lookWithin('.length, opened), 'lookWithin(', `the evaluate at offset ${opened} waits on frames unbounded`);
  }
});

test("the sample's first frame races its own limit and says so", () => {
  const at = source.search(SHAPES.sample);
  const opened = source.lastIndexOf('page.evaluate(', at);
  const body = source.slice(opened, at);
  assert.ok(body.includes('setTimeout(() => settled(false), frameLimit)'), "the sample's first frame is not raced by its limit");
  assert.ok(source.includes('if (noFrame) throw new Error(`VOID: ${arm}: the page drew no frame'), 'noFrame stops the run VOID by name');
});
