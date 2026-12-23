import type { ComponentDemo } from '@verajs/shared-types';

const swatch = (name: string, color: string): string =>
  `<label><input type="radio" name="demo-swatch" value="${color}"> <span style="display:inline-block;width:1em;height:1em;background:${color}"></span> ${name}</label> `;

/**
 * **<vera-color-picker>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const colorPickerDemo = {
  ask: 'Drag to gray and back, type a word like teal, and use the arrow keys in the area and among the swatches. Judge whether focus in the area is clear.',
  states: [
    { title: 'Hex', markup: '<vera-color-picker><label>Color <input value="#3366ff"></label></vera-color-picker>' },
    {
      title: 'OKLCH with opacity, its own words, look none',
      markup:
        '<vera-color-picker format="oklch" alpha data-vera-look="none" saturation-text="Strength" brightness-text="Light" hue-text="Tint" alpha-text="Cover" pick-text="From the screen"><label>Color <input value="#33aa6680"></label></vera-color-picker>',
    },
    {
      title: 'Swatches of the page',
      markup: `<vera-color-picker><label>Color <input value="#e11d48"></label><fieldset data-vera-part="swatches"><legend>Brand colors</legend>${swatch('Rose', '#e11d48')}${swatch('Sea', '#0d9488')}${swatch('Ink', '#1e293b')}</fieldset></vera-color-picker>`,
    },
    {
      title: 'An OKLCH area: a page that imports the ./oklch entry has it; this one has the plain entry, and development says so',
      markup: '<vera-color-picker space="oklch"><label>Color <input value="#3366ff"></label></vera-color-picker>',
    },
    { title: 'Disabled', markup: '<vera-color-picker><label>Color <input value="teal" disabled></label></vera-color-picker>' },
  ],
  interactive: [{ part: 'pick', how: 'Open the page in Chromium: the button is there only where the engine has EyeDropper.' }],
} as const satisfies ComponentDemo;
