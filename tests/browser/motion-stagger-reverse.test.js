/**
 * **A played stagger is a time offset, mirrored on the way out**, painted, on the lean host's scroll driver: the shared
 * fixture's rows (`docs/motion-spec/fixtures/stagger-reverse.json`), read from what each engine paints. Three staggered
 * siblings start one step apart going in, the last in starts back first, and every one ends painting its start value.
 * Before, the group left first-in-first-out (Chromium, 2026-12-17: out at ~29/79/146 ms), and a ramped play rested at
 * its stagger offset instead of 0. Two frames run in transition mode, a lone frame on the ramp: both are read.
 *
 * The order is the order of the frames in which each child's painted opacity first leaves its value at the scroll,
 * sampled every frame. The step is 60 ms (20% of 0.3 s), several frames when frames are short, but one frame on a
 * loaded runner can last longer than a step: two children first seen in the same frame TIE, and a tie orders nothing.
 * The reader before named them in index order, so CI's Firefox read the way back as [2, 0, 1] (2026-12-19); one 110 ms
 * main-thread block after the scroll gives that reading on demand, and the long-frame row below keeps it red. A read
 * with a tie is read again, the case built afresh, up to three times; a wrong order is never read again, it fails at
 * once (the planted row shows it). The ramp's way back is a there-and-back (opacity 1 to 0 to 1): a frame as long as a
 * child's whole ramp paints the same value on both sides of it, and the child reads as never moving (CI's Firefox read
 * [2, 0], 2026-12-19). Such a read is BLIND and is read again like a tie; a child never seen while every frame was
 * shorter than its ramp is a real failure, and fails at once (the planted skip shows it). A frame shorter than the ramp
 * can still hide WHEN a child started: on the there-and-back a child late in its ramp paints within a hair of its start,
 * so a frame of most of a ramp shows a later child mid-ramp and the earlier one as not yet moving (CI's Firefox read the
 * way in as [1, 0, 2], 2026-12-19). A child first seen within a frame of a frame of at least one step is seen LATE (a
 * paint can be read a frame after it is written): where in those frames it started is unknown, so the read is read
 * again like a tie, and every read late fails as unreadable; a wrong order read in frames each shorter than a step
 * fails at once. In transition mode the offsets are also read without frames: the delay each child's transitions run with on the way back is its `delayOut` share of `play` (the ramp keeps its clock in script,
 * so it has no animation to read).
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { kinetics } from '../../packages/motion/dist/development/vera-motion-kinetics.js';
import { until } from './until.js';
import { ON } from './engine.js';
/** Every scrub to kinetics: these rows read its runtime, which a page reaches through a key its CSS driver cannot play. */
import { toKinetics } from '../motion-kinetics-route.mjs';

wireDirectives([motionHost, kinetics, toKinetics]);

/** Fetched, not imported: a JSON module import is not in every engine the runner drives. */
const fixture = await (await fetch(new URL('../../docs/motion-spec/fixtures/stagger-reverse.json', import.meta.url))).json();

/** How many reads a case gets when each one ties, and so how many tied reads in a row fail it. */
const READS = 3;
/** A read is two 1.5 s samples and a build: a row that may read READS times gets the time for all of them, not mocha's 5 s. */
const READ_ROW_MS = READS * 4000;
/**
 * The late row's block, in the frame the first child (2) is seen leaving on the way back: longer than a step (60 ms), so
 * the next child (1, a step later) is first seen after it. A loaded runner stretches the frame further (CI's Firefox
 * measured 213 ms for it, 2026-12-20) and 0 is then late too: the row asserts that 1 is late, not that it is alone.
 */
const LATE_FRAME_MS = 90;
/**
 * The long-frame rows' block, in the frame the first child (2) is seen leaving: the next two start a step (60 ms) and two
 * steps after it, so the block must outlast two steps plus however late that first sighting came. 200 ms leaves 80 ms.
 */
const LONG_FRAME_MS = 200;

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
/** The painted opacity: transition mode paints through `filter: opacity(x)`, so the product of both is read. */
const opacityOf = (el) => {
  const style = getComputedStyle(el);
  const filtered = /opacity\(([\d.]+)\)/.exec(style.filter)?.[1];
  return Number(style.opacity) * (filtered === undefined ? 1 : Number(filtered));
};
document.body.style.margin = '0';
const pad = document.createElement('div');
pad.style.cssText = 'position:relative;height:400vh';
document.body.appendChild(pad);

const reset = async () => {
  pad.replaceChildren();
  window.scrollTo(0, 0);
  await frame();
};

/** One case's group, built and started: a staggered parent with three motion children, half a window below the fold. */
const build = async (c) => {
  const parent = document.createElement('div');
  parent.setAttribute('data-vd-motion', `{ stagger: '${c.stagger}' }`);
  parent.style.cssText = 'position:absolute;top:150vh;left:0;';
  for (let i = 0; i < 3; i++) {
    const child = document.createElement('div');
    child.setAttribute('data-vd-motion', `{ play: ${c.play}, anchor: 'self', keyframes: { opacity: '${c.keyframes.opacity}' } }`);
    child.style.cssText = 'height:40px;width:40px;';
    parent.appendChild(child);
  }
  pad.appendChild(parent);
  const children = [...parent.children];
  await until(() => children.every((el) => /^[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? '')), `${ON}: the children started`, 3000);
  await frame();
  await frame();
  return { children, top: parent.getBoundingClientRect().top + window.scrollY };
};

