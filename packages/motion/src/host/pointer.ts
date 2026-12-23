/**
 * **`pointer` — the pointer driver written as CSS** (`play: 'scroll'` with a `pointer` source) for the lean host: the
 * pointer's position over a scope becomes the element's progress through its keyframes, with no animation loop of its
 * own. Each animated property runs as ONE paused 1 s animation, seeked by `animation-delay: calc(var(--vm-p) * -1s)`;
 * `--vm-p` is a registered `<number>` written per element from one rAF-coalesced `pointermove` per scope. A transition on `--vm-p` does not reach the paint (Chromium seeks to the transition's end at once; Firefox
 * can keep a mid-transition seek: browser ledger, 2026-12-20), so smoothing is the driver's own: `inertia` (seconds,
 * classic's key and meaning) settles each value toward its target, `p += (target − p) × (1 − e^(−dt/τ))` with
 * τ = inertia / 6: within 0.1% of the range, where it snaps and its frames stop, at about `inertia` (1.04 × for a half
 * range, 1.15 × for a whole one), where classic's transition ends. Frames run only while a value is still settling. Time-based, so a 120 Hz display settles as fast as a 60 Hz one. `inertia: 0` follows unsmoothed.
 *
 * **What it takes**: the host's keyframes and `ease`, `pointer` (`'x' | 'y' | 'distance'`, or a chain, first available
 * wins; each needs a fine hovering pointer; with none, the element rests), `anchor` (`'self'` or a selector: the box the
 * position is read over; the window without one) and `inertia` (default 0.1 s, classic's). The device's tilt
 * (`tilt-x`, `tilt-y`) is its own module, `@verajs/motion/tilt`: wired, its tokens join the chain and it drives those
 * elements; unwired, a chain's tilt token is skipped for its next source, and a chain of tilts alone is refused. The keys only the full driver
 * runs (`pin`, `progress`, a `scroll` range) and the played element's own (`when`, `run-once`, a stagger) are refused,
 * named, in development; classic's eased and per-property inertia (`inertia-ease`, `transform-inertia`,
 * `filter-inertia`) are named and ignored: one settle has no curve and one rate. A `scroll` entry in a chain is the full
 * driver's fallback: this driver skips it.
 *
 * **Reduced motion**: no listener; the element rests at its source's rest (x, y centered, distance at the edge; a
 * module's source at its center). It follows a visitor who changes the setting while the page is open.
 *
 * ```js
 * wireDirectives([motionHost, pointer]);
 * ```
 */
import { whileAllowed } from './allowed.js';
import { writeKeyframes } from './deliver.js';
import type { MotionCompiled, MotionDeclaration, MotionDelivery, MotionDriver, MotionKernelSeams, MotionPointerSource, MotionWrite } from '../types.js';
import { needsKernel } from './kernel.js';

/** The keys only kinetics plays on a pointer scrub (`MotionDriver.needs`); `inertia` and `anchor` are this driver's own. */
const KINETIC = ['pin', 'progress', 'scroll', 'when', 'run-once', 'stagger', 'inertia-ease', 'transform-inertia', 'filter-inertia', 'function', 'path-selector', 'path-rotate'];

const needs = (parsed: Record<string, string>): string | undefined => KINETIC.find((key) => parsed[key] !== undefined);

/** Each source's rest: where an element stays with no pointer, or under reduced motion. */
const REST: Record<string, number> = { x: 0.5, y: 0.5, distance: 1 };

/** The tilt module's sources (`@verajs/motion/tilt`), looked up through the kernel at use time, never held, so the order
 *  the page wires them in never matters (the same lookup scroll and pointer use for kinetics). */
const SOURCE = 'motion-pointer-source';
const known = (s: string, extra: MotionPointerSource | undefined): boolean => s in REST || extra?.tokens.includes(s) === true;

/** A source needs a pointer that hovers and is precise (a mouse or a pen); touch has no position between taps. */
const FINE = '(hover: hover) and (pointer: fine)';

