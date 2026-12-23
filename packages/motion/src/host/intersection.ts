/**
 * **`intersection` — the play-once driver.** It owns three things and no more: the `transition-*` declarations, the
 * `IntersectionObserver` trigger with its one attribute flip, and the reduced-motion neutralizer that must sit after
 * every rule it neutralizes. Everything else is the host's.
 *
 * Wired as a connector: it contributes itself as the kernel seam `'motion-driver'`, and starts whatever the host
 * held while no driver was wired.
 */
import { HOVERS, TOUCHES, unhovered } from '../gate.js';
import { mediaBlock, unforced } from './deliver.js';
import { STAGGER_PROPERTY, STAGGER_BACK_PROPERTY } from './properties.js';
import type { MotionCompiled, MotionDeclaration, MotionDelivery, MotionDriver, MotionKernelSeams, MotionWrite } from '../types.js';
import { needsKernel } from './kernel.js';

/**
 * One observer per trigger line (`MotionCompiled.line`), made on first use: classic's default is the top ENTERING (100),
 * a preset's is 85. Module-level: every element on a line shares that line's observer, one per distinct line a page
 * writes (the default and the presets' are two).
 */
const observers = new Map<number, IntersectionObserver>();

/** Elements whose `data-vm-on` is never taken away, held off the element: a `run-once` element, and every `when` gate. */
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

/**
 * **The kernel's seams, held from wiring**, so a child leaving reaches the stagger module's `motion-stagger-leave` when
 * one is wired, whichever wired first. The offset back is the stagger module's to work out: a page with transitions and
 * no stagger carries none of that code (it cost this bundle 105 B gz inline, 2026-12-17), and its exit reads one seam.
 */
let kernel: MotionKernelSeams | null = null;

const changed = (entries: IntersectionObserverEntry[], observer: IntersectionObserver): void => {
  for (const entry of entries) {
    const element = entry.target as HTMLElement;
    if (entry.isIntersecting) {
      element.setAttribute('data-vm-on', '');
      /** `run-once` costs nothing after it plays: the latch is the absence of an observer, not a flag read forever. */
      if (latched.has(element)) observer.unobserve(element);
    } else if (below(entry) && !latched.has(element)) {
      (kernel?.seam('motion-stagger-leave') as ((element: HTMLElement) => void) | undefined)?.(element);
      element.removeAttribute('data-vm-on');
    }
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

/** A gate's rule, and for one that names `:hover` two: the whole selector where a pointer hovers, and one without it where none does (`gate.ts`). */
export const gated = (parent: Parameters<MotionWrite>[0], when: string, write: MotionWrite, selector: (when: string) => string,
  declarations: Parameters<MotionWrite>[2]): void => {
  const still = /*@__NOINLINE__*/ unhovered(when);
  if (still !== null) write(mediaBlock(parent, TOUCHES), selector(still), declarations);
  write(still === null ? parent : mediaBlock(parent, HOVERS), selector(when), declarations);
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
    /**
     * A stagger is a TIME offset mirrored on the way out (Brian, 2026-12-17, omni's model). A transition takes its
     * delay from the state it goes to, so resting delays by the offset back and the played state (below) by the
     * offset in: the last in leaves first.
     */
    ...(compiled.staggered ? [['transition-delay', `calc(var(${STAGGER_BACK_PROPERTY}, 0) * ${compiled.play}s)`] as const] : []),
    ...(compiled.promote ? [['will-change', properties] as const] : []),
  ]);
  /**
   * **A `when` gate is a STATE, and a matched state rests** (Brian, 2026-12-12): an accordion restored open must not
   * animate open on every load. Before the element is armed (the first frame, a server-rendered first paint, a page
   * with no script) a matched gate shows its played state with no transition; once armed it also needs `data-vm-on`,
   * so a change after load waits for the viewport. `start` sets it at once for a gate matched at load, and the
   * observer only ever ADDS it for a gate (it never resets one), so a state seen once never replays on scroll.
   */
  const played = compiled.staggered ? [...compiled.on, ['transition-delay', `calc(var(${STAGGER_PROPERTY}, 0) * ${compiled.play}s)`] as const] : compiled.on;
  if (compiled.when) gated(sheet, compiled.when, write, (when) => `:where(${when})${self}:is([data-vm-on],:not([data-vm-armed]))`, played);
  else write(sheet, `${self}[data-vm-on]`, played);
  /** With no script the trigger never fires, so a page that cannot run it shows the played state outright. A gate needs
   *  no block: it is never armed there, so the rule above already shows its played state whenever it matches. */
  if (!compiled.when) {
    delivery.noJs ??= mediaBlock(sheet, '(scripting: none)');
    write(delivery.noJs, `${self}${self}`, [...compiled.on, ['transition-property', 'none']]);
  }
  /**
   * The attribute written three times outranks every rule above wherever it sits, so reduced motion always wins: this
   * block is made once, and the rules of every motion written after the first come later in the sheet, where a doubled
   * attribute only ties with them and loses. It rests at the played state, except a motion held at its start
   * (`hold: 'start'`, `compiled.held`, so its own name), which rests at its base whatever the gate or the trigger says.
   * **A gate still decides its state** (Brian, 2026-12-12: a `when` gate is a STATE): the played state only while the
   * gate matches, so an unmatched gate rests at its start, as classic's transition mode always has. Written for every
   * element before, the rule painted an unmatched gate played.
   */
  delivery.reduced ??= mediaBlock(sheet, '(prefers-reduced-motion: reduce)');
  const rest = `${self}${self}${self}`;
  /**
   * No transition either way, so no turn in a group to wait for: a gate that closes is as sudden as one that opens. It is
   * the property and not the duration, because one already running keeps the duration it began with and played on to its
   * end, where taking its property away ends it (Chromium 159, Firefox 159 and WebKit 27.2, 2026-12-23).
   */
  const still: MotionDeclaration = ['transition-property', 'none'];
  const gate = compiled.held ? null : compiled.when;
  write(delivery.reduced, unforced(rest), gate ? [still] : [...(compiled.held ? compiled.base : compiled.on), still]);
  if (gate) gated(delivery.reduced, gate, write, (when) => unforced(`:where(${when})${rest}`), compiled.on);
};

const start = (element: Element, compiled: MotionCompiled, line: number): void => {
  if (arming.push(element) === 1) {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(arm);
    else arm();
  }
  /**
   * A gate is latched (its `data-vm-on` is never taken away), and one matched now is on at once, before it is armed, so
   * it rests rather than plays. One not matched is watched until first seen; after that a change plays where it is.
   */
  if (compiled.when) {
    latched.add(element);
    if (element.matches(compiled.when)) return element.setAttribute('data-vm-on', '');
  } else if (compiled.once) latched.add(element);
  let observer = observers.get(line);
  if (!observer) observers.set(line, (observer = new IntersectionObserver(changed, { rootMargin: `0px 0px ${line - 100}% 0px` })));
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
const driver: MotionDriver = { kind: 'play', shape: 't7', rules, start, stop };

/** **`intersection` — wire it with the host: `wireDirectives([motionHost, intersection])`.** */
export const intersection = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  kernel = seams;
  seams.contribute('motion-driver', driver);
  (seams.seam('motion') as { started(d: MotionDriver): void } | undefined)?.started(driver);
};
