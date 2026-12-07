/**
 * **`transition` — the play-once driver.** It owns three things and no more: the `transition-*` declarations, the
 * `IntersectionObserver` trigger with its one attribute flip, and the reduced-motion neutralizer that must sit after
 * every rule it neutralizes. Everything else is the host's.
 *
 * Wired as a connector: it contributes itself as the kernel seam `'motion-driver'`, and starts whatever the host
 * held while no driver was wired.
 */
import { mediaBlock, unforced } from './deliver.js';
import { STAGGER_PROPERTY } from './properties.js';
import type { MotionCompiled, MotionDelivery, MotionDriver, MotionKernelSeams, MotionWrite } from '../types.js';

/**
 * One observer per trigger line (`MotionCompiled.line`), made on first use: classic's default is the top ENTERING (100),
 * a preset's is 85. Module-level: every element on a line shares that line's observer, one per distinct line a page
 * writes (the default and the presets' are two).
 */
const observers = new Map<number, IntersectionObserver>();

/** Elements that play once and never reverse, held off the element; their attribute already says `run-once`. */
const latched = new WeakSet<Element>();

/** Elements started this task, armed together once their resting state has landed. */
const arming: Element[] = [];

/**
 * **An element only resets when it leaves through the BOTTOM.** Clearing on every exit reset an element that scrolled
 * off the top, so coming back to it from above replayed it from its resting state. It also prevents an edge flicker:
 * the observer watches the TRANSFORMED box, so a top exit that moved the element back down by its offset brought it
 * back inside, which set it again. `rootBounds` is null for a cross-origin root, and there the element is left alone:
 * a wrong reset is visible, a missing one is not.
 */
const below = (entry: IntersectionObserverEntry): boolean =>
  entry.rootBounds !== null && entry.boundingClientRect.top >= entry.rootBounds.bottom;

const changed = (entries: IntersectionObserverEntry[], observer: IntersectionObserver): void => {
  for (const entry of entries) {
    const element = entry.target;
    if (entry.isIntersecting) {
      element.setAttribute('data-vm-on', '');
      /** `run-once` costs nothing after it plays: the latch is the absence of an observer, not a flag read forever. */
      if (latched.has(element)) observer.unobserve(element);
    } else if (below(entry) && !latched.has(element)) element.removeAttribute('data-vm-on');
  }
};

/**
 * **Arm after the resting state commits.** An element armed in the same frame its rules were written transitions
 * INTO its resting state from wherever it was, which is the animate-into-base bug; one frame later its resting state
 * is what it is, and the transition only ever runs toward the played state.
 */
const arm = (): void => {
  for (const element of arming.splice(0)) if (element.hasAttribute('data-vm-motion')) element.setAttribute('data-vm-armed', '');
};

/** The rules that are this driver's own, written once per motion per sheet. */
const rules = (delivery: MotionDelivery, name: string, compiled: MotionCompiled, write: MotionWrite): void => {
  const { sheet } = delivery;
  const self = `[data-vm-motion="${name}"]`;
  const properties = compiled.base.map(([property]) => property).join(', ');
  write(sheet, self, compiled.base);
  write(sheet, `${self}[data-vm-armed]`, [
    ['transition-property', properties],
    ['transition-duration', `${compiled.play}s`],
    /** A spring rides as a PAIR, fallback first: an engine that cannot parse the curve keeps the fallback. */
    ...(compiled.fallback ? [['transition-timing-function', compiled.fallback] as const] : []),
    ['transition-timing-function', compiled.ease],
    ...(compiled.staggered ? [['transition-delay', `calc(var(${STAGGER_PROPERTY}, 0) * ${compiled.play}s)`] as const] : []),
    ...(compiled.promote ? [['will-change', properties] as const] : []),
  ]);
  write(sheet, compiled.when ? `:where(${compiled.when})${self}` : `${self}[data-vm-on]`, compiled.on);
  /** With no script the trigger never fires, so a page that cannot run it shows the played state outright. */
  if (!compiled.when) {
    delivery.noJs ??= mediaBlock(sheet, '(scripting: none)');
    write(delivery.noJs, `${self}${self}`, [...compiled.on, ['transition-property', 'none']]);
  }
  /** The doubled attribute outranks every rule above regardless of order, so reduced motion always wins. */
  delivery.reduced ??= mediaBlock(sheet, '(prefers-reduced-motion: reduce)');
  write(delivery.reduced, unforced(`${self}${self}`), [...compiled.on, ['transition-duration', '1ms']]);
};

const start = (element: Element, compiled: MotionCompiled): void => {
  if (arming.push(element) === 1) {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(arm);
    else arm();
  }
  if (compiled.when) return;
  if (compiled.once) latched.add(element);
  let observer = observers.get(compiled.line);
  if (!observer) observers.set(compiled.line, (observer = new IntersectionObserver(changed, { rootMargin: `0px 0px ${compiled.line - 100}% 0px` })));
  observer.observe(element);
};

const stop = (element: Element): void => {
  /** Unobserved on every line's observer (one per distinct line): an element not on one is a no-op there, and no map is kept. */
  for (const observer of observers.values()) observer.unobserve(element);
  latched.delete(element);
  element.removeAttribute('data-vm-armed');
  element.removeAttribute('data-vm-on');
};

/** `shape`: bump it whenever the rules `rules` writes change form (see `MotionDriver`). */
const driver: MotionDriver = { kind: 'play', shape: 't1', rules, start, stop };

/** **`transition` — wire it with the host: `wireDirectives([motion, transition])`.** */
export const transition = (seams: MotionKernelSeams): void => {
  seams.contribute('motion-driver', driver);
  (seams.seam('motion') as { started(d: MotionDriver): void } | undefined)?.started(driver);
};
