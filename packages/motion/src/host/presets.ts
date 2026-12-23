/**
 * **`presets` — named motions for the lean host**: `data-vd-motion="fade-up"`. Each name is an ordinary motion object,
 * so a preset compiles exactly as its text would, and an author can copy one out and change it. Opt-in: a page that
 * writes its motions out in full never carries this table.
 */
import type { MotionKernelSeams } from '../types.js';
import { pack } from './vocabulary.js';
import { needsKernel } from './kernel.js';

/**
 * **What every reveal shares: played over 0.6 s**, because these are reveals rather than scrubs: crossing the line runs
 * the animation, and crossing back up past it reverses (not `run-once`, which is the opt-out for anyone who wants the
 * latch). Its trigger line is not in the text (see LINES).
 */
const REVEAL = 'play: 0.6';
const FADE = "opacity: '0% 0, 100% 1'";
/**
 * **The overshooting ease the zoom presets use.** Entrances decelerate (`ease-out`: the element arrives and settles); the
 * zooms carry a small back-out overshoot, the pop a scale wants; the slides stay `ease-out`, because 100px of travel
 * overshooting reads as a mistake where 0.8 → 1 of scale reads as life. A preset is a taste decision by design: any of
 * it is overridable per element (`{ preset: 'zoom-in', ease: 'linear' }`).
 */
const BACK = "ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)'";

/** The table. Null-prototype, so a name like `constructor` is no preset rather than a built-in. */
const PRESETS: Readonly<Record<string, string>> = Object.assign(Object.create(null), {
  fade: `{ keyframes: { ${FADE} }, ease: 'ease-out', ${REVEAL} }`,
  'fade-up': `{ keyframes: { ${FADE}, 'translate-y': '0% 40px, 100% 0px' }, ease: 'ease-out', ${REVEAL} }`,
  'fade-down': `{ keyframes: { ${FADE}, 'translate-y': '0% -40px, 100% 0px' }, ease: 'ease-out', ${REVEAL} }`,
  'fade-left': `{ keyframes: { ${FADE}, 'translate-x': '0% 40px, 100% 0px' }, ease: 'ease-out', ${REVEAL} }`,
  'fade-right': `{ keyframes: { ${FADE}, 'translate-x': '0% -40px, 100% 0px' }, ease: 'ease-out', ${REVEAL} }`,
  'zoom-in': `{ keyframes: { ${FADE}, scale: '0% 0.8, 100% 1' }, ${BACK}, ${REVEAL} }`,
  'zoom-out': `{ keyframes: { ${FADE}, scale: '0% 1.2, 100% 1' }, ${BACK}, ${REVEAL} }`,
  'slide-up': `{ keyframes: { 'translate-y': '0% 100px, 100% 0px' }, ease: 'ease-out', ${REVEAL} }`,
  'slide-down': `{ keyframes: { 'translate-y': '0% -100px, 100% 0px' }, ease: 'ease-out', ${REVEAL} }`,
  'blur-in': `{ keyframes: { ${FADE}, blur: '0% 12px, 100% 0px' }, ease: 'ease-out', ${REVEAL} }`,
});

/**
 * **Each name's trigger line, beside its text, not in it**: a reveal plays once the element's top is 85% down the
 * viewport, where it reads as deliberate rather than as something that happened off-screen. **Every preset carries one,
 * and that is the point**: without a line a play fires the instant the element's first pixel clears the bottom of the
 * viewport, so the animation is over before anyone looks at it. A preset that does not work on its own is not a preset.
 * Kept out of the text because every element that names a preset parses that text, and the line in it cost the host's
 * activation measurably (Chromium n1000 against the text without it, headed, 2026-12-08: +5.50% with the line in the
 * text, +0.75% with it here). The host reads a line here only for an element with no `scroll` of its own.
 * tests/motion-host.test.mjs pins every name's line, and every whole preset, to motion-vocabulary.json (the frozen
 * artifact omni vendors).
 */
const LINES: Readonly<Record<string, number>> = Object.assign(Object.create(null),
  Object.fromEntries(Object.keys(PRESETS).map((name) => [name, 85])));

/** **`presets` — wire it with the host: `wireDirectives([motionHost, intersection, presets])`.** */
export const presets = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  seams.contribute('motion-presets', PRESETS);
  seams.contribute('motion-preset-lines', LINES);
  /** The same rows to the scroll driver, for the elements the classic runtime takes (`host/vocabulary.ts`). */
  pack({ rows: [], presets: PRESETS })(seams);
};
