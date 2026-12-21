/**
 * **The page the scroll driver's node suites run on**: jsdom, the directives kernel, the lean host and the scroll driver
 * (`@verajs/motion/kinetics`, the classic runtime behind the host's driver seam), wired once.
 *
 * The retired September motion pack's suites ran against the directives engine, whose `rejections(el)` registry held
 * each element's refusals. The kernel has no registry: the driver reports on the console, in classic's own words, so
 * `rejections(el)` here is the console lines printed while `el` was added, each read back to its code. Every element is
 * added by `at()` alone, so the lines are its own.
 */
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { routed, toKinetics } from './motion-kinetics-route.mjs';

export { routed };

const dom = new JSDOM('<!doctype html><head></head><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'HTMLCanvasElement', 'KeyboardEvent', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'MutationObserver', 'CSSStyleSheet', 'getComputedStyle']) {
  globalThis[k] = dom.window[k];
}
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

export { dom };
export const doc = dom.window.document;

/**
 * A motion line's code, in either build. Classic's production line starts `[vera] code: …` and may END with its
 * arguments in parentheses, so it is read first; the coded production line ends `…/e/code`; development ends
 * `… (code)`. A development line starts `[vera] motion: …`, which the first form cannot match (no hyphen in `motion`).
 */
export const codeOf = (line) =>
  /^\[vera\] ([a-z]+-[a-z0-9-]+):/.exec(line)?.[1] ?? /\/e\/([a-z0-9-]+)$/.exec(line)?.[1] ??
  /\(([a-z][a-z0-9-]*)\)$/.exec(line)?.[1] ?? null;

/** Every console line printed while `fn` ran, and `fn`'s answer. */
export const capture = async (fn) => {
  const lines = [];
  const warn = console.warn;
  console.warn = (...args) => lines.push(args.map(String).join(' ').replace(/^%s /, ''));
  try {
    return { value: await fn(), lines };
  } finally {
    console.warn = warn;
  }
};

const kernel = await load('directives/core');
const { motionHost } = await load('motion/host');
const scrollModule = await load('motion/kinetics');
const { kinetics } = scrollModule;
/** The scroll bundle's own exports: `wireFunctions` reaches the function registry THIS bundle carries. */
export { scrollModule };
export const { wireDirectives } = kernel;

/**
 * **Every scrub to kinetics** (`motion-kinetics-route.mjs`). A page reaches kinetics through a key its CSS driver cannot play (`MotionDriver.needs`);
 * these suites read kinetics' runtime on the values they always used, so they wire a scroll and a pointer driver that
 * play nothing themselves and name a key on every value: the host hands each element to kinetics whole, through the
 * same seam a page uses. `routed` counts the hand-offs, so a suite cannot pass by never reaching kinetics.
 */
/** Lines the wiring itself printed (none, on a clean wiring). */
export const wiring = (await capture(() => wireDirectives([motionHost, kinetics, toKinetics]))).lines;

/** The kernel walks added nodes on a microtask; the driver's first paint is another. */
export const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

const seen = new WeakMap();

/** `el`'s refusals: the codes of the lines printed while it was added. */
export const rejections = (el) => (seen.get(el) ?? []).map((line) => ({ code: codeOf(line), line }));

/**
 * Add one element with `attr` as its motion value, at document position `top` against jsdom's fixed 768px viewport
 * (jsdom does no layout, so position is what `offsetTop` says), and wait for it to start.
 */
export const at = async (attr, top = 100, height = 200) => {
  return (await mount(`<div data-vd-motion="${attr.replace(/"/g, '&quot;')}"></div>`, top, height)).firstElementChild;
};

/**
 * Add `markup` in a wrapper, each motion element at document position `top`, and wait for them to start. Every console
 * line printed meanwhile is recorded as the refusals of each element in it (a markup with one motion element gives
 * that element exactly its own lines).
 */
export const mount = async (markup, top = 300, height = 200) => {
  const host = doc.createElement('div');
  host.innerHTML = markup;
  const els = [...host.querySelectorAll('[data-vd-motion]')];
  for (const el of els) {
    Object.defineProperty(el, 'offsetTop', { value: top, configurable: true });
    Object.defineProperty(el, 'offsetHeight', { value: height, configurable: true });
  }
  const { lines } = await capture(async () => {
    doc.body.appendChild(host);
    await settled();
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
  for (const el of els) seen.set(el, lines);
  host.lines = lines;
  return host;
};

/** Every rule the classic runtime has delivered: its adopted sheets and its `<style data-vm-sheet="motion">` fallback. */
export const sheetText = () => {
  const adopted = [...doc.adoptedStyleSheets ?? []].flatMap((sheet) => [...sheet.cssRules].map((r) => r.cssText));
  const fallback = [...doc.querySelectorAll('style[data-vm-sheet="motion"]')].map((n) => n.textContent);
  return [...adopted, ...fallback].join('\n');
};

/** The progress variable a cascade-tier element is seeked by. */
export const progressOf = (el) => Number(el.style.getPropertyValue('--vm-p'));
