/** **@vera-components/radio-group's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one namespace),
 * so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'radio-group-tag-goes': () => [
    'does nothing that marks on your own <fieldset> do not, and goes away in the next minor version.',
    `Import '@vera-components/radio-group/plain', link radio-group.css, and write <fieldset data-vera-radio-group> with data-vera-appearance, data-vera-orientation, data-vera-readonly and data-vera-deselect for the attributes without data-vera-.`,
  ],
  'radio-group-no-radios': () => [
    'holds no <fieldset> with an <input type="radio"> in it, so it has nothing to serve: there is no default render, because a control the script made would be no control before the script runs.',
    'Write them: <fieldset data-vera-radio-group><legend>Plan</legend><label><input type="radio" name="plan" value="free"> Free</label></fieldset>.',
  ],
  'radio-group-no-label': () => [
    'holds a <fieldset> with no <legend>, aria-label or aria-labelledby, so a screen reader announces the choices without the question.',
    'Put a <legend> first in the <fieldset>, or give it an aria-label.',
  ],
  'radio-group-names': () => [
    'holds radios that do not all have one same name. A radio with no name is alone: nothing unchecks it, and it is not submitted. Two names are two choices.',
    'Give every radio in it the same name, and put a second choice in a group of its own.',
  ],
  'radio-group-unnamed': () => [
    'holds a radio with no accessible name (its labels, aria-label, aria-labelledby and title give no text), so a screen reader announces only "radio button".',
    'Put text in its <label>.',
  ],
};