const unquote = (raw: string): string => {
  const t = raw.trim();
  return (t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"')) ? t.slice(1, -1) : t;
};

const accepts = (parsed: Record<string, string>, problem: (code: string, args: readonly string[]) => void, seams: MotionKernelSeams): boolean => {
  /** Reached only without kinetics: pin waits for it (it moves where the element is), the rest play without it. */
  for (const key of KINETIC) {
    if (parsed[key] === undefined) continue;
    if (key === 'pin') {
      if (__DEV__) problem('motion-held-for-kinetics', [key]);
      return false;
    }
    if (__DEV__) problem('motion-needs-kinetics', [key]);
  }
  /** A chain with no source this driver reads (`'scroll'` alone) is the full driver's. */
  const chain = unquote(parsed['pointer'] ?? '').split(', ');
  /** Only a chain naming a token this driver does not read asks the kernel (a plain x/y/distance chain never does). */
  const extra = chain.every((s) => s in REST || s === 'rest' || s === 'scroll') ? undefined : (seams.seam(SOURCE) as MotionPointerSource | undefined);
  if (__DEV__ && extra && chain.some((s) => extra.tokens.includes(s))) extra.named?.(problem);
  if (!chain.some((s) => known(s, extra))) {
    problem('motion-setting-pointer', ['pointer']);
    return false;
  }
  return true;
};

/**
 * **The source chain and the anchor**, the driver's own part of the compiled motion (`MotionDriver.compiles`): the chain
 * as the schema normalized it, `rest` and `scroll` dropped (this driver rests by itself and runs no scroll), and the
 * anchor as written, and `inertia` when it is written (the default is the driver's, at start). All are in the name:
 * elements differing only in these get rules of their own, the same rules.
 */
const compiles = (parsed: Record<string, string>, _problem: unknown, seams: MotionKernelSeams) => {
  const all = unquote(parsed['pointer'] ?? '').split(', ');
  const extra = all.every((s) => s in REST || s === 'rest' || s === 'scroll') ? undefined : (seams.seam(SOURCE) as MotionPointerSource | undefined);
  const chain = all.filter((s) => known(s, extra));
  return {
    pointer: chain.join(','),
    ...(parsed['anchor'] === undefined ? {} : { anchor: unquote(parsed['anchor']) }),
    ...(parsed['inertia'] === undefined ? {} : { inertia: Number(parsed['inertia']) }),
  };
};

/** Registered once per page, as a `<number>`: `calc()` in `animation-delay` needs a number, not a token stream. */
let registered = false;

/**
 * **One `@keyframes` per animated property**, from its resting value to its played one, each run paused and seeked by
 * `--vm-p`: properties can carry different timing functions, and one animation has one.
 */
const rules = (delivery: MotionDelivery, name: string, compiled: MotionCompiled, write: MotionWrite, allowUrls: boolean): void => {
  const { sheet } = delivery;
  if (!registered) {
    registered = true;
    /** Throws where the page registered it already (a second bundle): the registration it has is this one. */
    try {
      CSS.registerProperty({ name: '--vm-p', syntax: '<number>', inherits: false, initialValue: '0' });
    } catch {}
  }
  const self = `[data-vm-motion="${name}"]`;
  const names: string[] = [];
  compiled.on.forEach(([property, value]: MotionDeclaration, i) => {
    const from = compiled.base.find(([p]) => p === property);
    if (!from) return;
    writeKeyframes(sheet, `${name}-${i}`, [['from', [from]], ['to', [[property, value]]]], allowUrls);
    names.push(`${name}-${i}`);
  });
  write(sheet, self, [
    ['animation-name', names.join(', ')],
    ['animation-duration', '1s'],
    ['animation-timing-function', compiled.ease],
    ['animation-fill-mode', 'both'],
    ['animation-play-state', 'paused'],
    ['animation-delay', 'calc(var(--vm-p) * -1s)'],
    ...(compiled.promote ? [['will-change', compiled.on.map(([p]) => p).join(', ')] as const] : []),
  ]);
};

/** One element in a scope: its source, its settle's time constant (seconds; 0 = none) and where it is now. */
type Member = { readonly source: string; readonly tau: number; p: number };

/** A scope (an anchor element or the window): its elements and its one `pointermove`, attached while it has any and motion is allowed. */
type Scope = { readonly members: Map<HTMLElement, Member>; readonly end: () => void };

/** Per scope, one listener of each kind its elements need, shared (Brian, 2026-12-20: page-wide state). */
const scopes = new Map<Element | Window, Scope>();

/** The element's progress for a pointer at (x, y) over `scope`: 0 to 1, clamped. */
const valueOf = (source: string, x: number, y: number, scope: Element | Window): number => {
  const r = 'getBoundingClientRect' in scope ? scope.getBoundingClientRect() : { left: 0, top: 0, width: scope.innerWidth, height: scope.innerHeight };
  const v = source === 'x' ? (r.width ? (x - r.left) / r.width : 0)
    : source === 'y' ? (r.height ? (y - r.top) / r.height : 0)
      : Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) / (Math.hypot(r.width / 2, r.height / 2) || 1);
  return v < 0 ? 0 : v > 1 ? 1 : v;
};

