/** **@vera-components/range's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'range-no-control': () => [
    'holds no <input type="range">, so it has nothing to serve: there is no default render, because a slider the script made would be no slider before the script runs.',
    'Write the slider inside it: <vera-range><label>Volume <input type="range" name="volume"></label></vera-range>.',
  ],
  'range-tag-goes': (markup) => [
    'does nothing that marks on your own <input type="range"> do not, and goes away in the next minor version.',
    `Import '@vera-components/range/plain', link range.css, and write ${markup}. The value text is found by data-vera-value-in="its id"; two sliders stand in a box of yours with data-vera-range-pair, which has the unit and the value text's id.`,
  ],
  'range-wrong-element': (tag) => [`is on a <${tag}> that is no slider.`, 'Write the mark on an <input type="range">.'],
  'range-no-value': (id) => [`has data-vera-value-in="${id}", and nothing in its root has that id, so its value is written nowhere.`, 'Give the element that shows the value that id.'],
  'range-no-name': () => [
    'has an <input type="range"> with no accessible name (its labels, aria-label, aria-labelledby and title give no text), so a screen reader says a number of nothing.',
    'Give it a <label for>, wrap it in a <label>, or write aria-label="Volume" on it.',
  ],
  'range-third-input': () => [
    'holds more than two <input type="range">, and only the first two are served, as the low and the high end of one slider. The others stay as the browser draws them.',
    'Put each slider, of one thumb or of two, in an element of its own.',
  ],
  'range-two-scales': () => [
    'holds two <input type="range"> whose min or max differ, so the same place on the one track is a different number for each thumb.',
    'Give both the same min and max; the thumbs already stop at each other.',
  ],
  'range-live-value': () => [
    'has its value text inside a live region (aria-live, role="status", role="alert", role="log" or <output>), so a screen reader speaks every step twice: the slider already says it.',
    'Move the value text out of it, or write <output aria-live="off">.',
  ],
  'range-value-in-label': () => [
    'has its value text inside a <label>, so the value is part of the name a screen reader says for the slider.',
    'Move the value text out of the <label>, beside it.',
  ],
  'range-value-markup': () => [
    'has a value text that holds elements, and its text replaces them, so the value shown is never an old one.',
    'Keep only text inside it; put an icon or a word beside it.',
  ],
  'range-bad-unit': (unit) => [
    `has a unit Intl.NumberFormat does not know (${String(unit)}), so its value text is a plain number.`,
    'Use a unit name such as "percent", "degree" or "kilometer-per-hour", or remove it.',
  ],
};
