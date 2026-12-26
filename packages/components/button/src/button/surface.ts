import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-button>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const buttonSurface = {
  tag: 'vera-button',
  description:
    "Styles and enhances the author's own <button> or <a>, which it requires and never moves: a submit button stays the form's native submitter and a link stays a link, before the script runs and after. A look by intent, fill and scale; a pending state that keeps focus and width, refuses a second press and a second submit by every door without ever changing type, and is announced once; a development check of the accessible name.",
  attributes: [
    { name: 'variant', description: 'neutral (default), brand or danger: the intent, through tokens. Observed.' },
    { name: 'appearance', description: 'outlined (default), filled or plain: the fill. Observed.' },
    { name: 'scale', description: 'sm, md or lg: the font size in em; without it the page\'s own size. Observed.' },
    { name: 'shape', description: 'square or circle: equal sides for a control with only an icon, at least 24 CSS px. Such a control still needs a name. Observed.' },
    {
      name: 'pending',
      description:
        'The action is under way: aria-disabled="true" on the control (focus stays), the pending mark shown over the unchanged label, every press and every submit whose submitter is the control refused, and the pending label said once if the wait outlasts ~150 ms. Observed.',
    },
    { name: 'pending-label', description: 'What is said while pending. Default "Loading". Observed.' },
    { name: 'pending-mark', description: '"none" draws no pending mark and leaves the label in sight, for a label that says itself what is under way; the rest of pending stays. Observed.' },
    { name: 'done-label', description: 'Said once when a pending that was announced ends. Default: nothing. Observed.' },
    { name: 'data-vera-look', description: '"none" drops the look (written onto the control). Pending keeps its mark and hides the label under it; pending-mark="none" turns that off. Observed.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [{ name: 'pending', description: 'The aria-hidden pending mark inside the control, there only while pending.' }],
  /** The control is drawn by `data-vera-variant`, `-appearance` and `-shape`, which only copy the element's own attributes: read those. */
  states: [
    { on: 'the control, while pending', attribute: 'aria-disabled', values: ['true'] },
    { on: 'the control, while pending with a pending-label', attribute: 'data-vera-speaks', values: ['(present: a spinner in it says nothing)'] },
  ],
  customStates: [],
  markup: [
    { on: 'your <button>', name: 'aria-pressed', description: '"true" or "false": it is a toggle, which you change. A filled one is soft while off and full while on; any other gets a tint and a full edge while on.' },
    { on: 'your <button role="radio"> or <button role="switch">', name: 'aria-checked', description: '"true" or "false": drawn as aria-pressed is.' },
  ],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-danger', '--vera-fg', '--vera-focus', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
