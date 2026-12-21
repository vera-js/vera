import type { PropertyDef, WirableTree } from './types.js';
/**
 * Paint — color, gradients and shadows for the motion object.
 *
 * A vocabulary module: it carries its own validator and its own write path,
 * so the runtime never learns what a color is. Nothing here is
 * interpolated. Each authored value gets a slot, the ordinary numeric curve
 * steps between slots, and the value is written as a string — **CSS
 * transitions do the animating**, which is what they are for and what this
 * pack already sets up for `inertia`.
 *
 * There is no CSS parser here, deliberately. `CSS.supports(property, value)`
 * asks the engine whether it would accept the declaration, which is both
 * smaller and more correct than anything hand-written.
 *
 * Not wireable on a page today: directives' motion pack that carried it is retired (2026-12-05), and it
 * returns as a lean motion module. Until then the rows live in motion's own internal entry.
 */

/** What a GUI panel tells an author to wire to make these keys work: nothing yet, and it says so. */
const FROM = 'not wireable yet (returns as a lean motion module)';

/** Longer than any real color, gradient or shadow. */
const MAX_LENGTH = 400;

const define = (key: string, cssProperty: string): PropertyDef => ({
  key,
  from: FROM,
  category: 'paint',
  cssProperty,
  defaultUnit: '',
  units: [''],
  initial: 0,

  parseText(raw) {
    const value = raw.trim();
    if (value === '' || value.length > MAX_LENGTH) return null;

    /**
     * No `url()` — and none of its cousins. Everything else here is inert,
     * but an image reference is a *request*. The cousins are the finding:
     * `image-set("https://…" 1x)` takes bare string URLs, passes
     * `CSS.supports('background', …)`, and **fetches in all three engines**
     * with no `url(` anywhere in the value — measured. So the refusal names
     * the whole image-sourcing family: `image-set()` (and its `-webkit-`
     * alias, caught by substring), `image()`, `cross-fade()`, `element()`.
     * `paint()` stays allowed: a worklet the page registered is the page's
     * own code. The vocabulary this module documents — colors, gradients,
     * shadows — names none of these, so nothing legitimate is refused.
     * `src()` is listed before any engine ships it: it is css-values-4's
     * other URL function, and `CSS.supports` refused it as a background in
     * Chromium 159, Firefox 159 and WebKit 27.2 (2026-11-28), so an engine
     * that adds it later would otherwise reopen this silently.
     */
    /* A deliberate twin of `refusesUrl` (the lean host's), kept in this landed form so the full engine's raced bytes
       stay as they are; tests/motion-host-twins.test.mjs holds both to one corpus. This moves onto `refusesUrl` when
       paint is ported as a lean module. */
    if (/url\(|src\(|image-set\(|image\(|cross-fade\(|element\(/i.test(value)) return null;

    /**
     * No backslash at all. The name test above reads the AUTHORED text, but CSS decodes an escape
     * inside a function name before it parses: `u\72l(x.png)` and `\75 rl(x.png)` both spell
     * `url(x.png)`, slip past every name, and pass `CSS.supports`. On the server, where there is no
     * `CSS.supports`, both reached the emitted sheet verbatim (measured under jsdom on 2026-11-28).
     * Refusing the escape character closes every spelling at once. No color, gradient or shadow
     * needs a backslash, so nothing this module documents is refused.
     */
    if (value.includes('\\')) return null;

    /** The engine is the parser. Also refuses `red; position: fixed`. */
    if (typeof CSS !== 'undefined' && CSS.supports && !CSS.supports(cssProperty, value)) {
      return null;
    }

    /**
     * The validated TEXT is the value now (8c). The slot table this returned indices into —
     * with its MAX_VALUES cap, its can-never-reclaim lifetime rule and its two diagnostics —
     * existed because numeric curves could not carry a string. Generated keyframes can:
     * `0% { background: red } 100% { background: blue }`, and the browser blends in its own
     * color-space rules, which is what an author writing that value meant. Deduplication is
     * the content hash's job, like every other rule.
     */
    return value;
  },
});

/** The vocabulary rows — `wireDirectives([motionHost, paint])` registers them. The `forget` hook the
 *  slot table needed is gone with the table: text keyframes hold nothing page-wide to reclaim. */
export const paintRows: WirableTree = [
  define('background', 'background'),
  define('color', 'color'),
  define('border-color', 'border-color'),
  define('shadow', 'box-shadow'),
  define('text-shadow', 'text-shadow'),
];