/** The frame `block` falls in (`sample`), from how many children were seen before it and with it: the first with any. */
const FIRST_SEEN = (before, now) => before === 0 && now > 0;
/** The rule before: only a child seen alone. With two first seen in one slow frame it never blocked (CI's Firefox,
 *  2026-12-23: frames [9,1,1], so 0 was seen 8 frames later, hidden by nothing). Kept to show it red. */
const SEEN_ALONE = (before, now) => now > before && now === 1;

/**
 * The frames after `trigger`: `seen[i]` is the index of the frame in which child i's paint first left its value (-1:
 * never), `at[f]` when it was read, `shown[f]` the frame's own time, the one its ramps are painted at, `blocked` the frame
 * the block ran in (-1: it never did), `delays[i]` the delays (ms) of the first animations child i was seen running, and
 * `paints` what each paints once all have settled. `block` (the long-frame rows') is ms of main-thread work run once, in the
 * first frame any child is seen moving, however many are seen in it, so the frame after it holds the starts that fall
 * inside it. `rule` is `FIRST_SEEN` but in the row that shows the one before it red. `gather` takes no
 * frame in which exactly one child has moved and none was seen yet, as if the thread had been busy through it: the first
 * two starts then fall in one frame, on every engine.
 */
const sample = (children, trigger, block = 0, { rule = FIRST_SEEN, gather = false } = {}) => new Promise((done) => {
  const from = children.map(opacityOf);
  const seen = children.map(() => -1);
  const delays = children.map(() => null);
  const at = [];
  const shown = [];
  let blocked = -1;
  trigger();
  const t0 = performance.now();
  const count = () => seen.filter((f) => f >= 0).length;
  const tick = (time) => {
    const before = count();
    if (gather && before === 0 && children.filter((child, i) => Math.abs(opacityOf(child) - from[i]) > 0.02).length === 1) {
      requestAnimationFrame(tick);
      return;
    }
    at.push(performance.now());
    shown.push(time);
    children.forEach((child, i) => {
      if (seen[i] < 0 && Math.abs(opacityOf(child) - from[i]) > 0.02) seen[i] = at.length - 1;
      if (delays[i] === null) {
        const running = child.getAnimations();
        if (running.length > 0) delays[i] = running.map((a) => a.effect.getTiming().delay);
      }
    });
    if (block > 0 && rule(before, count())) {
      blocked = at.length - 1;
      const t = performance.now();
      while (performance.now() - t < block);
    }
    if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
    else done({ seen, at, shown, blocked, t0, delays, paints: children.map((child) => Math.round(opacityOf(child) * 100) / 100) });
  };
  requestAnimationFrame(tick);
});

/** The children in the order of the frames they were first seen moving, and each pair first seen in one frame (a tie,
 *  with that frame's length in ms). A child never seen moving is left out, so the order is short and fails. */
const orderOf = ({ seen, at }) => {
  const order = seen.map((f, i) => [f, i]).filter(([f]) => f >= 0).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const ties = [];
  for (let k = 1; k < order.length; k++) {
    const f = seen[order[k]];
    if (f === seen[order[k - 1]]) ties.push({ children: [order[k - 1], order[k]], frameMs: Math.round(at[f] - at[Math.max(0, f - 1)]) });
  }
  return { order, ties };
};

/**
 * Whether a read could not see every child: `missing` are the children never seen moving, `longestMs` the longest frame
 * (from the trigger), and `blind` whether that frame was at least `rampMs`, a child's whole ramp, long enough to hide it.
 */
const blindOf = ({ seen, at, t0 }, rampMs) => {
  const missing = seen.map((f, i) => [f, i]).filter(([f]) => f < 0).map(([, i]) => i);
  let longestMs = at.length > 0 ? at[0] - t0 : 0;
  for (let f = 1; f < at.length; f++) longestMs = Math.max(longestMs, at[f] - at[f - 1]);
  return { missing, longestMs: Math.round(longestMs), blind: missing.length > 0 && longestMs >= rampMs };
};

/**
 * The children first seen within a frame of a frame of at least `stepMs`: `late` holds each one with the longer of the two
 * frames before its sighting (from the trigger for the first). A paint can be read a frame after it is written (one 90 ms
 * frame on the way back left 1's first sighting a short frame after it, on all three engines), so a sighting places the
 * child's start nowhere better than inside those two frames, and a step is the gap the order must resolve: a read with
 * a late child does not decide the order.
 */
