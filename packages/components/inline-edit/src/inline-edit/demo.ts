import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-inline-edit>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const inlineEditDemo = {
  ask: 'Judge whether the text says at rest that it can be edited, and that nothing moves on hover or focus. Type and press Escape, then type and press Enter.',
  states: [
    { title: 'Default', markup: '<vera-inline-edit><input aria-label="Title" value="Quarterly report"></vera-inline-edit>' },
    { title: 'In a heading', markup: '<h2><vera-inline-edit><input aria-label="Page title" value="Quarterly report"></vera-inline-edit></h2>' },
    { title: 'A textarea', markup: '<vera-inline-edit><textarea aria-label="Notes">Two lines\nof notes</textarea></vera-inline-edit>' },
    {
      title: 'Saved by its button only, with its own words',
      markup:
        '<vera-inline-edit save-on-blur="false" saving-label="Renaming" saved-label="Renamed" failed-label="Not renamed"><input aria-label="File name" value="report.pdf"> <button type="button" data-vera-part="save">Save</button> <button type="button" data-vera-part="cancel">Cancel</button></vera-inline-edit>',
    },
    { title: 'Look none', markup: '<vera-inline-edit><input data-vera-look="none" aria-label="Unstyled" value="Unstyled"></vera-inline-edit>' },
  ],
} as const satisfies ComponentDemo;
