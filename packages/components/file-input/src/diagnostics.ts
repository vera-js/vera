/** **@vera-components/file-input's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one namespace),
 * so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'file-input-tag-goes': () => [
    'does nothing that a mark on your own <div> around the input does not, and goes away in the next minor version.',
    `Import '@vera-components/file-input/plain', link file-input.css, and write <div data-vera-file-input> in its place. Its options are data-vera-max-size, data-vera-max-files, data-vera-append and data-vera-previews, and its words data-vera-remove-label and the rest.`,
  ],
  'file-input-no-input': () => [
    'holds no <input type="file">, so it has nothing to serve: there is no default render, because a control the script made would be no control before the script runs.',
    'Write it inside: <div data-vera-file-input><label>Photos <input type="file" name="photos" multiple></label></div>.',
  ],
  'file-input-unnamed': () => [
    'holds a file input with no accessible name (its labels, aria-label, aria-labelledby and title give no text), so a screen reader announces only a file button.',
    'Put the input in a <label> with text.',
  ],
  'file-input-bad-size': (value) => [
    `has the largest size ${value}, which is not a size, so no size is checked.`,
    'Write a number of bytes, or a number with kB, MB or GB: data-vera-max-size="5MB", or max-size on the tag.',
  ],
};
