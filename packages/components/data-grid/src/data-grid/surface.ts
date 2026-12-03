import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-data-grid>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const dataGridSurface = {
  tag: 'vera-data-grid',
  description: 'Your own table, its cells gone through by the arrow keys with one tab stop, and edited in a field laid over the cell.',
  attributes: [],
  properties: [],
  events: [
    {
      name: 'beforecelledit',
      detail: '{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string }',
      description: 'Bubbling and cancelable, as a cell is to be opened. Canceled, it stays closed.',
    },
    {
      name: 'celledit',
      detail: '{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string }',
      description: 'Bubbling, once a changed and valid value is kept. The page writes it.',
    },
    {
      name: 'celleditcancel',
      detail: "{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string; reason: 'removed' | 'left' | 'disconnected' }",
      description: 'Bubbling, when a changed value is not kept, other than by Escape.',
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'editor', description: 'The box over the open cell. On a <template> of yours in a header: the field of that column.' },
    { name: 'message', description: 'What is wrong with the value, under the field.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-accent', '--vera-danger', '--vera-fg', '--vera-focus', '--vera-surface'],
} as const satisfies ComponentSurface;
