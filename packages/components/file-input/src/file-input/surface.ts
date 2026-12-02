import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-file-input>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const fileInputSurface = {
  tag: 'vera-file-input',
  description:
    'Your own <input type=file>, wired in place as a drop zone: a list of the chosen files with their sizes, remove one, image previews, and type, size and count limits checked through the platform\'s own validity.',
  attributes: [
    { name: 'max-size', description: 'The most one file may weigh: bytes, or a number with kB, MB or GB (a thousand apart).' },
    { name: 'max-files', description: 'The most files there may be.' },
    { name: 'append', description: 'With a multiple input: a pick or a drop joins what is chosen. Absent: it replaces it.' },
    { name: 'previews', description: 'An image of each image file.' },
    { name: 'list-label', description: 'The name of the list the element makes. Default "Chosen files".' },
    { name: 'remove-label', description: 'A remove button\'s name; {name}. Default "Remove {name}".' },
    { name: 'chosen-message', description: 'Announced after a pick or a drop; {count}, with -one, -few, -other… by the language. Default "{count} files chosen".' },
    { name: 'removed-message', description: 'Announced after a removal; {name}. Default "{name} removed".' },
    { name: 'type-message', description: 'A file accept does not name; {name}. Default "{name} is not an accepted type".' },
    { name: 'size-message', description: 'A file over max-size; {name}, {max}. Default "{name} is larger than {max}".' },
    { name: 'max-files-message', description: 'More than max-files; {max}. Default "Too many files: the most is {max}".' },
    { name: 'one-message', description: 'Several files dropped where one is taken. Default "Only one file can be chosen".' },
    { name: 'folder-message', description: 'A folder dropped with no webkitdirectory on the input. Default "A folder cannot be dropped here".' },
    { name: 'unread-message', description: 'A dropped folder that could not be read. Default "The folder could not be read".' },
    { name: 'data-vera-look', description: '"none" on the host: no look at all, and the behavior stays.' },
  ],
  properties: [],
  events: [
    { name: 'beforefileinputdrop', detail: '{ files: File[] }', description: 'Before a drop is taken, bubbling and cancelable.' },
    { name: 'beforefileinputremove', detail: '{ file: File, row: HTMLLIElement }', description: 'Before a remove button takes a file out, bubbling and cancelable.' },
    {
      name: 'fileinputchange',
      detail: "{ added: { file, row }[], removed: { file, row }[], reason: 'pick' | 'drop' | 'remove' | 'reset' | 'restore' | 'script' }",
      description: 'After the files changed, bubbling. Each row is the list item, yours to add to.',
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'list', description: 'The list of files: an empty <ul> of yours, else one made at the first file.' },
    { name: 'file', description: 'A file\'s row.' },
    { name: 'preview', description: 'The image, with previews.' },
    { name: 'name', description: 'The file\'s name, or its path in a chosen folder.' },
    { name: 'size', description: 'Its size, in the language around the element.' },
    { name: 'reason', description: 'Why it is not accepted; hidden while it is.' },
    { name: 'remove', description: 'The remove button.' },
    { name: 'refusal', description: 'Why the last drop changed nothing; hidden at the next change.' },
  ],
  states: [
    { on: 'host', attribute: 'data-dragging', values: [''] },
    { on: 'file', attribute: 'data-invalid', values: [''] },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