const lateOf = ({ seen, at, t0 }, stepMs) => {
  const start = (f) => (f === 0 ? t0 : at[f - 1]);
  const late = [];
  seen.forEach((f, i) => {
    if (f < 0) return;
    const frameMs = Math.max(at[f] - start(f), f > 0 ? at[f - 1] - start(f - 1) : 0);
    if (frameMs >= stepMs) late.push({ child: i, frameMs: Math.round(frameMs) });
  });
  return late;
};

/** The reader before 2026-12-19, kept to show it red on a long frame: children first seen in one frame come out in
 *  index order, as its index-order scan pushed them. */
const pushOrderOf = ({ seen }) => seen.map((f, i) => [f, i]).filter(([f]) => f >= 0).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, i]) => i);

/**
 * Whether a way already fails, whatever else the read holds: a child was never seen moving while no frame was long enough
 * to hide its ramp and no sighting came late. A tie between two OTHER children cannot excuse it (CI's Firefox, 2026-12-22:
 * a planted still child, every frame under its ramp, and 0 and 1 first seen in one 18 ms frame read as a tie, so the read
 * was taken again instead of failing).
 */
const skipped = (blind, late) => blind.missing.length > 0 && !blind.blind && late.length === 0;

/**
 * One read's decision from its two samples: the orders, each way's blind and late readings, and `undecided`, whether a
 * tie, a blind way or a late sighting keeps the read from deciding the order (then the case reads again). A way that
 * `skipped` a child decides the read at once: it fails.
 */
const readOf = (inRead, backRead, rampMs, stepMs) => {
  const r = { way: orderOf(inRead), back: orderOf(backRead), wayBlind: blindOf(inRead, rampMs), backBlind: blindOf(backRead, rampMs), wayLate: lateOf(inRead, stepMs), backLate: lateOf(backRead, stepMs) };
  if (skipped(r.wayBlind, r.wayLate) || skipped(r.backBlind, r.backLate)) return { ...r, undecided: false };
  return { ...r, undecided: r.way.ties.length > 0 || r.back.ties.length > 0 || r.wayBlind.blind || r.backBlind.blind || r.wayLate.length > 0 || r.backLate.length > 0 };
};

/**
 * Whether a read's way back held child 1 (the one a step after the blocked frame) out of the decision: it was seen late,
 * or the frame was long enough to hide its whole ramp, so it was never seen and the way back is blind. Which of the two
 * depends on how far the runner stretched the frame (CI's Firefox drew 398 ms, past the 300 ms ramp, 2026-12-21).
 */
const heldBack = (b, child = 1) => b.late.back.some((l) => l.child === child) || (b.back.blind && b.back.missing.includes(child));

/** Whether 2 and 1 were first seen in one frame, the first: the block then falls after both, and 0 is the one it holds back. */
const startedTogether = ({ seen }) => seen[2] >= 0 && seen[1] === seen[2];

/**
 * Whether the frame after the block is painted at a time past the whole ramp of every child. A ramp starts at
 * `performance.now()` and is painted at the frame's own time (`packages/motion/src/drive.ts`), so if an engine gave the
 * frame after a long one a time from inside it, a ramp the block outlasted would be painted midway, and its child seen.
 * That was one reading of Firefox 159's red of 2026-12-23 (frames [2,1,1] behind a 600 ms block), whose frame times were not
 * recorded; `beforeLast` below is the other. A read that comes to nothing three times prints them. A child was seen moving in the
 * blocked frame, so the first ramp had started by that frame's time, and the last, two steps later, ends within two steps
 * and a ramp of it. A read whose block never ran is not this function's to excuse: it answers yes, and the row judges it.
 */
const paintedPast = ({ shown, blocked }, c) => {
  const rampMs = c.play * 1000;
  return blocked < 0 || shown[blocked + 1] - shown[blocked] >= rampMs + 2 * (parseFloat(c.stagger) / 100) * rampMs;
};

/**
 * Whether the blocked frame's own time came before 0, the last child, could start. The block runs in the reader's callback
 * and the ramps' write after it, in the same frame and at that frame's time (every frame that held both, three engines,
 * 2026-12-24), so a frame drawn late writes 0 midway though the block follows its start, and 0 is seen in the next frame
 * however long the block (Firefox 159, 2026-12-24: frames [2,1,1], block in 1). 0 starts two steps after the scroll's
 * callback, so never before two steps from `t0`. A read this passes is never such a one: the ramp compares the same two
 * clocks, this frame's time and a `performance.now()` read after `t0`, and holds its value until its start. It may turn
 * down a good read, by the time the scroll took to reach its callback.
 */
const beforeLast = ({ shown, blocked, t0 }, c) => blocked < 0 || shown[blocked] - t0 < 2 * (parseFloat(c.stagger) / 100) * c.play * 1000;

/** Whether a read's block could hide 0's whole ramp. One whose block never ran is the row's to judge: it answers yes. */
const couldHide = (read, c) => beforeLast(read, c) && paintedPast(read, c);

/**
 * A way back read with `block`, taken again, up to READS times, while the blocked frame came late enough to have spent
 * what the row needs it to hide, or the engine paints the frame after it at a time inside it (`usable` answers no): the
 * frame, not the reader. Any other read is the row's to judge, and READS such frames in a row fail it by name.
 */
