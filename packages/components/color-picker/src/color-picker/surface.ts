import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-color-picker>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const colorPickerSurface = {
  tag: 'vera-color-picker',
  description: 'A color, typed or picked: your text field, an area, a hue and an alpha slider that write one CSS color into it, and your own swatches.',
  attributes: [
    { name: 'format', description: 'The text that is written: "hex" (default), "rgb" or "oklch".' },
    { name: 'space', description: '"oklch": the area is chroma across and lightness up, and the hue slider is OKLCH\'s. Needs the ./oklch entry in place of the plain one. Read when the field is served.' },
    { name: 'alpha', description: 'Adds the opacity slider. Read when the field is served.' },
    { name: 'saturation-text', description: "The name of the area's first slider: Saturation, or Chroma in OKLCH. Read when the field is served, as the other words." },
    { name: 'brightness-text', description: "The name of the area's second slider: Brightness, or Lightness in OKLCH." },
    { name: 'hue-text', description: "The hue slider's name." },
    { name: 'alpha-text', description: "The opacity slider's name." },
    { name: 'pick-text', description: "The screen button's text." },
    { name: 'data-vera-look', description: '"none" drops the look. What draws the colors stays. Read by the sheet.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'swatches', description: 'Yours, not needed: a group of radio buttons, each with a color as its value. One that is chosen is written as a drag is, and the one of the color there is stays checked.' },
    { name: 'panel', description: 'Made after your own children: all the rest is in it.' },
    { name: 'area', description: 'Saturation across and brightness up, for the pointer; with space="oklch", chroma and lightness.' },
    { name: 'saturation', description: 'A native range, in the area: what goes across it.' },
    { name: 'brightness', description: 'A native range, in the area: what goes up it.' },
    { name: 'thumb', description: 'Where the color lies in the area.' },
    { name: 'hue', description: 'A native range.' },
    { name: 'alpha', description: 'A native range, where alpha is set.' },
    { name: 'swatch', description: 'The color, over a checked ground.' },
    { name: 'pick', description: "The button for a color of the screen, where the engine has EyeDropper." },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-border-control', '--vera-color-picker-color', '--vera-focus', '--vera-radius'],
} as const satisfies ComponentSurface;
