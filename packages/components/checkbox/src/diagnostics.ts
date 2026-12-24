/** **@vera-components/checkbox's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes, for both tags (the subject printed before each message names which). `defined-twice` is
 * shared-utils' (one text for every component, one code in one namespace), so it is never repeated here: two packages
 * that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'checkbox-no-control': () => [
    'holds no <input type="checkbox">, so it has nothing to serve: there is no default render, because a control the script made would be no control before the script runs.',
    'Write the input inside it: <vera-checkbox><label><input type="checkbox" name="…"> Label</label></vera-checkbox>.',
  ],
  'checkbox-tag-goes': (markup) => [
    'does nothing that your own input cannot do with a mark on it, and goes away in the next minor version.',
    `Link '@vera-components/checkbox/checkbox.css', import '@vera-components/checkbox/plain' for a mixed box, and write ${markup}.`,
  ],
  'checkbox-no-name': () => [
    'has no accessible name on its input (its labels, aria-label, aria-labelledby and title give no text), so a screen reader announces only "checkbox".',
    'Put text in its <label>, give it a <label for>, or wrap it in <vera-field> with a <label>.',
  ],
  'checkbox-wrong-element': (tag) => [
    `is on a <${tag}> that is no checkbox, so it can be neither checked nor sent with a form.`,
    'Write the mark on an <input type="checkbox">.',
  ],
};