const blockedBack = async (c, block, usable, how = {}) => {
  const spent = [];
  for (let attempt = 1; attempt <= READS; attempt++) {
    const group = await build(c);
    await sample(group.children, () => window.scrollTo(0, group.top - window.innerHeight / 2));
    const backRead = await sample(group.children, () => window.scrollTo(0, 0), block, how);
    if (usable(backRead)) return backRead;
    const { seen, shown, blocked, t0 } = backRead;
    spent.push(`${JSON.stringify(seen)}, ${blocked < 0 ? 'no block' : `block in ${blocked}, ${Math.round(shown[blocked] - t0)} ms after the trigger, the frame after the block painted ${Math.round(shown[blocked + 1] - shown[blocked])} ms after its own`}`);
    await reset();
  }
  throw new Error(`${ON}: unreadable: ${READS} reads in a row the block hid nothing by the frames' own doing: its frame came late enough for every start, or the frame after it was painted at a time inside it (frames ${spent.join('; ')})`);
};

/**
 * The frames around each tie that fell in a frame shorter than a step (ms, the three before it and its own): two children
 * whose starts are a step apart cannot both start inside such a frame, so a note shows what the engine's frames were.
 */
const shortTies = ({ at, t0 }, ties, stepMs) => ties.filter((t) => t.frameMs < stepMs).map((t) => {
  const f = at.findIndex((x, k) => Math.round(x - (k === 0 ? t0 : at[k - 1])) === t.frameMs && k > 0);
  const lengths = [];
  for (let k = Math.max(0, f - 3); k <= f && k >= 0; k++) lengths.push(Math.round(at[k] - (k === 0 ? t0 : at[k - 1])));
  return { children: t.children, frames: lengths };
});

/** The error a case row throws when no read decided the order: it fails, naming every read's tie, blind or late frame. */
const unreadable = (r) => new Error(`${ON}: unreadable: ${READS} reads in a row tied, blind or late, so the order was never read: ${r.tiedReads.join('; ')}`);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Reads a case both ways, up to READS times while a read ties or is blind, and stops at the first read that is neither:
 * `verdict` is `pass` when both orders are the fixture's and every child was seen, `fail` otherwise (never read again),
 * `tied` when every read tied or was blind; `blinds` holds each read again's `blindOf`, both ways. The planted rows' options: `swap` hands the reader children 0 and 1 in each
 * other's place, so a correct group reads wrong; `skip` hands it a fourth element that never animates, a child the
 * group skipped; `block` is `sample`'s, on every way back.
 */
const readCase = async (c, { swap = false, skip = false, block = 0 } = {}) => {
  const tiedReads = [];
  const blinds = [];
  const rampMs = c.play * 1000;
  const stepMs = (parseFloat(c.stagger) / 100) * rampMs;
  for (let attempt = 1; attempt <= READS; attempt++) {
    const group = await build(c);
    const [first, second, third] = group.children;
    const read = swap ? [second, first, third] : [...group.children];
    if (skip) {
      const still = document.createElement('div');
      still.style.cssText = 'height:40px;width:40px;';
      group.children[0].parentElement.appendChild(still);
      read.push(still);
    }
    const inRead = await sample(read, () => window.scrollTo(0, group.top - window.innerHeight / 2));
    const backRead = await sample(read, () => window.scrollTo(0, 0), block);
    const { way, back, wayBlind, backBlind, wayLate, backLate, undecided } = readOf(inRead, backRead, rampMs, stepMs);
    if (undecided) {
      tiedReads.push(`read ${attempt}: in ${JSON.stringify(way.ties)}, back ${JSON.stringify(back.ties)}` +
        `; blind in ${wayBlind.blind ? JSON.stringify(wayBlind) : 'no'}, back ${backBlind.blind ? JSON.stringify(backBlind) : 'no'}` +
        `; late in ${JSON.stringify(wayLate)}, back ${JSON.stringify(backLate)}` +
        `; short ties in ${JSON.stringify(shortTies(inRead, way.ties, stepMs))}, back ${JSON.stringify(shortTies(backRead, back.ties, stepMs))}`);
      blinds.push({ in: wayBlind, back: backBlind, late: { in: wayLate, back: backLate }, together: startedTogether(backRead) });
      await reset();
      continue;
    }
    const verdict = same(way.order, c.orderIn) && same(back.order, c.orderOut) && wayBlind.missing.length === 0 && backBlind.missing.length === 0 ? 'pass' : 'fail';
    /** The longer of the two frames before each child's first sighting (ms), both ways: printed with the orders, so a red
     *  names its frames. */
    const frames = { in: lateOf(inRead, 0), back: lateOf(backRead, 0) };
    return { verdict, reads: attempt, tiedReads, blinds, way, back, backRead, frames, missing: { in: wayBlind.missing, back: backBlind.missing } };
  }
  return { verdict: 'tied', reads: READS, tiedReads, blinds };
};

afterEach(reset);

it('the fixture holds its cases (exact count)', () => {
  expect(fixture.cases.length).to.equal(2);
});

