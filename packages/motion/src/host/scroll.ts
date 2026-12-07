/**
 * **`scroll` — the scrub driver** (`play: 'scroll'`): an element's keyframes follow its passage through the viewport,
 * from the moment its leading edge enters at the bottom to the moment its trailing edge leaves at the top (CSS's
 * `cover` range). It owns the `@keyframes` blocks, the seek that scrubs them, the native `view()` block, and the
 * reduced-motion and no-script neutralizers; the host owns everything else.
 *
 * **Two tiers in ONE rule text, picked per element on the client** (the text is the same wherever it is written, so a
 * server and a client name it alike):
 * - **native**: inside `@supports (animation-timeline: view())`, an element the driver opts in (`data-vm-native`) runs
 *   on the engine's own scroll timeline, with no script per frame;
 * - **cascade**: every other element seeks its paused animation by one variable the driver writes on the scroller
 *   per scroll, against the element's own range written once (and again on resize).
 *
 * **Why an opt-in and not `@supports` alone**, measured on Chromium 159, Firefox 159 and WebKit 27.2, headed: `view()`
 * binds to the NEAREST scroll container, and `overflow: hidden` is one, so an element behind a clipping wrapper froze
 * at mid-range (progress 0.5) on all three; on a page that cannot scroll the timeline is inactive and the element
 * loses even its first frame. The driver opts an element in only when the page scrolls and no ancestor between it
 * and the page is a scroll container (`visible` and `clip` are not).
 *
 * Wired as a connector: it contributes itself as the kernel seam `'motion-driver-scroll'`, and starts whatever the
 * host held while no scroll driver was wired.
 */
/** The keyframes writer lives in the driver's own bundle, so a page without scroll does not carry it. */
import { mediaBlock, unforced, writeKeyframes } from './deliver.js';
import type { MotionCompiled, MotionDelivery, MotionDriver, MotionKernelSeams, MotionWrite } from '../types.js';

declare const __DEV__: boolean;

/** The scroller's position, px, written per scroll; the full engine's name, so both read one variable. */
const SCROLL = '--vm-s';
/** An element's range start and size, px, written at measure. The full engine's names. */
const START = '--vm-r0';
const SIZE = '--vm-rs';
/** The element's progress, 0 to 1, derived in the cascade from the three above. */
const PROGRESS = '--vm-p';
const NATIVE = 'data-vm-native';

/**
 * **The keys this driver owns**, the full engine's names. None has its tier here yet: the custom range (`scroll`),
 * `anchor`, `pin`, the inertia settings and the `progress` rename each refuse by name until the slice that carries
 * them lands, so an element asking for one is held rather than scrubbed some other way.
 */
const KEYS = ['scroll', 'anchor', 'pin', 'inertia', 'inertia-ease', 'transform-inertia', 'filter-inertia', 'progress'] as const;

/**
 * Carried settings a scrub cannot honor yet: `stagger` (a `view()` timeline has no offset), `when` (a gate the
 * cascade tier would have to fold) and `run-once` (a latch is a memory, and a scrub has none). Refused by name.
 */
const LATER = ['stagger', 'when', 'run-once'] as const;

const accepts = (parsed: Record<string, string>, problem: (code: string, args: readonly string[]) => void): boolean => {
  for (const key of KEYS) if (parsed[key] !== undefined) {
    if (__DEV__) problem('motion-scroll-not-yet', [key]);
    return false;
  }
  for (const key of LATER) if (parsed[key] !== undefined) {
    if (__DEV__) problem('motion-scroll-not-yet', [key]);
    return false;
  }
  return true;
};

