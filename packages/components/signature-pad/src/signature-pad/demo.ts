import type { ComponentDemo } from '@verajs/shared-types';

const FIELD = '<label>Type your full name <input autocomplete="name"></label>';
const BUTTONS = '<button type="button" data-vera-part="undo" hidden>Undo</button> <button type="button" data-vera-part="redo" hidden>Redo</button> <button type="button" data-vera-part="clear" hidden>Clear</button>';
const DRAWN = 'M200 200L500 120L800 200L500 140Z';

/**
 * **<vera-signature-pad>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const signaturePadDemo = {
  ask: 'Sign with a mouse, a finger and a pen. Judge the line: its width, its ends, and whether it keeps up. On a phone, the page must still scroll beside the pad.',
  states: [
    { title: 'Empty', markup: `<vera-signature-pad name="signature">${FIELD}${BUTTONS}</vera-signature-pad>` },
    { title: 'With a drawing, a thick pen of one width', markup: `<vera-signature-pad value="${DRAWN}" pen-width="16" thinning="0">${FIELD}${BUTTONS}</vera-signature-pad>` },
    { title: 'Disabled', markup: `<vera-signature-pad value="${DRAWN}" disabled>${FIELD}${BUTTONS}</vera-signature-pad>` },
    {
      title: 'A drawing required, in its own words, look none',
      markup: `<vera-signature-pad data-vera-look="none" required-drawing required-label="Please draw it" pad-label="Your mark" empty-label="nothing yet" drawn-label="there" cleared-label="Gone" undone-label="One less" redone-label="One more">${FIELD}${BUTTONS}</vera-signature-pad>`,
    },
  ],
} as const satisfies ComponentDemo;