for (const c of fixture.cases) {
  /** Two keyframes run in transition mode (CSS transitions, with delays to read); a lone frame runs on the ramp. */
  const transitionMode = c.keyframes.opacity.includes(',');
  it(c.name, async function () {
    this.timeout(READ_ROW_MS);
    const r = await readCase(c);
    if (r.verdict === 'tied') throw unreadable(r);
    const said = `tied reads before: ${r.tiedReads.length}; frames before each sighting ${JSON.stringify(r.frames)}`;
    expect(r.way.order, `${ON}: the way in, first in first moving (${said})`).to.deep.equal(c.orderIn);
    expect(r.back.order, `${ON}: the way back, last in first out (${said})`).to.deep.equal(c.orderOut);
    expect(r.backRead.paints, `${ON}: every child ends painting its start`).to.deep.equal(c.paints.opacity);
    /** Without frames, in transition mode: the delay each child's transitions ran with on the way back. */
    if (transitionMode) {
      r.backRead.delays.forEach((delays, i) => {
        expect(delays, `${ON}: child ${i} ran transitions on the way back`).to.be.an('array').that.is.not.empty;
        for (const delay of delays) expect(delay, `${ON}: child ${i}'s transition delay (ms)`).to.be.closeTo(c.delayOut[i] * c.play * 1000, 1);
      });
    }
  });
}

it('a planted wrong order fails at once: the reader is handed children 0 and 1 swapped, and its first read without a tie fails', async function () {
  this.timeout(READ_ROW_MS);
  const c = fixture.cases[0];
  /** The group leaves 2, 1, 0; read with 0 and 1 in each other's place, that is 2, 0, 1, a step apart: a wrong order. */
  const r = await readCase(c, { swap: true });
  expect(r.verdict, `${ON}: the planted order reads as a failure (${r.tiedReads.join('; ')})`).to.equal('fail');
  expect(r.reads, `${ON}: the wrong order is not read again: only tied reads came before it`).to.equal(r.tiedReads.length + 1);
  expect(r.back.order, `${ON}: the planted way back`).to.deep.equal([2, 0, 1]);
  /** The frame-free read sees the plant too: the swapped children's delays come back in each other's place. */
  const planted = [c.delayOut[1], c.delayOut[0], c.delayOut[2]];
  r.backRead.delays.forEach((delays, i) => {
    expect(delays, `${ON}: planted child ${i} ran transitions`).to.be.an('array').that.is.not.empty;
    for (const delay of delays) expect(delay, `${ON}: planted child ${i}'s delay (ms)`).to.be.closeTo(planted[i] * c.play * 1000, 1);
  });
});

it('a long frame ties two starts: the old index-order reader reads a wrong order, this one reads a tie', async function () {
  this.timeout(READ_ROW_MS);
  const c = fixture.cases[0];
  /** 1 already seen with 2 leaves the block one start, which ties nothing: read again. */
  const backRead = await blockedBack(c, LONG_FRAME_MS, (read) => !startedTogether(read));
  /** The precondition, so the row is red only for the reader: 2 was seen first, then 0 and 1 in one later frame. */
  const [f0, f1, f2] = backRead.seen;
  expect(f2 >= 0 && f0 === f1 && f0 > f2, `${ON}: the long frame held 0's and 1's starts (frames ${JSON.stringify(backRead.seen)})`).to.equal(true);
  expect(pushOrderOf(backRead), `${ON}: the old reader reads CI's array (frames ${JSON.stringify(backRead.seen)})`).to.deep.equal([2, 0, 1]);
  expect(pushOrderOf(backRead), `${ON}: the old reader names a tie in index order, so it reads a wrong order`).to.not.deep.equal(c.orderOut);
  expect(orderOf(backRead).ties, `${ON}: the reader sees the tie (frames ${JSON.stringify(backRead.seen)})`).to.not.be.empty;
});

