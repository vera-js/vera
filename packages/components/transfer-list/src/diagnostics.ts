/** **@vera-components/transfer-list's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'transfer-list-no-list': () => [
    'has no <ul> or <ol> marked data-vera-part="chosen", so a ticked row has nowhere to go.',
    'Write the second list, empty: <vera-sortable-list><ul data-vera-part="chosen"></ul></vera-sortable-list>.',
  ],
  'transfer-list-no-rows': () => [
    'has no checkbox in an <li> outside its chosen list, so nothing can be chosen.',
    'Write each choice as <li><label><input type="checkbox" name="cols" value="size"> Size</label></li>.',
  ],
  'transfer-list-entry': () => [
    'has a <template data-vera-part="entry"> whose first element is no <li>, so the default entry is used.',
    'Put one <li> in the template, with data-vera-part="label" where the name goes.',
  ],
};
