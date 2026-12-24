import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-color-picker]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const colorPickerPlainSurface = {
  description: 'Your own box around a text field, as a color picker: an area, a hue and an opacity slider that write one CSS color into the field, and your own swatches.',
  attributes: [
    { name: 'data-vera-color-picker', on: 'an element of yours around the text field', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-format', on: 'the marked box', values: ['hex', 'rgb', 'oklch'], description: 'The text that is written. Without it, hex.' },
    { name: 'data-vera-space', on: 'the marked box', values: ['oklch'], description: "The area is chroma across and lightness up, and the hue slider is OKLCH's. Needs the ./plain-oklch entry in place of ./plain. Read when the field is served. Without it, saturation and brightness." },
    { name: 'data-vera-alpha', on: 'the marked box', description: 'Adds the opacity slider. Read when the field is served. It only has to be there; "false" is as if it were not. Without it, a typed opacity is dropped.' },
    { name: 'data-vera-saturation-text', on: 'the marked box', description: `The name of the area's first slider, read when the field is served, as the other words: any text. Without it, "Saturation", or in OKLCH "Chroma".` },
    { name: 'data-vera-brightness-text', on: 'the marked box', description: `The name of the area's second slider: any text. Without it, "Brightness", or in OKLCH "Lightness".` },
    { name: 'data-vera-hue-text', on: 'the marked box', description: `The hue slider's name: any text. Without it, "Hue".` },
    { name: 'data-vera-alpha-text', on: 'the marked box', description: `The opacity slider's name: any text. Without it, "Opacity".` },
    { name: 'data-vera-pick-text', on: 'the marked box', description: `The screen button's text: any text. Without it, "Pick from the screen".` },
    { name: 'data-vera-look', on: 'the marked box', values: ['none'], description: 'Drops the look, and not what draws the colors. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'adopt', entry: './plain-oklch', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [
    { name: 'swatches', description: 'Yours, not needed: a group of radio buttons, each with a color as its value. One that is chosen is written as a drag is, and the one of the color there is stays checked.' },
    { name: 'panel', description: 'Made after your own children: all the rest is in it.' },
    { name: 'area', description: 'Saturation across and brightness up, for the pointer; with data-vera-space="oklch", chroma and lightness.' },
    { name: 'saturation', description: 'A native range, in the area: what goes across it.' },
    { name: 'brightness', description: 'A native range, in the area: what goes up it.' },
    { name: 'thumb', description: 'Where the color lies in the area.' },
    { name: 'hue', description: 'A native range.' },
    { name: 'alpha', description: 'A native range, where data-vera-alpha is set.' },
    { name: 'swatch', description: 'The color, over a checked ground.' },
    { name: 'pick', description: 'The button for a color of the screen, where the engine has EyeDropper.' },
  ],
  states: [],
  tokens: ['--vera-border-control', '--vera-color-picker-color', '--vera-focus', '--vera-radius'],
} as const satisfies AttributeSurface;
