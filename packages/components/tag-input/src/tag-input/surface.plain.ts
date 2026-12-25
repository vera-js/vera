import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-tag-input]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const tagInputPlainSurface = {
  description: 'Your own fieldset around a text field, where what is typed becomes a list of tags the form sends.',
  attributes: [
    { name: 'data-vera-tag-input', on: 'a <fieldset> around the field, or any element', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-max', on: 'the marked element', description: 'The most tags there may be: a number. Without it, no limit.' },
    { name: 'data-vera-separators', on: 'the marked element', description: 'The characters that end a tag, each one of them; empty leaves only Enter. Without it, ",".' },
    { name: 'data-vera-duplicates', on: 'the marked element', description: 'The same tag may be there twice. It only has to be there; "false" is as if it were not. Without it, it is refused.' },
    { name: 'data-vera-required', on: 'the marked element', description: 'There has to be one. It only has to be there; "false" is as if it were not. Without it, none is asked for.' },
    { name: 'data-vera-remove-label', on: 'the marked element', description: `A remove button's name; {tag}: any text. Without it, "Remove {tag}".` },
    { name: 'data-vera-added-message', on: 'the marked element', description: 'Announced after one tag was added; {tag}: any text. Without it, "{tag} added".' },
    { name: 'data-vera-added-count-message', on: 'the marked element', description: 'Announced after several; {count}, with -one, -few, -other… by the language: any text. Without it, "{count} added".' },
    { name: 'data-vera-removed-message', on: 'the marked element', description: 'Announced after a removal; {tag}: any text. Without it, "{tag} removed".' },
    { name: 'data-vera-duplicate-message', on: 'the marked element', description: 'Any text. Without it, "{tag} is already there".' },
    { name: 'data-vera-max-message', on: 'the marked element', description: 'Any text. Without it, "No more can be added: the most is {max}".' },
    { name: 'data-vera-long-message', on: 'the marked element', description: `A tag over the input's maxlength; {tag}: any text. Without it, "{tag} is too long".` },
    { name: 'data-vera-short-message', on: 'the marked element', description: `A tag under the input's minlength; {tag}: any text. Without it, "{tag} is too short".` },
    { name: 'data-vera-invalid-message', on: 'the marked element', description: 'A tag a listener refused without words; {tag}: any text. Without it, "{tag} cannot be added".' },
    { name: 'data-vera-required-message', on: 'the marked element', description: 'Any text. Without it, "Add at least one".' },
    { name: 'data-vera-look', on: 'the marked element', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [
    { name: 'beforetaginputadd', detail: '{ tag: string, reason: string, message: string }', description: 'Before each tag is added, bubbling and cancelable. A listener that cancels may set message.' },
    { name: 'beforetaginputremove', detail: '{ tag: string, reason: string }', description: 'Before a tag is removed, bubbling and cancelable.' },
    { name: 'taginputchange', detail: "{ added: string[], removed: string[], tags: string[], reason: 'enter' | 'separator' | 'paste' | 'button' | 'key' | 'reset' | 'page' }", description: 'After the tags changed, bubbling, once per change however many tags it holds.' },
  ],
  parts: [
    { name: 'list', description: 'Yours: the list holding the checkboxes. With none, one is made at the first tag.' },
    { name: 'remove', description: "A tag's remove button." },
    { name: 'refusal', description: 'Why the text in the input was not taken; hidden once it is edited.' },
    { name: 'input', description: 'Yours: the text field, where there is more than one that could be.' },
  ],
  states: [],
  tokens: ['--vera-border-control', '--vera-danger', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
