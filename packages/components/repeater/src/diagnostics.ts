/** **@vera-components/repeater's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'repeater-no-rows': () => [
    'holds no list of rows, so it does nothing.',
    'Write a <ul> or <ol> as its child, each <li> a row, or mark another box data-vera-part="rows".',
  ],
  'repeater-no-template': () => [
    'has an add button and no <template>, so the button does nothing.',
    'Write one as its child, with one row in it: <template><li>…</li></template>.',
  ],
  'repeater-no-body': () => [
    'has a fold button and nothing to fold, so the button does nothing.',
    'Mark the part of the row it hides, beside the button and not around it: <div data-vera-part="body">.',
  ],
  'repeater-flat-box': () => [
    'has a checkbox or radio with a name ending in [] beside other fields: an unchecked one sends nothing, so the later rows no longer line up.',
    'Give the names an index, items[0][gift], and the element name="items": it counts them.',
  ],
};
