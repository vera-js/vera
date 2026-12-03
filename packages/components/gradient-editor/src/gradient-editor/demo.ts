import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-gradient-editor>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const gradientEditorDemo = {
  ask: 'Drag a stop past another and back, drag one off and back, then off and let go. Judge whether the list alone is enough to edit with.',
  states: [
    { title: 'Linear', markup: '<vera-gradient-editor><label>Background <input value="linear-gradient(90deg, #ff0000, #ffcc00 40%, #0000ff80)"></label></vera-gradient-editor>' },
    {
      title: 'Conic with a band and a midpoint, its own words, look none',
      markup:
        '<vera-gradient-editor data-vera-look="none" color-text="Tint {n}" opacity-text="See-through {n}, %" position-text="Place {n} in {unit}" midpoint-text="Half way {n} in {unit}" remove-text="Drop {n}" remove-midpoint-text="Drop half way {n}" add-text="One more" undo-text="Bring back" kind-text="Shape" kinds-text="Line, Circle, Cone, Lines, Circles, Cones" angle-text="Turn in {unit}" across-text="Across" down-text="Down" space-text="Mix in" auto-text="As the browser"><label>Background <input value="conic-gradient(from 45deg in oklch, #ff0000 0deg 90deg, 50%, #0000ff)"></label></vera-gradient-editor>',
    },
    { title: 'Disabled', markup: '<vera-gradient-editor><label>Background <input value="radial-gradient(circle at 20% 30%, #ffffff, #000000)" disabled></label></vera-gradient-editor>' },
    { title: 'Empty', markup: '<vera-gradient-editor><label>Background <input value=""></label></vera-gradient-editor>' },
  ],
} as const satisfies ComponentDemo;
