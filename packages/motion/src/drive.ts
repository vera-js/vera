/**
 * The driver — the one place JavaScript writes the progress variable, and the pack's only frame
 * loop, SELF-STOPPING by construction.
 *
 * The old write path never needed a loop: smoothing was a CSS transition on the written values, so
 * the runtime stayed event-driven and an idle page ticked nothing. The generated path cannot lean
 * on that — a transition on the registered variable does not retime the seek (measured, all three
 * engines, `motion-registry.test.js`) — so smoothing and play clocks live here instead. The
 * discipline survives: the loop runs only while something is settling or ramping, and stops itself
 * the frame nothing is. An idle page ticks exactly as it did before: never.
 *
 * Two profiles, one tick. A CHASE eases toward a moving target (`inertia`) with an exponential
 * approach — frame-rate independent via `1 - exp(-dt/τ)`, smooth under per-frame retargeting where
 * a restarted tween would stutter, τ = inertia/3 so it reads as "settled" on the old transition's
 * schedule. A RAMP is a play's clock: linear over exactly `play` seconds, because the duration is
 * the author's number and the SHAPE belongs to the keyframes' own per-segment easing, which the
 * sweep test proves the ramp honors. A retargeted ramp restarts from the current written value —
 * reverse-on-exit falls out with no interrupt machinery.
 */
import type { Driven } from './types.js';


const active = new Set<Driven>();
let ticking = false;
let last = 0;

const write = (driven: Driven, value: number): void => {
  driven.written = value;
  /**
   * Four decimals — sub-pixel on any transit under 10,000px, and the full float was pure noise:
   * a 16-digit serialization on every frame costs string length and reads like line static in
   * devtools. `written` keeps the exact value (the chase's own math stays full-precision); only
   * the CSS-facing string is quantized. Functions receive the exact value too.
   */
  driven.node.style.setProperty(driven.varName, String(Math.round(value * 1e4) / 1e4));
  /** The function door — same number, same moment as the variable write, contained upstream. */
  driven.run?.(value);
};

/** Tell everyone who waits for this ramp that it is over, once. */
const tell = (driven: Driven): void => {
  const { told } = driven;
  if (told === null) return;
  driven.told = null;
  for (const done of told) done();
};

/**
 * **A promise of a running ramp's end**: it arrived, wherever it was aimed by then, or it was stopped (`dispose`). A ramp
 * turned round is the same one, still running. Arriving and being stopped are its only ways out of the loop (`syncTo`
 * leaves a ramp alone), and each already happens once, so the loop asks nothing.
 */
export const arrival = (driven: Driven): Promise<void> =>
  new Promise((resolve) => {
    (driven.told ??= []).push(resolve);
  });

const tick = (now: number): void => {
  /** Floored at 0 like the ramp's t below, same find, worse consequence here: a negative dt
   *  (Firefox's rAF timestamp lagging the performance.now() ensureTicking captured) FLIPS THE
   *  EXPONENTIAL'S SIGN — `1 - exp(-dt/tau)` goes negative and the chase steps AWAY from its
   *  target for a frame. Omni confirmed the same defect live in both their clocks (2026-09-11);
   *  the ramp got its floor first and this one hid one line up from it. */
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  for (const driven of active) {
    if (driven.mode === 'ramp') {
      /** Floored at 0 as well as capped at 1: Firefox's rAF timestamp can LAG the
       *  performance.now() rampTo captured, so an unfloored first tick computed a NEGATIVE t
       *  and wrote a value BEHIND the start — a one-frame backward flicker at the start of
       *  every play on that engine. Found by the pointer sweep pin, but the bug was every
       *  ramp's, scroll plays included. */
      const t = driven.rampDuration <= 0 ? 1
        : Math.min(1, Math.max(0, (now - driven.rampStart) / (driven.rampDuration * 1000)));
      write(driven, driven.rampFrom + (driven.target - driven.rampFrom) * t);
      if (t >= 1) { driven.mode = 'idle'; active.delete(driven); driven.ended?.(); tell(driven); }
      continue;
    }
    const gap = driven.target - (driven.written ?? driven.target);
    if (Math.abs(gap) < 0.001) {
      write(driven, driven.target);
      driven.mode = 'idle';
      active.delete(driven);
      continue;
    }
    write(driven, (driven.written ?? 0) + gap * (1 - Math.exp(-dt / driven.tau)));
  }
  if (active.size) requestAnimationFrame(tick);
  else ticking = false;
};

/**
 * REALM NOTE (CODE-PRINCIPLES §2, the stated trade): this loop ticks on the MODULE window's rAF.
 * Writing a portaled element's style from here is legal cross-realm, but the cadence — and any
 * background throttling — is this window's, not the element's. Per-view loops are queued with the
 * per-realm shared sheet; until then a portaled play may stutter when the opener is throttled,
 * which beats being typed or animated in the wrong realm outright.
 */
const ensureTicking = (): void => {
  if (ticking) return;
  ticking = true;
  last = performance.now();
  requestAnimationFrame(tick);
};

/**
 * The scrub write — and the repaint write, which is what keeps every force/latch call site honest
 * with no edits: an idle element writes through immediately, so "repaint what it latched at" is
 * this same call. A first-ever write lands immediately whatever τ says, because there is nothing
 * on screen to ease FROM — easing from the registered initial would play a phantom entrance.
 * While a ramp runs, position updates are bookkeeping only; the clock owns the pixels.
 */
export const syncTo = (driven: Driven, value: number, tau: number): void => {
  if (driven.mode === 'ramp') return;
  driven.target = value;
  if (tau <= 0 || driven.written === null) {
    driven.mode = 'idle';
    active.delete(driven);
    write(driven, value);
    return;
  }
  driven.tau = tau / 3;
  driven.mode = 'chase';
  active.add(driven);
  ensureTicking();
};

/**
 * A play's clock: linear, from wherever the value is, over exactly `seconds`, starting `delay` seconds from now. The
 * delay is a played stagger's (a time offset): until it passes, the ramp's floored `t` holds the value where it is.
 */
export const rampTo = (driven: Driven, value: number, seconds: number, delay: number): void => {
  driven.rampFrom = driven.written ?? 0;
  driven.target = value;
  driven.rampStart = performance.now() + delay * 1000;
  /**
   * PROPORTIONAL RETIMING — the owner's pick from the ramp lab (candidate B, 2026-09-10): the
   * duration scales with the DISTANCE, so `seconds` names the full-span time and a mid-flight
   * reversal travels back at the same speed it came — no tail-drag (the old rule re-ran the
   * full duration for any distance: a 1s play reversed at 60% crawled home at 0.6x speed).
   * One rule for every ramp, not a reversal special case: a partial ENTRY is proportional too,
   * which is what constant velocity means.
   */
  driven.rampDuration = seconds * Math.abs(value - driven.rampFrom);
  driven.mode = 'ramp';
  active.add(driven);
  ensureTicking();
};

/** Teardown: the loop must never hold a removed element — that is the leak class this pack hunts. */
export const dispose = (driven: Driven): void => {
  driven.mode = 'idle';
  active.delete(driven);
  tell(driven);
};