const open = (scope: Element | Window, view: Window): Scope => {
  let frame = 0;
  let last = 0;
  let x = 0;
  let y = 0;
  let moved = false;
  const members = new Map<HTMLElement, Member>();
  /**
   * One frame: each element's target from the last pointer position or reading, and each settles toward it by the time
   * since the last frame (the first frame of a burst steps one 60 Hz frame). Another frame only while one has not
   * arrived, so a still pointer costs nothing.
   */
  const paint = (now: number): void => {
    const dt = last ? (now - last) / 1000 : 1 / 60;
    frame = 0;
    let settling = false;
    for (const [element, m] of members) {
      if (!moved) continue;
      const target = valueOf(m.source, x, y, scope);
      m.p = !m.tau || Math.abs(target - m.p) < 1e-3 ? target : m.p + (target - m.p) * (1 - Math.exp(-dt / m.tau));
      if (m.p !== target) settling = true;
      element.style.setProperty('--vm-p', String(m.p));
    }
    last = settling ? now : 0;
    if (settling) frame = requestAnimationFrame(paint);
  };
  const move = (event: PointerEvent): void => {
    x = event.clientX;
    y = event.clientY;
    moved = true;
    frame ||= requestAnimationFrame(paint);
  };
  const entry: Scope = {
    members,
    end: whileAllowed(view, () => view.addEventListener('pointermove', move, { passive: true }), () => {
      view.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
      frame = last = 0;
      moved = false;
      for (const [element, m] of members) element.style.setProperty('--vm-p', String((m.p = REST[m.source]!)));
    }),
  };
  scopes.set(scope, entry);
  return entry;
};

const start = (element: Element, compiled: MotionCompiled, _line: number, seams: MotionKernelSeams): void => {
  const el = element as HTMLElement;
  const view = el.ownerDocument.defaultView!;
  const chain = compiled.pointer!.split(',');
  const fine = view.matchMedia(FINE).matches;
  /** A tilt source is the tilt module's (`extra.start`), which drives the element itself; else the pointer's. Only a
   *  chain naming a token this driver does not know asks the kernel (a plain x/y/distance chain never does). */
  const extra = chain.every((s) => s in REST) ? undefined : (seams.seam(SOURCE) as MotionPointerSource | undefined);
  const source = chain.find((s) => (s in REST ? fine : extra?.available(view, fine) === true)) ?? null;
  const rest = REST[source ?? chain[0]!] ?? 0.5;
  el.style.setProperty('--vm-p', String(rest));
  if (source === null) return;
  const anchor = compiled.anchor;
  if (!(source in REST)) return extra!.start(el, source, (compiled.inertia ?? 0.1) / 6);
  const scope = anchor === undefined ? view : anchor === 'self' ? el : el.ownerDocument.querySelector(anchor) ?? view;
  const entry = scopes.get(scope) ?? open(scope, view);
  entry.members.set(el, { source, tau: (compiled.inertia ?? 0.1) / 6, p: rest });
};

const stop = (element: Element, seams: MotionKernelSeams): void => {
  (seams.seam(SOURCE) as MotionPointerSource | undefined)?.stop(element as HTMLElement);
  for (const [scope, entry] of scopes) {
    if (!entry.members.delete(element as HTMLElement) || entry.members.size) continue;
    entry.end();
    scopes.delete(scope);
  }
};

/** `shape`: bump it whenever the rules `rules` writes change form (see `MotionDriver`). */
const driver: MotionDriver = { kind: 'pointer', shape: 'p2', rules, accepts, needs, compiles, start, stop };

/** **`pointer` — wire it with the host: `wireDirectives([motionHost, pointer])`.** */
export const pointer = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  seams.contribute('motion-driver-pointer', driver);
  (seams.seam('motion') as { started(d: MotionDriver): void } | undefined)?.started(driver);
};
