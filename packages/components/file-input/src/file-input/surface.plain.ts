import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-file-input]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const fileInputPlainSurface = {
  description: 'Your own box around a file input, as a drop zone: the chosen files in a list with their sizes, remove buttons and image previews, and limits checked.',
  attributes: [
    { name: 'data-vera-file-input', on: 'an element of yours around the <input type="file">', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-max-size', on: 'the marked box', description: 'The most one file may weigh: bytes, or a number with kB, MB or GB ("5MB"). Without it, no limit.' },
    { name: 'data-vera-max-files', on: 'the marked box', description: 'The most files there may be: a number. Without it, no limit.' },
    { name: 'data-vera-append', on: 'the marked box', description: 'With a multiple input, a pick or a drop joins what is chosen. It only has to be there; "false" is as if it were not. Without it, it takes its place.' },
    { name: 'data-vera-previews', on: 'the marked box', description: 'An image of each image file. It only has to be there; "false" is as if it were not. Without it, none.' },
    { name: 'data-vera-list-label', on: 'the marked box', description: 'The name of the list the element makes: any text. Without it, "Chosen files".' },
    { name: 'data-vera-remove-label', on: 'the marked box', description: `A remove button's name; {name}: any text. Without it, "Remove {name}".` },
    { name: 'data-vera-chosen-message', on: 'the marked box', description: 'Announced after a pick or a drop; {count}, with -one, -few, -other… by the language: any text. Without it, "{count} files chosen".' },
    { name: 'data-vera-removed-message', on: 'the marked box', description: 'Announced after a removal; {name}: any text. Without it, "{name} removed".' },
    { name: 'data-vera-type-message', on: 'the marked box', description: 'A file accept does not name; {name}: any text. Without it, "{name} is not an accepted type".' },
    { name: 'data-vera-size-message', on: 'the marked box', description: 'A file over max-size; {name}, {max}: any text. Without it, "{name} is larger than {max}".' },
    { name: 'data-vera-max-files-message', on: 'the marked box', description: 'More than max-files; {max}: any text. Without it, "Too many files: the most is {max}".' },
    { name: 'data-vera-one-message', on: 'the marked box', description: 'Several files dropped where one is taken: any text. Without it, "Only one file can be chosen".' },
    { name: 'data-vera-folder-message', on: 'the marked box', description: 'A folder dropped with no webkitdirectory on the input: any text. Without it, "A folder cannot be dropped here".' },
    { name: 'data-vera-unread-message', on: 'the marked box', description: 'A dropped folder that could not be read: any text. Without it, "The folder could not be read".' },
    { name: 'data-vera-look', on: 'the marked box', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [
    { name: 'beforefileinputdrop', detail: '{ files: File[] }', description: 'Before a drop is taken, bubbling and cancelable.' },
    { name: 'beforefileinputremove', detail: '{ file: File, row: HTMLLIElement }', description: 'Before a remove button takes a file out, bubbling and cancelable.' },
    { name: 'fileinputchange', detail: "{ added: { file, row }[], removed: { file, row }[], reason: 'pick' | 'drop' | 'remove' | 'reset' | 'restore' | 'script' }", description: 'After the files changed, bubbling. Each row is the list item, yours to add to.' },
  ],
  parts: [
    { name: 'list', description: 'The list of files: an empty <ul> of yours, else one made at the first file.' },
    { name: 'file', description: "A file's row." },
    { name: 'preview', description: 'The image, with previews.' },
    { name: 'name', description: "The file's name, or its path in a chosen folder." },
    { name: 'size', description: 'Its size, in the language around the element.' },
    { name: 'reason', description: 'Why it is not accepted; hidden while it is.' },
    { name: 'remove', description: 'The remove button.' },
    { name: 'refusal', description: 'Why the last drop changed nothing; hidden at the next change.' },
  ],
  states: [
    { on: 'the box, while files are over it', attribute: 'data-vera-dragging', values: [''] },
    { on: "a file's row, while it is not accepted", attribute: 'data-vera-invalid', values: [''] },
  ],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
