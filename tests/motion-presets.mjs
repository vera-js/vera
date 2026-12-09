/**
 * Motion's ONE preset table, as the objects a classic parse takes: each name's text from the `./presets` module, read
 * with the SOURCE of the shared value reader the runtime inlines (`host/register.ts`; a divergence that only a build
 * makes in that reader would not show here), and given its line from the same module the way the host's compile gives
 * it (`scroll` beside the text, never in it). `scroll` goes before `play` so the object is written in the key order
 * `motion-vocabulary.json` pins, which is what lets `presetObject` stand for that file.
 */
import { load } from './dist.mjs';

const { parseValue } = await import('../packages/shared-utils/src/value-grammar.ts');
const { presets } = await load('motion/presets');

const seams = new Map();
presets({ contribute: (name, value) => seams.set(name, value), seam: (name) => seams.get(name) });
/** @type {Record<string, string>} */
export const presetTexts = seams.get('motion-presets');
/** @type {Record<string, number>} */
export const presetLines = seams.get('motion-preset-lines');

/** The object one preset's text and line stand for (exported so a test can plant a change in the TEXT). */
export const objectOf = (text, line) => {
  const { play, ...rest } = parseValue(text);
  return { ...rest, scroll: `${line}%`, ...(play === undefined ? {} : { play }) };
};

/** The object one preset name stands for, or null for a name the table does not have. */
export const presetObject = (name) =>
  Object.prototype.hasOwnProperty.call(presetTexts, name) ? objectOf(presetTexts[name], presetLines[name]) : null;

/** The table's resolver, for a classic parse's `insert('preset')` chain. */
export const presetResolver = { on: 'preset', fn: presetObject };
