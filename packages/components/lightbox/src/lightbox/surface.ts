import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-lightbox>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const lightboxSurface = {
  tag: 'vera-lightbox',
  description:
    'Your own links to pictures, opened in a full-screen modal dialog: the browser\'s own swipe between them, pinch, double tap and keys to zoom, the picture said once it has settled, and focus back on the link of the last one seen.',
  attributes: [
    { name: 'label', description: 'The viewer\'s name. Default: Pictures. Read at each opening.' },
    { name: 'count-text', description: 'The count, shown and said. {n} and {count} are filled in, in the page\'s numerals. Default: {n} of {count}.' },
    { name: 'close-text', description: 'The close button\'s text. Default: Close.' },
    { name: 'previous-text', description: 'The previous button\'s text. Default: Previous.' },
    { name: 'next-text', description: 'The next button\'s text. Default: Next.' },
    { name: 'zoom-text', description: 'The zoom button\'s text; it is aria-pressed while zoomed. Default: Zoom.' },
    { name: 'failed-text', description: 'Said in place of a picture that did not load. Default: This picture did not load.' },
    { name: 'failed-link-text', description: 'Its link to the picture. Default: Open it.' },
    { name: 'retry-text', description: 'Its button that loads it again. Default: Try again.' },
    { name: 'data-vera-look', description: '"none" drops the colors and the bar\'s look; the viewer still fills the screen, swipes and zooms. Read by the sheet.' },
  ],
  properties: [{ name: 'index', type: 'number', description: 'Read-only: the picture shown, from 0; -1 while the viewer is closed.' }],
  events: [
    {
      name: 'lightboxchange',
      detail: '{ index: number; count: number }',
      description: 'Bubbling, once the list has settled on another picture. index is from 0. Not fired at the opening.',
    },
    {
      name: 'lightboxaction',
      detail: '{ value: string; index: number; item: HTMLAnchorElement }',
      description: 'Bubbling, at a click on one of the page\'s actions: its value attribute, else its text; the picture shown, from 0; and its link.',
    },
  ],
  methods: [{ name: 'open', description: 'open(index) opens the viewer on a picture, from 0; out of range is the nearest one.' }],
  slots: [],
  parts: [
    { name: 'viewer', description: 'The modal <dialog> the element makes at the first opening.' },
    { name: 'slides', description: 'The list in it, one picture to a slide.' },
    { name: 'bar', description: 'The row of buttons and the count, over the foot of the picture.' },
    { name: 'close', description: 'The button that closes it; Escape does too.' },
    { name: 'previous', description: 'The button to the picture before; hidden with one picture, aria-disabled at the first.' },
    { name: 'next', description: 'The button to the picture after, as previous.' },
    { name: 'zoom', description: 'The button that zooms in and out, aria-pressed while zoomed.' },
    { name: 'actions', description: 'The page\'s own <template> in the element whose contents the bar clones as its actions; it stays as written.' },
    { name: 'action', description: 'Each of the page\'s own actions, cloned into the bar from a <template data-vera-part="actions"> in the element. An <a data-vera-href="picture"> takes the shown picture\'s href.' },
    { name: 'count', description: 'Which picture is shown, of how many; it turns as the list passes halfway.' },
    { name: 'caption', description: 'Under a picture: the text of the <figcaption> of a <figure> its link is in, else the link\'s title. The picture is described by it.' },
    { name: 'failed', description: 'In place of a picture that did not load: the words, a link to it, and a button to try again.' },
  ],
  states: [
    { on: 'zoom', attribute: 'aria-pressed', values: ['true', 'false'] },
    { on: 'previous', attribute: 'aria-disabled', values: ['true', 'false'] },
    { on: 'next', attribute: 'aria-disabled', values: ['true', 'false'] },
  ],
  markup: [
    { on: 'an <a> in actions', name: 'data-vera-href', values: ['picture'], description: "It takes the shown picture's href." },
    { on: 'an action', name: 'aria-disabled', values: ['true'], description: 'The action is off.' },
  ],
  customStates: [],
  tokens: ['--vera-border-control', '--vera-focus', '--vera-lightbox-bg', '--vera-lightbox-fg', '--vera-radius'],
} as const satisfies ComponentSurface;
