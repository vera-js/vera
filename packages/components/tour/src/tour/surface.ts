import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-tour>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const tourSurface = {
  tag: 'vera-tour',
  description: 'Step by step notes about the parts of a page: your own list of steps, each shown beside what it is about, with the page still usable.',
  attributes: [
    { name: 'placement', description: 'The side of the target a step goes on: "bottom" (default), "top", "start" or "end". data-placement on a step wins.' },
    { name: 'count-message', description: 'The count, with {number} and {count}.' },
    { name: 'about-message', description: 'Said with a step, with {name}: what it is about.' },
    { name: 'previous-text', description: "The back button's text, in the panel that is made." },
    { name: 'next-text', description: "The next button's text, as previous-text." },
    { name: 'done-text', description: "The last step's button's text, as previous-text." },
    { name: 'close-text', description: "The close button's text, as previous-text." },
    { name: 'data-vera-look', description: '"none" drops the panel\'s look. Read by the sheet.' },
  ],
  properties: [],
  events: [
    { name: 'beforetourstep', detail: '{ index: number; step: HTMLElement }', description: 'Bubbling, cancelable, before a step is shown: the moment to show its target.' },
    { name: 'tourstep', detail: '{ index: number; step: HTMLElement }', description: 'Bubbling, once it is shown.' },
    { name: 'tourend', detail: "{ reason: 'done' | 'close' | 'escape' | 'script'; index: number }", description: 'Bubbling, once it has ended, at the step shown last.' },
  ],
  methods: [
    { name: 'start', description: 'start(index = 0) starts there, or goes there while running. False where there is no such step or the page refused it.' },
    { name: 'end', description: 'end() ends it.' },
  ],
  slots: [],
  parts: [
    { name: 'steps', description: 'Yours, where the steps are not the first list in the element.' },
    { name: 'target', description: "Yours, in a step: the link to what it is about. The panel does not show it." },
    { name: 'start', description: 'Yours: the button that starts it. Write it hidden.' },
    { name: 'panel', description: 'Yours, as a child of the element and written hidden, or made while it runs: the box a step is shown in.' },
    { name: 'count', description: 'In the panel: which step of how many.' },
    { name: 'step', description: "In the panel: where the step's own nodes are while it is shown." },
    { name: 'previous', description: 'In the panel: the button one step back, hidden at the first.' },
    { name: 'next', description: 'In the panel: the button one step on, hidden at the last.' },
    { name: 'done', description: 'In the panel: the button that ends it, shown at the last.' },
    { name: 'close', description: 'In the panel: the button that ends it at any step.' },
  ],
  states: [
    { on: 'what the step on show is about, anywhere in the page', attribute: 'data-vera-tour-target', values: [''] },
  ],
  markup: [
    { on: 'a step', name: 'data-stay-in', description: 'Focus goes in what the step is about, not to its heading.' },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-fg', '--vera-focus', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;
