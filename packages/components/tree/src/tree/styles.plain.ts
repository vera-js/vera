/**
 * **The look for the page's own `<ul data-vera-tree>`** (`./plain`): the tag's, with the list as the host itself and `data-vera-selection` for `selection`, and the line a blocked submit writes
 * after it. The script has no part in it.
 */
import { DANGER } from '@verajs/components-utils';
import { CHECKS_LOOK } from './checks-styles.js';
import { LOOK } from './styles.js';

const LIST = ':is(ul,ol)[data-vera-tree]';
const ON = ':not([data-vera-look="none"])';
const TREE = ':where([data-vera-part="tree"])';

export const RULES =
  (LOOK + CHECKS_LOOK)
    .replaceAll(`:where([data-vera-tree]${ON}:dir(rtl)) ${TREE}`, `:where(${LIST}${ON}:dir(rtl))`)
    .replaceAll(`:where([data-vera-tree]${ON}) ${TREE}`, `:where(${LIST}${ON})`)
    .replaceAll(`:where([data-vera-tree][data-vera-guides]${ON}) ${TREE}`, `:where(${LIST}[data-vera-guides]${ON})`)
    .replaceAll(`:where([data-vera-tree][selection="checkbox"]${ON}) ${TREE}`, `:where(${LIST}[data-vera-selection="checkbox"]${ON})`) +
  `:where([data-vera-tree-error]){margin:.5em 0 0;color:${DANGER}}`;
