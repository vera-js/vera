import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-dialog]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const dialogPlainSurface = {
  description: "Your own <dialog>, opened by the platform's buttons or an attribute: named by its heading, the page locked behind it, docked to an edge or beside the page where asked.",
  attributes: [
    { name: 'data-vera-dialog', on: 'a <dialog>', description: 'Marks the dialog. It only has to be there.' },
    { name: 'data-vera-open', on: 'the dialog', description: `The page wants it open, as a modal; a user's close takes it off. It only has to be there; "false" is as if it were not. Without it the dialog is closed, unless a button or showModal() opens it.` },
    { name: 'data-vera-placement', on: 'the dialog', values: ['end', 'start', 'top', 'bottom'], description: 'Docked to that edge. Without it, centered.' },
    { name: 'data-vera-placement-narrow', on: 'the dialog', values: ['end', 'start', 'top', 'bottom', 'center'], description: 'Where it is in a window under 640 pixels wide. Without it, as at every width.' },
    { name: 'data-vera-nonmodal', on: 'the dialog', description: 'Beside the page, which stays in use. It only has to be there; "false" is as if it were not. Without it, a modal.' },
    { name: 'data-vera-dismiss', on: 'the dialog', values: ['ask'], description: 'With ./plain-ask: every way to leave asks the page first. Without it, Escape closes it, and closedby says what else does.' },
    { name: 'data-vera-look', on: 'the dialog', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'adopt', entry: './plain-ask', description: 'The same, with data-vera-dismiss="ask".' },
  ],
  events: [],
  parts: [
    { name: 'handle', description: 'Yours, in a docked one: drags it out over its own edge.' },
    { name: 'title', description: 'Yours: its name, where it has no heading.' },
    { name: 'description', description: 'Yours: its description.' },
  ],
  states: [
    { on: 'a button that opens one beside the page', attribute: 'aria-expanded', values: ['true', 'false'] },
  ],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-bg', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-dialog-backdrop', '--vera-fg', '--vera-focus', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;
