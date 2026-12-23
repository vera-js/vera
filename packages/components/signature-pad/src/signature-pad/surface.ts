import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-signature-pad>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const signaturePadSurface = {
  tag: 'vera-signature-pad',
  description:
    'Your own field for a typed name, with a pad to draw a signature beside it: strokes kept as paths, so a resize, a zoom and a print keep them, with undo, redo and clear.',
  attributes: [
    { name: 'name', description: 'The name the drawing is sent under. Without it the drawing is not sent.' },
    { name: 'value', description: 'The drawing it starts with, and goes back to at a reset: path data from an earlier value.' },
    { name: 'disabled', description: 'Nothing is drawn, undone, redone, cleared or sent. A disabled fieldset around it does the same.' },
    { name: 'pen-width', description: "The pen's width in the pad's units (1000 by 400). Default 8. A change holds from the next stroke." },
    { name: 'thinning', description: 'How much pressure, or speed where there is none, changes the width: 0 not at all. Default 1. A change holds from the next stroke.' },
    { name: 'required-drawing', description: 'The element is invalid until something is drawn, and a blocked submit focuses the text field. Offer another way to sign beside it: a drawing cannot be made from a keyboard.' },
    { name: 'required-label', description: "The message then. Default: Draw your signature." },
    { name: 'pad-label', description: "The pad's name. Default: Signature." },
    { name: 'empty-label', description: "Said after the pad's name while nothing is drawn. Default: empty." },
    { name: 'drawn-label', description: "Said after the pad's name once something is drawn. Default: drawn." },
    { name: 'cleared-label', description: 'Said once when it is cleared. Default: Signature cleared.' },
    { name: 'undone-label', description: 'Said once at an undo. Default: Last stroke removed.' },
    { name: 'redone-label', description: 'Said once at a redo. Default: Stroke put back.' },
    { name: 'data-vera-look', description: '"none" drops the border, corners and surface of the pad; it still draws.' },
  ],
  properties: [
    { name: 'value', type: 'string', description: 'The drawing: the data of one SVG path a stroke, in a box of 1000 by 400, or an empty string. Anything but path letters and numbers is drawn as nothing.' },
    { name: 'name', type: 'string | null', description: 'The name the drawing is sent under. A write sets the attribute, and null or undefined removes it.' },
  ],
  events: [
    { name: 'input', detail: 'none', description: 'Bubbling, from the element, after a stroke, an undo, a redo or a clear. The text field fires its own.' },
    { name: 'change', detail: 'none', description: 'Bubbling, right after input.' },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'undo', description: 'Yours: the button that takes the last stroke off. Write it hidden; the element shows it.' },
    { name: 'redo', description: 'Yours: the button that puts the last stroke undone back. Write it hidden, as undo.' },
    { name: 'clear', description: 'Yours: the button that takes all of them off. Write it hidden, as undo.' },
    { name: 'pad', description: 'The box to draw in, made by the element, before the first of your buttons that is its child.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-border-control', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
