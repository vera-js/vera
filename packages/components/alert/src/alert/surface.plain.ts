import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-alert]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const alertPlainSurface = {
  description: 'Your own element as an alert: its severity said, a close button that asks first, and the words said when it comes.',
  attributes: [
    { name: 'data-vera-alert', on: 'any element', description: 'Marks the alert. It only has to be there.' },
    { name: 'data-vera-variant', on: 'the alert', values: ['neutral', 'info', 'success', 'warning', 'danger'], description: 'The severity. Without it, neutral.' },
    { name: 'data-vera-variant-label', on: 'the alert', description: 'The word that says the severity: any text; empty says none. Without it, Information, Success, Warning or Error.' },
    { name: 'data-vera-say', on: 'the alert', values: ['none', 'polite', 'assertive'], description: 'Whether and how it is said as it comes. Without it, none for one that is in the page at the start, polite for one that comes later.' },
    { name: 'data-vera-motion', on: 'the alert', values: ['none'], description: 'It comes and goes at once. Without it, it moves.' },
    { name: 'data-vera-look', on: 'the alert', values: ['none'], description: 'Drops the look; the severity is still said. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [
    { name: 'beforealertclose', detail: 'null', description: 'Bubbling and cancelable, after a press on the close button and before anything changes. Canceled, the alert stays.' },
    { name: 'alertclose', detail: 'null', description: 'Bubbling, once the alert is hidden. Take it out of your own list here.' },
  ],
  parts: [
    { name: 'title', description: 'Yours: the title, where it is not a heading.' },
    { name: 'close', description: 'Yours: the button that dismisses it.' },
  ],
  states: [],
  tokens: ['--vera-accent', '--vera-alert-accent', '--vera-alert-distance', '--vera-alert-duration', '--vera-alert-easing', '--vera-border', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-success', '--vera-surface', '--vera-warning'],
} as const satisfies AttributeSurface;
