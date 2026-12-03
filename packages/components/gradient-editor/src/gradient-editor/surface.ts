import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-gradient-editor>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const gradientEditorSurface = {
  tag: 'vera-gradient-editor',
  description: 'A CSS gradient, typed or edited: your text field, with a list of its stops and a bar to drag them on.',
  attributes: [
    { name: 'color-text', description: 'The name of a color, {n} its stop. Read when it is drawn, as the other words with {n} or {unit}.' },
    { name: 'opacity-text', description: 'The name of an opacity, {n} its stop, in percent.' },
    { name: 'position-text', description: 'The name of a position, {n} its stop, {unit} what it counts in.' },
    { name: 'midpoint-text', description: "The name of a midpoint's position, {n} and {unit}." },
    { name: 'remove-text', description: "The name of a stop's remove button, {n}." },
    { name: 'remove-midpoint-text', description: "The name of a midpoint's remove button, {n}." },
    { name: 'add-text', description: "The add button's text. Read when the field is served, as the words below." },
    { name: 'undo-text', description: 'The text of the button that brings the removed one back.' },
    { name: 'kind-text', description: "The name of the gradient's type." },
    { name: 'kinds-text', description: 'The six types, with commas between: linear, radial, conic, and the same repeating.' },
    { name: 'angle-text', description: "The angle's name, {unit}. Read when it is drawn." },
    { name: 'across-text', description: "The name of the center's place across." },
    { name: 'down-text', description: "The name of the center's place down." },
    { name: 'space-text', description: 'The name of the color space it is blended in.' },
    { name: 'auto-text', description: 'The text of the space where none is given.' },
    { name: 'data-vera-look', description: '"none" drops the look. What draws the colors stays. Read by the sheet.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'panel', description: 'A <fieldset> made after your own children: all the rest is in it.' },
    { name: 'preview', description: 'The gradient, over a checked ground.' },
    { name: 'bar', description: 'The stops along a straight bar, for the pointer alone.' },
    { name: 'handle', description: 'One position on the bar. data-midpoint where it is one, data-held while it is dragged.' },
    { name: 'stops', description: 'The list that is the editor.' },
    { name: 'stop', description: 'A row of it. data-midpoint where it is one.' },
    { name: 'color', description: "A stop's color: a native color input where that holds it, else its text." },
    { name: 'opacity', description: 'A number, 0 to 100, beside a color the native input holds: written into the color as #rrggbbaa.' },
    { name: 'position', description: 'A position, in the unit it was typed in. Two for a band.' },
    { name: 'remove', description: "A row's button." },
    { name: 'add', description: 'Adds a stop in the widest stretch. In an empty field it starts a gradient.' },
    { name: 'undo', description: 'Shown after a removal, until the text changes.' },
    { name: 'options', description: 'Around the rest.' },
    { name: 'kind', description: 'A native select.' },
    { name: 'angle', description: 'A number, for linear and conic.' },
    { name: 'dial', description: 'The angle, for the pointer alone. Shift goes by 15 degrees.' },
    { name: 'across', description: "A number, for radial and conic: the center's." },
    { name: 'down', description: 'The same, down.' },
    { name: 'space', description: 'A native select.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-border', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
