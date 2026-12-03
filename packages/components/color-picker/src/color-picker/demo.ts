import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-color-picker>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const colorPickerDemo = {
  ask: 'Drag to gray and back, type a word like teal, and use the arrow keys in the area. Judge whether focus in the area is clear.',
  states: [
    { title: 'Hex', markup: '<vera-color-picker><label>Color <input value="#3366ff"></label></vera-color-picker>' },
    {
      title: 'OKLCH with opacity, its own words, look none',
      markup:
        '<vera-color-picker format="oklch" alpha data-vera-look="none" saturation-text="Strength" brightness-text="Light" hue-text="Tint" alpha-text="Cover" pick-text="From the screen"><label>Color <input value="#33aa6680"></label></vera-color-picker>',
    },
    { title: 'Disabled', markup: '<vera-color-picker><label>Color <input value="teal" disabled></label></vera-color-picker>' },
  ],
  interactive: [{ part: 'pick', how: 'Open the page in Chromium: the button is there only where the engine has EyeDropper.' }],
} as const satisfies ComponentDemo;
