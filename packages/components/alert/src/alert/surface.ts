import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-alert>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const alertSurface = {
  tag: 'vera-alert',
  description:
    "A message that sits in the page: the author's own heading, text and buttons, wired in place. Its severity is said in words as well as color. Served with the page it is silent; added later it is said once. Dismissed cancelably, with focus moved on, and hidden, never removed.",
  attributes: [
    { name: 'variant', description: 'neutral (default), info, success, warning or danger. Observed.' },
    { name: 'variant-label', description: 'The word that says the severity, for another language or another meaning; empty says none. Default: Information, Success, Warning or Error. Observed.' },
    { name: 'announce', description: 'polite, assertive or none: whether it is said when it appears. Default: none when it was served with the page, polite when it was added later or shown again. Read then.' },
    { name: 'data-vera-look', description: '"none" drops the look; the severity is still said. Read by the sheet.' },
  ],
  properties: [
    { name: 'variant', type: 'string | null', description: 'The variant attribute.' },
    { name: 'variantLabel', type: 'string | null', description: 'The variant-label attribute.' },
  ],
  events: [
    { name: 'beforealertclose', detail: 'null', description: 'Bubbling and cancelable, after a press on the close button and before anything changes. Canceled, the alert stays.' },
    { name: 'alertclose', detail: 'null', description: 'Bubbling, once the alert is hidden. Take it out of your own list here.' },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'title', description: 'Yours: the title, where it is not a heading element.' },
    { name: 'close', description: 'Yours: the button that dismisses the alert.' },
  ],
  states: [],
  markup: [
    { on: 'the element, or anything around it', name: 'data-vera-motion', values: ['none'], description: 'It comes and goes at once; the look stays.' },
  ],
  customStates: [],
  tokens: [
    '--vera-accent',
    '--vera-alert-accent',
    '--vera-alert-distance',
    '--vera-alert-duration',
    '--vera-alert-easing',
    '--vera-border',
    '--vera-danger',
    '--vera-fg',
    '--vera-fg-muted',
    '--vera-focus',
    '--vera-hover',
    '--vera-radius',
    '--vera-success',
    '--vera-surface',
    '--vera-warning',
  ],
} as const satisfies ComponentSurface;
