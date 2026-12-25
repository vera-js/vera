/** **The rules of `kbd.css`**, for the page's own `<kbd data-vera-kbd>` (`./plain`): the look and the words the tag adopts, keyed on what the page writes. */
import { lookedUnder, SHOWN } from '@verajs/components-utils';
import { lookOf } from './sheet.js';
import { AROUND, COMBO, WORDS } from './words.js';

const own = (element: string): string => `:where(${element}${lookedUnder(AROUND)})`;
/**
 * A `<kbd data-vera-kbd>` that says no keys is one key, alone or in a combination, so one a server writes key by key is drawn as the script draws it. The tag's own
 * combination is none.
 */
export const RULES = lookOf(own(COMBO), own(`kbd[data-vera-kbd]:not([data-vera-keys],[data-vera-part="combo"])${SHOWN}`)) + WORDS;
