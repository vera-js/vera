import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-toast>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const toastSurface = {
  tag: 'vera-toast',
  description:
    "The region for a page's short messages: each element child is a toast, from the server's markup, a framework or toast(). Shown in the top layer without moving in the DOM, said once, timed only while it can be read (and reached, when it asks something), kept until answered when it has an action. A framework's own node is hidden, never removed.",
  attributes: [
    { name: 'label', description: 'The region\'s accessible name. Default "Notifications". Observed.' },
    { name: 'max', description: 'How many timed toasts show at once; the rest wait their turn. Toasts that stay are not counted. Default 3. Observed.' },
    { name: 'duration', description: 'The usual time of a toast with nothing to answer, in milliseconds, or "none" to stay. Default: 80 ms a character, at least 5000. Read when a toast joins or changes.' },
    { name: 'placement', description: 'top-start, top, top-end, bottom-start, bottom or bottom-end (default). Read by the sheet.' },
    { name: 'hotkey', description: 'The key that moves focus to the toasts while one is up. Default "F8"; "none" turns it off. Read at the key.' },
    { name: 'action-hint', description: 'Said after the message of a toast that asks something. Default "Press F8 for actions", with the hotkey\'s own name. Read when a toast shows.' },
    { name: 'close-label', description: 'The name of the close button toast() makes. Default "Close". Read when one is made.' },
    { name: 'failed-label', description: 'What toast() says when its until is rejected with no failed. Default "Something went wrong". Read then.' },
    { name: 'data-vera-look', description: '"none" drops the look and keeps the layout. Read by the sheet.' },
  ],
  properties: [
    { name: 'label', type: 'string | null', description: 'The label attribute.' },
    { name: 'max', type: 'string | null', description: 'The max attribute.' },
  ],
  events: [
    {
      name: 'beforetoastclose',
      detail: "{ reason: 'timeout' | 'close' | 'action' | 'swipe' | 'escape' | 'api' }",
      description: 'On the toast, bubbling and cancelable, before it closes. Canceled, it stays and its time starts again.',
    },
    {
      name: 'toastclose',
      detail: "{ reason: 'timeout' | 'close' | 'action' | 'swipe' | 'escape' | 'api' }",
      description: "On the toast, bubbling, once it has closed. Remove a framework's own toast from its list here.",
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'message', description: 'The text of a toast that toast() made.' },
    { name: 'action', description: 'A button that answers the toast: its click closes it, unless the click is canceled. Yours in your own markup.' },
    { name: 'close', description: 'The close button. Yours in your own markup.' },
  ],
  states: [],
  markup: [
    { on: 'a toast of your own', name: 'data-variant', values: ['neutral', 'success', 'warning', 'danger'], description: "Its color, as the variant option's, which writes it too. Any other word is yours, colored by a rule of yours." },
    { on: 'a toast of your own', name: 'data-duration', description: 'How long it stays, in milliseconds, or none to stay.' },
    { on: 'the element, or anything around it', name: 'data-vera-motion', values: ['none'], description: 'Toasts come and go at once; the look stays.' },
  ],
  customStates: [],
  tokens: [
    '--vera-border',
    '--vera-danger',
    '--vera-fg',
    '--vera-fg-muted',
    '--vera-focus',
    '--vera-hover',
    '--vera-radius',
    '--vera-shadow',
    '--vera-success',
    '--vera-surface',
    '--vera-toast-accent',
    '--vera-toast-distance',
    '--vera-toast-duration',
    '--vera-toast-easing',
    '--vera-warning',
  ],
} as const satisfies ComponentSurface;
