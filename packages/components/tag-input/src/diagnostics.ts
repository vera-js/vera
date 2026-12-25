/** **@vera-components/tag-input's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one namespace),
 * so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'tag-input-tag-goes': () => [
    'does nothing that a mark on your own <fieldset> does not, and goes away in the next minor version.',
    `Import '@vera-components/tag-input/plain', link tag-input.css, and write <fieldset data-vera-tag-input> with no element around it. Its options are data-vera-max, data-vera-separators, data-vera-duplicates and data-vera-required, and its words data-vera-remove-label and the rest.`,
  ],
  'tag-input-no-input': () => [
    'holds no text input, so there is nowhere to type a tag and nothing is served: there is no default render, because a control the script made would be no control before the script runs.',
    'Write it inside: <fieldset data-vera-tag-input><legend>Topics</legend><label>Add a topic <input name="topic"></label></fieldset>.',
  ],
  'tag-input-unnamed': () => [
    'holds a text input with no accessible name (its labels, aria-label, aria-labelledby and title give no text), so a screen reader announces only a text field.',
    'Put the input in a <label> with text.',
  ],
  'tag-input-no-name': () => [
    'has no name to give a new tag (neither its text input nor any of its checkboxes has one), so a tag that is added is not submitted.',
    'Give the text input and every checkbox the same name.',
  ],
};