it('three tied reads in a row fail the case, each with the length of the frame that tied it', async function () {
  this.timeout(READ_ROW_MS);
  const c = fixture.cases[0];
  /** The long frame on every way back: each read ties, so the case is read three times and its order never decided. */
  const r = await readCase(c, { block: LONG_FRAME_MS });
  expect(r.verdict, `${ON}: every read tied`).to.equal('tied');
  expect(r.tiedReads, `${ON}: one note per tied read`).to.have.lengthOf(READS);
  for (const note of r.tiedReads) expect(note, `${ON}: the note names the tie and its frame`).to.match(/back \[\{"children":\[\d,\d\],"frameMs":\d+\}/);
});

it('a long frame hides a whole ramp: the old reader reads a short order, this one reads the read as blind', async function () {
  this.timeout(READ_ROW_MS);
  const c = fixture.cases[1];
  /** 600 ms in the frame the first child (2) is seen leaving: longer than the 0.3 s ramps that start in it, 0's and 1's, or
   *  0's alone when 1 was seen with 2. A frame late enough for all three starts leaves it nothing to hide, and a frame
   *  after it painted at a time inside it shows what it hid: read again. */
  const backRead = await blockedBack(c, 600, (read) => couldHide(read, c));
  const blind = blindOf(backRead, c.play * 1000);
  expect(blind.missing.length > 0, `${ON}: the precondition, a child was hidden (frames ${JSON.stringify(backRead.seen)})`).to.equal(true);
  expect(pushOrderOf(backRead), `${ON}: the old reader reads a short order`).to.not.deep.equal(c.orderOut);
  expect(blind.blind, `${ON}: this reader names the read blind (${JSON.stringify(blind)})`).to.equal(true);
});

it('two children first seen in one frame: the block still runs, and hides 0; the rule before never ran it', async function () {
  /** Up to READS reads of the rule now, and of the one before. */
  this.timeout(2 * READ_ROW_MS);
  const c = fixture.cases[1];
  const said = (read) => `frames ${JSON.stringify(read.seen)}, block in ${read.blocked}`;
  const now = await blockedBack(c, 600, (read) => couldHide(read, c), { gather: true });
  await reset();
  expect(startedTogether(now), `${ON}: CONTROL: 2 and 1 first seen in one frame (${said(now)})`).to.equal(true);
  /** What the row is for, whatever time the engine paints a frame at: the block ran, in the frame that showed them both. */
  expect(now.blocked, `${ON}: the block ran in the frame 2 and 1 were seen in (${said(now)})`).to.equal(now.seen[2]);
  expect(blindOf(now, c.play * 1000).longestMs, `${ON}: and made a frame of its length (${said(now)})`).to.be.at.least(600);
  expect(blindOf(now, c.play * 1000).missing, `${ON}: 0 is hidden (${said(now)})`).to.deep.equal([0]);
  /** The plant's own frames must be too short to hide a child: read again while the runner draws one as long as the ramp. */
  const before = await blockedBack(c, 600, (read) => read.blocked >= 0 || blindOf(read, c.play * 1000).longestMs < c.play * 1000, { rule: SEEN_ALONE, gather: true });
  expect(startedTogether(before), `${ON}: CONTROL: and under the rule before (${said(before)})`).to.equal(true);
  /** The plant: CI's red, where the block never ran and the row's own precondition, a child was hidden, was false. */
  expect(before.blocked, `${ON}: the rule before never ran the block (${said(before)})`).to.equal(-1);
  expect(blindOf(before, c.play * 1000).missing, `${ON}: so it hid no child (${said(before)})`).to.deep.equal([]);
});

it('a frame after the block painted at a time inside it would be read again; one painted past every ramp is judged', () => {
  const c = fixture.cases[1];
  /** Firefox 159's own frames from a green read (2026-12-23): the frame after the block carries a time 584 ms after its own. */
  const good = { seen: [-1, 1, 1], blocked: 1, t0: 0, at: [17, 83, 683], shown: [15, 81, 665] };
  expect(blindOf(good, c.play * 1000), `${ON}: 0 is hidden behind the block`).to.deep.equal({ missing: [0], longestMs: 600, blind: true });
  expect(paintedPast(good, c), `${ON}: 584 ms after is past 0's ramp`).to.equal(true);
  /** Made up, no engine's: the same block, and the frame after it given a time from inside it, so 0 is painted midway. */
  const bad = { ...good, seen: [2, 1, 1], shown: [15, 81, 300] };
  expect(blindOf(bad, c.play * 1000), `${ON}: every child was seen, behind a frame of twice the ramp`).to.deep.equal({ missing: [], longestMs: 600, blind: false });
  expect(paintedPast(bad, c), `${ON}: 219 ms after is inside 0's ramp`).to.equal(false);
  /** The edge: 0's ramp ends at most two 60 ms steps and its 300 ms after the blocked frame's time. */
  expect(paintedPast({ ...bad, shown: [15, 81, 500] }, c), `${ON}: 419 ms after may still be inside it`).to.equal(false);
  expect(paintedPast({ ...bad, shown: [15, 81, 501] }, c), `${ON}: 420 ms after is past it`).to.equal(true);
  expect(paintedPast({ ...bad, blocked: -1 }, c), `${ON}: a block that never ran is the row's to judge`).to.equal(true);
});

it('a block in a frame late enough for 0 to have started is read again; one in a frame before that is judged', () => {
  const c = fixture.cases[1];
  const rampMs = c.play * 1000;
  const stepMs = (parseFloat(c.stagger) / 100) * rampMs;
  /** What `sample` reads on these frames (ms from the trigger) when the scroll's callback ran at `start`: 2 starts there, 1
   *  a step later, 0 two; each frame is read, then written at its own time. The lone frame's paint goes 1 to 0 to 1. */
  const readOn = (shown, start = 0) => {
    const movedBy = (time) => [0, 1, 2].filter((i) => {
      const along = Math.min(1, Math.max(0, (time - start - (2 - i) * stepMs) / rampMs));
      return 1 - Math.abs(1 - 2 * along) > 0.02;
    });
    return { seen: [0, 1, 2].map((i) => shown.findIndex((_, f) => f > 0 && movedBy(shown[f - 1]).includes(i))), shown, blocked: 1, t0: 0 };
  };
  const early = readOn([70, 2 * stepMs - 1, 720, 737]);
  expect(early.seen, `${ON}: just before 0's start, the block hides it`).to.deep.equal([-1, 1, 1]);
  expect(couldHide(early, c), `${ON}: so the read is judged`).to.equal(true);
  const late = readOn([70, 2 * stepMs + 5, 726, 743]);
  expect(late.seen, `${ON}: just after it, 0 is written midway and seen in the next frame: Firefox's frames`).to.deep.equal([2, 1, 1]);
  expect(paintedPast(late, c), `${ON}: the plant: the time after the block alone finds nothing wrong`).to.equal(true);
  expect(couldHide(late, c), `${ON}: the read is taken again`).to.equal(false);
  /** The rule's cost: the scroll's callback came 10 ms after the trigger, so this block did hide 0. */
  const spared = readOn([80, 2 * stepMs + 5, 726, 743], 10);
  expect({ seen: spared.seen, judged: couldHide(spared, c) }, `${ON}: a good read this close to 0's start is taken again too`).to.deep.equal({ seen: [-1, 1, 1], judged: false });
  /** What must still reach the row and fail it. */
  expect(couldHide({ ...early, seen: [3, 1, 1] }, c), `${ON}: 0 seen after a good block is the row's to judge`).to.equal(true);
  expect(couldHide({ ...late, blocked: -1 }, c), `${ON}: and so is a block that never ran`).to.equal(true);
});

it('a planted skip fails at once: a child that never moves while every frame is shorter than its ramp is not blind', async function () {
  this.timeout(READ_ROW_MS);
  const c = fixture.cases[1];
  const r = await readCase(c, { skip: true });
  /** A loaded runner may give every read a frame as long as the ramp, or a sighting after a frame of a step: then each is
   *  rightly blind or late and the case tied. That outcome is accepted only when every read had such a frame, so a skip
   *  still never passes. */
  if (r.verdict === 'tied') {
    const rampMs = c.play * 1000;
    const allBlind = r.blinds.length === READS && r.blinds.every((b) =>
      b.in.longestMs >= rampMs || b.back.longestMs >= rampMs || b.late.in.length > 0 || b.late.back.length > 0);
    expect(allBlind, `${ON}: tied only when every read had a frame of at least the ramp or a late sighting (${r.tiedReads.join('; ')})`).to.equal(true);
    return;
  }
  expect(r.verdict, `${ON}: the skipped child fails the read (${r.tiedReads.join('; ')})`).to.equal('fail');
  expect(r.reads, `${ON}: it is not read again: only tied or blind reads came before it`).to.equal(r.tiedReads.length + 1);
  expect(r.missing.back, `${ON}: the skipped child is the one never seen`).to.deep.equal([3]);
});

it('a sighting after a long frame is late: CI\'s way in reads as a decided wrong order without the rule, and as late with it', () => {
  const c = fixture.cases[1];
  const stepMs = (parseFloat(c.stagger) / 100) * c.play * 1000;
  /** CI's Firefox reading, rebuilt from its frames: a 280 ms frame (most of a 300 ms ramp, so not blind) after which 1 is
   *  mid-ramp and 0, near the end of its there-and-back, still reads as its start; 0 is seen a frame later. */
  const longFrame = { seen: [2, 1, 3], t0: 0, at: [16, 296, 312, 328] };
  expect(orderOf(longFrame), `${ON}: the reader alone reads a decided order, no tie`).to.deep.equal({ order: [1, 0, 2], ties: [] });
  expect(blindOf(longFrame, c.play * 1000).blind, `${ON}: every child was seen, so the blind rule cannot catch it`).to.equal(false);
  expect(lateOf(longFrame, stepMs), `${ON}: 1 and 0 are late, each seen within a frame of the 280 ms one`).to.deep.equal([{ child: 0, frameMs: 280 }, { child: 1, frameMs: 280 }]);
  /** The control: the same wrong order read in 16 ms frames is not late, so it fails at once as a real inversion. */
  const shortFrames = { seen: [6, 2, 10], t0: 0, at: Array.from({ length: 12 }, (_, f) => 16 * (f + 1)) };
  expect(orderOf(shortFrames).order, `${ON}: the control's wrong order`).to.deep.equal([1, 0, 2]);
  expect(lateOf(shortFrames, stepMs), `${ON}: frames shorter than a step make no sighting late`).to.deep.equal([]);
});

it('every read late fails the case as unreadable: a frame of more than a step before each read\'s second sighting', async function () {
  this.timeout(READ_ROW_MS);
  const c = fixture.cases[1];
  const r = await readCase(c, { block: LATE_FRAME_MS });
  expect(r.verdict, `${ON}: no read decided the order (${r.tiedReads.join('; ')})`).to.equal('tied');
  expect(r.tiedReads, `${ON}: one note per late read`).to.have.lengthOf(READS);
  const stepMs = (parseFloat(c.stagger) / 100) * c.play * 1000;
  r.blinds.forEach((b, i) => {
    const note = r.tiedReads[i];
    /** 1, the child the long frame holds back, is late on the way back, or hidden by a frame past its ramp (blind); 0
     *  may join it on a slower runner. Every late child was seen within a frame of a frame of at least a step. */
    expect(heldBack(b) || (b.together && heldBack(b, 0)), `${ON}: 1 is held back on the way back, late or hidden by a frame of at least the ramp, or 0 is when 1 was seen with 2 (${note})`).to.equal(true);
    for (const l of b.late.back) expect(l.frameMs, `${ON}: child ${l.child} late after a frame of at least a step (${note})`).to.be.at.least(stepMs);
  });
  expect(unreadable(r).message, `${ON}: the case row fails, by name`).to.match(/unreadable: 3 reads in a row tied, blind or late/);
});

it('a frame past the ramp hides 1 instead of making it late: CI\'s way back reads blind, the read undecided, the old late-only check red', () => {
  const c = fixture.cases[1];
  const rampMs = c.play * 1000;
  const stepMs = (parseFloat(c.stagger) / 100) * rampMs;
  /** CI's Firefox way back, rebuilt from its frames (2026-12-21): 2 is seen in the first frame, which the block stretched
   *  to 398 ms, past the 300 ms ramp of 1, which starts a step later and is never seen; 0 is seen a frame after it. */
  const back = { seen: [1, -1, 0], t0: 0, at: [16, 414, 430, 446] };
  const clean = { seen: [0, 4, 8], t0: 0, at: Array.from({ length: 12 }, (_, f) => 16 * (f + 1)) };
  const read = readOf(clean, back, rampMs, stepMs);
  expect(read.backBlind, `${ON}: 1 is the child never seen, behind a 398 ms frame`).to.deep.equal({ missing: [1], longestMs: 398, blind: true });
  expect(read.backLate, `${ON}: 0 is late, not 1`).to.deep.equal([{ child: 0, frameMs: 398 }]);
  expect(read.undecided, `${ON}: the read does not decide the order, so three such reads leave the case unreadable`).to.equal(true);
  const b = { back: read.backBlind, late: { in: read.wayLate, back: read.backLate } };
  expect(heldBack(b), `${ON}: 1 is held back`).to.equal(true);
  /** The plant: the check before this row, 1 among the late children, reads CI's frames red. */
  expect(b.late.back.some((l) => l.child === 1), `${ON}: the late-only check misses a hidden 1`).to.equal(false);
  /** The control: the in-read alone, 16 ms frames in order, decides. */
  const both = readOf(clean, clean, rampMs, stepMs);
  expect(both.undecided, `${ON}: 16 ms frames in order decide the read`).to.equal(false);
});

it('a tie between two other children does not excuse a skipped child: the read fails, and a long frame still makes it blind', () => {
  const c = fixture.cases[1];
  const rampMs = c.play * 1000;
  const stepMs = (parseFloat(c.stagger) / 100) * rampMs;
  const clean = { seen: [0, 4, 8, -1], t0: 0, at: Array.from({ length: 12 }, (_, f) => 16 * (f + 1)) };
  /** CI's Firefox third read, rebuilt (2026-12-22): 2 is seen first, then 0 and 1 in one 18 ms frame; the planted 3 never
   *  moves, and every frame is far shorter than the 300 ms ramp. */
  const back = { seen: [2, 2, 0, -1], t0: 0, at: [16, 32, 50, 66, 82, 98] };
  const read = readOf(clean, back, rampMs, stepMs);
  expect(read.back.ties, `${ON}: the precondition, 0 and 1 tie in an 18 ms frame`).to.deep.equal([{ children: [0, 1], frameMs: 18 }]);
  expect(read.backBlind, `${ON}: 3 is never seen, and no frame could hide it`).to.deep.equal({ missing: [3], longestMs: 18, blind: false });
  expect(read.undecided, `${ON}: the skipped child decides the read, the tie does not put it off`).to.equal(false);
  /** The plant: the rule before this row, a tie keeps the read undecided, reads the same frames as one to take again. */
  expect(read.back.ties.length > 0, `${ON}: the old rule would have read it again`).to.equal(true);
  expect(shortTies(back, read.back.ties, stepMs), `${ON}: the note names the short tie's frames`).to.deep.equal([{ children: [0, 1], frames: [16, 16, 18] }]);
  /** The control: the same way back behind a frame as long as the ramp is blind, so the read stays undecided. */
  const long = { seen: [2, 2, 0, -1], t0: 0, at: [16, 32, 50, 66 + rampMs, 82 + rampMs] };
  const longIn = { seen: [0, 4, 8, -1], t0: 0, at: [...Array.from({ length: 10 }, (_, f) => 16 * (f + 1)), 160 + rampMs, 176 + rampMs] };
  const blindRead = readOf(longIn, long, rampMs, stepMs);
  expect(blindRead.backBlind.blind && blindRead.wayBlind.blind, `${ON}: a frame of the whole ramp could hide 3, both ways`).to.equal(true);
  expect(blindRead.undecided, `${ON}: a blind way is read again`).to.equal(true);
});
