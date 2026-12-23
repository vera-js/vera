import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-carousel>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const carouselSurface = {
  tag: 'vera-carousel',
  description:
    'Your own list of slides on native scroll snap, with your previous and next buttons: pages worked out from where it can stop, the change said once it has settled, a timer that turns them if you give a pause button, and nothing cloned or moved.',
  attributes: [
    { name: 'rewind', description: 'Next at the end goes to the start, and previous at the start to the end. Without it the button at an end is aria-disabled. Observed.' },
    {
      name: 'autoplay',
      description:
        'Turns the page by itself, every so many milliseconds: 5000 with no number, 3000 at the least. Only with a pause part, and never under reduced motion. It waits while the pointer or the focus is in it, the page is hidden or it is out of sight, and stops for good once the user moves it or presses pause. Observed.',
    },
    { name: 'page-label', description: 'What a page is called, on its button and when it is said. {n} and {count} are filled in. Default: Page {n} of {count}. Observed.' },
    { name: 'data-vera-look', description: '"none" drops the look of the page dots; the list still scrolls and snaps. Read by the sheet.' },
  ],
  properties: [],
  events: [
    {
      name: 'carouselchange',
      detail: "{ index: number; pages: number; reason: 'button' | 'scroll' | 'script' | 'autoplay' }",
      description: 'Bubbling, once the scroll has settled on another page. index is from 0. Not fired for a change of size or of the slides.',
    },
  ],
  methods: [{ name: 'goTo', description: 'goTo(index) scrolls to a page, from 0; out of range is the nearest one.' }],
  slots: [],
  parts: [
    { name: 'slides', description: 'Yours, where the slides are not in a list that is a child of the element.' },
    { name: 'previous', description: 'Yours: the button to the page before. Write it hidden; it is shown while there is more than one page.' },
    { name: 'next', description: 'Yours: the button to the page after, as previous.' },
    { name: 'pause', description: 'Yours, and needed for autoplay: the button that stops it and starts it again, its state in aria-pressed. Write it hidden, before the slides; it is shown while there is something to pause.' },
    { name: 'pages', description: 'Yours, and empty: a button for each page is put in it.' },
    { name: 'page', description: 'A button in pages.' },
  ],
  states: [
    { on: 'previous', attribute: 'aria-disabled', values: ['true'] },
    { on: 'next', attribute: 'aria-disabled', values: ['true'] },
    { on: 'page', attribute: 'aria-current', values: ['true'] },
    { on: 'pause', attribute: 'aria-pressed', values: ['true', 'false'] },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border-control', '--vera-carousel-gap', '--vera-carousel-slide', '--vera-focus'],
} as const satisfies ComponentSurface;