/** The rules that are this driver's own, written once per motion per sheet. */
const rules = (delivery: MotionDelivery, name: string, compiled: MotionCompiled, write: MotionWrite,
  allowUrls: boolean): void => {
  const { sheet } = delivery;
  const self = `[data-vm-motion="${name}"]`;
  const count = compiled.base.length;
  const names: string[] = [];
  /** One animation per CSS property, so each keeps its own timing (a multi-stop list rides as its `linear()`). */
  for (let i = 0; i < count; i++) {
    names.push(`${name}-${i}`);
    writeKeyframes(sheet, names[i]!, [['from', [compiled.base[i]!]], ['to', [compiled.on[i]!]]], allowUrls);
  }
  const each = (value: string): string => Array(count).fill(value).join(', ');
  write(sheet, self, [
    [PROGRESS, `clamp(0, calc((var(${SCROLL}, 0) - var(${START}, 0)) / var(${SIZE}, 1)), 1)`],
    ['animation-name', names.join(', ')],
    ['animation-duration', each('1s')],
    /** A spring rides as a PAIR, fallback first: an engine that cannot parse the curve keeps the fallback. */
    ...(compiled.fallback ? [['animation-timing-function', compiled.fallback] as const] : []),
    ['animation-timing-function', compiled.ease],
    ['animation-fill-mode', each('both')],
    ['animation-play-state', each('paused')],
    ['animation-delay', each(`calc(var(${PROGRESS}) * -1s)`)],
    ...(compiled.promote ? [['will-change', compiled.base.map(([property]) => property).join(', ')] as const] : []),
  ]);
  /** The native tier overrides only the timing longhands, so an element the driver does not opt in keeps the seek. */
  const native = sheet.cssRules[sheet.insertRule('@supports (animation-timeline: view()) {}', sheet.cssRules.length)] as CSSGroupingRule;
  write(native, `${self}[${NATIVE}]`, [
    ['animation-delay', each('0s')],
    ['animation-duration', each('auto')],
    ['animation-play-state', each('running')],
    ['animation-timeline', each('view(block)')],
    ['animation-range', each('cover 0% cover 100%')],
  ]);
  /**
   * **The neutralizers outrank by SPECIFICITY, not order**: the media blocks are made once, at the first motion, so a
   * later motion's rules sit after them, and the native rule (two attributes) would win a tie on order. Three
   * attributes win wherever the block sits. With no script nothing writes the scroll variable, so the seek would hold
   * the first frame; with reduced motion the journey is skipped. Both show the page as authored.
   */
  delivery.noJs ??= mediaBlock(sheet, '(scripting: none)');
  write(delivery.noJs, `${self}${self}${self}`, [['animation', 'none']]);
  delivery.reduced ??= mediaBlock(sheet, '(prefers-reduced-motion: reduce)');
  write(delivery.reduced, unforced(`${self}${self}${self}`), [['animation', 'none']]);
};

/**
 * **One record per WINDOW**, never one for the page: elements in an iframe or a popout are measured against their own
 * window and follow its scroll. Module-level as transition's observer is (one driver per kernel), weakly keyed by the
 * window so a closed one takes its record with it.
 */
type Page = {
  /** Elements this driver runs in this window. */
  readonly running: Set<Element>;
  /** The ones on the cascade tier, which need the scroll variable written. */
  readonly cascading: Set<Element>;
  /** The last scroll position written, so an unchanged one is not written again. */
  last: number;
  /** Listening for scroll: only while an element is on the cascade tier. */
  scrolling: boolean;
  readonly onScroll: () => void;
  readonly onResize: () => void;
};
const pages = new WeakMap<Window, Page>();
/** Each running element's window, so `stop` finds its record without asking a document that may be gone. */
const windows = new WeakMap<Element, Window>();
/** Elements started this task, measured together once the task is done. */
const pending: Element[] = [];

/** The flat-tree parent: a shadow root's top-level child continues at its host. */
const parentOf = (node: Element): Element | null =>
  node.parentElement ?? ((node.parentNode as ShadowRoot | null)?.host ?? null);

/**
 * Whether no ancestor between `node` and the page is a scroll container. `cache` holds each ancestor's answer for one
 * pass, so a thousand siblings read their shared ancestors once.
 */
const unobstructed = (node: Element, view: Window, cache: Map<Element, boolean>): boolean => {
  const top = view.document.documentElement;
  const seen: Element[] = [];
  let clear = true;
  for (let at = parentOf(node); at && at !== top; at = parentOf(at)) {
    const known = cache.get(at);
    if (known !== undefined) {
      clear = known;
      break;
    }
    seen.push(at);
    const style = view.getComputedStyle(at);
    if ((style.overflowX !== 'visible' && style.overflowX !== 'clip') ||
      (style.overflowY !== 'visible' && style.overflowY !== 'clip')) {
      clear = false;
      break;
    }
  }
  /** Every ancestor walked shares the answer above it, except the one that blocked, which blocks all below it too. */
  for (const at of seen) cache.set(at, clear);
  return clear;
};

/** Native support, asked once per window. */
const support = new WeakMap<Window, boolean>();
const supports = (view: Window): boolean => {
  let known = support.get(view);
  if (known === undefined) {
    const css = (view as Window & { CSS?: { supports?: (property: string, value: string) => boolean } }).CSS;
    support.set(view, known = css?.supports?.('animation-timeline', 'view()') === true);
  }
  return known;
};

