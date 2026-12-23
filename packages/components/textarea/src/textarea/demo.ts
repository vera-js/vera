import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-textarea]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const textareaDemo = {
  ask: 'Type a few lines in the one that grows: does it follow without a jump? Is the one with an error clear beside the others?',
  states: [
    { title: 'Default', markup: '<label for="demo-textarea-notes">Notes</label> <textarea id="demo-textarea-notes" rows="3" placeholder="Anything to add?" data-vera-textarea></textarea>' },
    { title: 'Grows with its text', note: 'To eight lines, and then it scrolls', markup: '<textarea aria-label="Message" rows="2" data-vera-textarea data-vera-autosize style="max-block-size:8lh">Dear Ada,</textarea>' },
    { title: 'Small and large', markup: '<textarea aria-label="Small" rows="2" data-vera-textarea="sm">Small</textarea> <textarea aria-label="Large" rows="2" data-vera-textarea="lg">Large</textarea>' },
    { title: 'Invalid, and disabled', markup: '<textarea aria-label="Reason" rows="2" aria-invalid="true" data-vera-textarea>No</textarea> <textarea aria-label="Closed" rows="2" disabled data-vera-textarea>Closed</textarea>' },
    { title: 'Our look dropped', markup: '<textarea aria-label="Unstyled" rows="2" data-vera-textarea data-vera-look="none"></textarea>' },
  ],
} as const satisfies ComponentDemo;
