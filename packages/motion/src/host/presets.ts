/**
 * **`presets` — named motions for the lean host**: `data-vd-motion="fade-up"`. Each name is an ordinary motion object,
 * so a preset compiles exactly as its text would, and an author can copy one out and change it. Opt-in: a page that
 * writes its motions out in full never carries this table.
 */
import type { MotionKernelSeams } from '../types.js';
import { pack } from './vocabulary.js';

/** What every reveal shares: played over 0.6 s. Its trigger line is not in the text (see LINES). */
const REVEAL = 'play: 0.6';
const FADE = "opacity: '0% 0, 100% 1'";
/** The overshooting ease the zoom presets use. */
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
 * **Each name's trigger line, beside its text, not in it**: classic's own, a reveal plays once the element's top is 85% down
 * the viewport. Kept out of the text because every element that names a preset parses that text, and the line in it cost
 * the host's activation measurably (Chromium n1000, MEASURED: PENDING). The host reads a line here only for an element
 * with no `scroll` of its own. tests/motion-host.test.mjs pins every name's line to classic's preset of the same name.
 */
const LINES: Readonly<Record<string, number>> = Object.assign(Object.create(null),
  Object.fromEntries(Object.keys(PRESETS).map((name) => [name, 85])));

/** **`presets` — wire it with the host: `wireDirectives([motion, transition, presets])`.** */
export const presets = (seams: MotionKernelSeams): void => {
  seams.contribute('motion-presets', PRESETS);
  seams.contribute('motion-preset-lines', LINES);
  /** The same rows to the scroll driver, for the elements the classic runtime takes (`host/vocabulary.ts`). */
  pack({ rows: [], presets: PRESETS })(seams);
};
