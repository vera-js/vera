/** **@vera-components/combobox's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'combobox-tag-goes': () => [
    'does nothing that a mark on your own <div> around the field does not, and goes away in the next minor version.',
    `Import '@vera-components/combobox/plain', link combobox.css, and write <div data-vera-combobox> in its place. Its options are data-vera-filter, data-vera-strict, data-vera-auto-highlight, data-vera-complete-inline and data-vera-start-at, its words data-vera-count-label and the rest, and the value of a row of your own is its data-vera-value.`,
  ],
  'combobox-no-input': () => [
    'has no text input inside, so it does nothing.',
    'Write the input to be served: <div data-vera-combobox><label>City <input name="city" list="cities"></label><datalist id="cities">…</datalist></div>. Its type is text, search, url, tel or email.',
  ],
  'combobox-no-name': () => [
    'serves an input with no accessible name, and its list takes the same name.',
    'Put the input in a <label>, or give it a <label for>, an aria-label or an aria-labelledby.',
  ],
  'combobox-no-suggestions': (list) => [
    `has nothing to suggest: ${list}.`,
    'Give the input a list attribute with the id of a <datalist> in the same document or shadow root, or write a <ul data-vera-part="list"> inside the element.',
  ],
  'combobox-in-label': () => [
    'is inside a <label>, so the text of its open list joins the input\'s name.',
    'Put the <label> inside the element, around the input alone, or use <label for>.',
  ],
  'combobox-trigger-no-name': () => [
    'has an open button with no name, so a screen reader says only "button".',
    'Give the button text, or an aria-label such as "Show cities".',
  ],
  'combobox-english-words': (language, names) => [
    `is in a page written in ${language}, and some of what it says is in English.`,
    `Give it ${names} in that language.`,
  ],
};
