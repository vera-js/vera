/**
 * **The look for the page's own `<ul data-vera-listbox>`** (`./plain`): the tag's, with the list as the host itself, and the line a blocked submit writes after it. The script has no part in it.
 */
import { DANGER } from '@verajs/components-utils';
import { LOOK } from './sheet.js';
import { RULES as WORKS } from './sheet.structure.js';

const LIST = ':is(ul,ol)[data-vera-listbox]';
const ON = ':not([data-vera-look="none"])';

export const RULES =
  LOOK.replaceAll(`:where([data-vera-listbox]${ON}) :where([role="listbox"][data-vera-part="list"]`, `:where(${LIST}${ON}`)
    .replaceAll(`:where([data-vera-listbox][layout="grid"]${ON}) :where([role="listbox"][data-vera-part="list"]`, `:where(${LIST}[data-vera-layout="grid"]${ON}`)
    .replace(':where([data-vera-listbox]:not([data-vera-look="none"],ul,ol)){display:block}', '') + `:where([data-vera-listbox-error]){margin:.5em 0 0;color:${DANGER}}` +
  WORKS;