/** The window's position, written on its document's root for the cascade tier to read. */
const writeScroll = (view: Window, page: Page): void => {
  const y = Math.round(view.scrollY * 10) / 10;
  if (y === page.last) return;
  page.last = y;
  view.document.documentElement.style.setProperty(SCROLL, String(y));
};

/**
 * A window's record, made when its first element starts. **It listens for resize for as long as any element runs,
 * native ones included**: a page that stops scrolling (content removed, a taller viewport) leaves a native timeline
 * inactive, and re-measuring moves those elements to the cascade tier.
 */
const pageOf = (view: Window): Page => {
  let page = pages.get(view);
  if (!page) {
    const made: Page = { running: new Set(), cascading: new Set(), last: NaN, scrolling: false,
      onScroll: () => writeScroll(view, made), onResize: () => measure(view, made, [...made.running]) };
    view.addEventListener('resize', made.onResize);
    pages.set(view, page = made);
  }
  return page;
};

/**
 * **Measure in one pass: every read, then every write**, so a thousand elements started together force layout once.
 * Each element is opted into the native tier or given its range for the cascade; run again on resize, it moves an
 * element between tiers when the page's answer changes.
 *
 * **The cascade tier follows the WINDOW's scroll**, as the full engine's does by default: an element inside a box the
 * user scrolls (`overflow: auto` or `scroll`) moves with the page, not with the box. An element behind a wrapper that
 * only clips (`hidden`) is exactly right, since only the page moves it.
 */
const measure = (view: Window, page: Page, elements: readonly Element[]): void => {
  const top = view.document.documentElement;
  const native = top.scrollHeight > top.clientHeight && supports(view);
  const cache = new Map<Element, boolean>();
  const height = view.innerHeight;
  const y = view.scrollY;
  const boxes: (DOMRect | null)[] = [];
  for (const element of elements) boxes.push(native && unobstructed(element, view, cache) ? null : element.getBoundingClientRect());
  for (let i = 0; i < elements.length; i++) {
    const element = elements[i]!;
    const box = boxes[i]!;
    if (box === null) {
      element.setAttribute(NATIVE, '');
      page.cascading.delete(element);
      continue;
    }
    element.removeAttribute(NATIVE);
    (element as HTMLElement).style.setProperty(START, String(Math.round(box.top + y - height)));
    (element as HTMLElement).style.setProperty(SIZE, String(Math.round(height + box.height) || 1));
    page.cascading.add(element);
  }
  listen(view, page);
  if (page.cascading.size) writeScroll(view, page);
};

/** Scroll listening follows the cascade tier: on while any element is on it, off once none is. */
const listen = (view: Window, page: Page): void => {
  const want = page.cascading.size > 0;
  if (want === page.scrolling) return;
  page.scrolling = want;
  if (want) view.addEventListener('scroll', page.onScroll, { passive: true });
  else {
    view.removeEventListener('scroll', page.onScroll);
    page.last = NaN;
  }
};

/** The batch, grouped by window: each group measured against its own. */
const flush = (): void => {
  const groups = new Map<Window, Element[]>();
  for (const element of pending.splice(0)) {
    const view = windows.get(element);
    if (!view || !pages.get(view)?.running.has(element)) continue;
    const group = groups.get(view);
    if (group) group.push(element);
    else groups.set(view, [element]);
  }
  for (const [view, elements] of groups) measure(view, pages.get(view)!, elements);
};

const start = (element: Element): void => {
  /** The element's own window, never the global one. */
  const view = element.ownerDocument.defaultView;
  if (!view) return;
  windows.set(element, view);
  pageOf(view).running.add(element);
  if (pending.push(element) === 1) queueMicrotask(flush);
};

const stop = (element: Element): void => {
  element.removeAttribute(NATIVE);
  (element as HTMLElement).style.removeProperty(START);
  (element as HTMLElement).style.removeProperty(SIZE);
  const view = windows.get(element);
  const page = view && pages.get(view);
  windows.delete(element);
  if (!view || !page) return;
  page.running.delete(element);
  page.cascading.delete(element);
  listen(view, page);
  if (!page.running.size) {
    view.removeEventListener('resize', page.onResize);
    pages.delete(view);
  }
};

/** `shape`: bump it whenever the rules `rules` writes change form (see `MotionDriver`). */
const driver: MotionDriver = { kind: 'scroll', shape: 's1', keys: KEYS, accepts, rules, start, stop };

/** **`scroll` — wire it with the host: `wireDirectives([motion, scroll])`.** */
export const scroll = (seams: MotionKernelSeams): void => {
  seams.contribute('motion-driver-scroll', driver);
  (seams.seam('motion') as { started(d: MotionDriver): void } | undefined)?.started(driver);
};
