import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-inline-edit>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const inlineEditSurface = {
  tag: 'vera-inline-edit',
  description:
    'A text field of your own drawn as text until it is hovered or focused: saved on Enter or when it is left, put back with Escape, with a save that can wait for a server.',
  attributes: [
    { name: 'save-on-blur', description: '"false": leaving the element saves nothing. Read then.' },
    { name: 'saving-label', description: 'What is said while a save waits. Default: Saving. Read then.' },
    { name: 'saved-label', description: 'What is said once saved. Default: Saved. Read then.' },
    { name: 'failed-label', description: 'What is said when the promise rejects. Default: Not saved. Read then.' },
  ],
  properties: [],
  events: [
    {
      name: 'inlineeditsave',
      detail: '{ value: string; previous: string; waitUntil: (saved: Promise<unknown>) => void }',
      description: 'Bubbling and cancelable, when a changed and valid value is to be saved. Canceled, the text stays and is not saved. waitUntil counts only during the event.',
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'save', description: 'Yours: a button that saves.' },
    { name: 'cancel', description: 'Yours: a button that puts the last saved value back.' },
  ],
  states: [
    { on: 'vera-inline-edit', attribute: 'data-vera-saving', values: ['(present while a save waits)'] },
    { on: 'vera-inline-edit', attribute: 'data-vera-failed', values: ['(present after a save failed, until the next save or Escape)'] },
    { on: 'the field, while a save is on its way', attribute: 'aria-busy', values: ['true'] },
  ],
  customStates: [],
  tokens: ['--vera-border-control', '--vera-fg', '--vera-focus', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
