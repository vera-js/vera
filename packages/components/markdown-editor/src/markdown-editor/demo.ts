import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-markdown-editor>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const markdownEditorDemo = {
  ask: 'What the reviewer should judge: the look, the wording, the behavior worth trying.',
  states: [{ title: 'Default', markup: '<vera-markdown-editor></vera-markdown-editor>' }],
} as const satisfies ComponentDemo;
