import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-tag-input>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const tagInputSurface = {
  tag: 'vera-tag-input',
  description:
    'Your own checkboxes and text input, wired in place as a tag field: Enter, a separator or a paste adds, a button or two presses of Backspace removes, and every tag stays a checkbox of the form.',
  attributes: [
    { name: 'separators', description: 'The characters that end a tag, each one of them. Default ",". A line break always does; "" leaves only Enter.' },
    { name: 'max', description: 'The most tags there may be.' },
    { name: 'duplicates', description: 'Present: the same tag may be added twice. Absent: it is refused, whatever its case.' },
    { name: 'required', description: 'Present: with no tag and nothing typed the text input is invalid.' },
    { name: 'remove-label', description: 'A remove button\'s name; {tag}. Default "Remove {tag}".' },
    { name: 'added-message', description: 'Announced after one tag was added; {tag}. Default "{tag} added".' },
    { name: 'added-count-message', description: 'Announced after several; {count}, with -one, -few, -other… by the language. Default "{count} added".' },
    { name: 'removed-message', description: 'Announced after a removal; {tag}. Default "{tag} removed".' },
    { name: 'duplicate-message', description: 'Default "{tag} is already there".' },
    { name: 'max-message', description: 'Default "No more can be added: the most is {max}".' },
    { name: 'long-message', description: 'A tag over the input\'s maxlength; {tag}. Default "{tag} is too long".' },
    { name: 'short-message', description: 'A tag under the input\'s minlength; {tag}. Default "{tag} is too short".' },
    { name: 'invalid-message', description: 'A tag a listener refused without words; {tag}. Default "{tag} cannot be added".' },
    { name: 'required-message', description: 'Default "Add at least one".' },
    { name: 'data-vera-look', description: '"none" on the host: no look at all, and the behavior stays.' },
  ],
  properties: [],
  events: [
    { name: 'beforetaginputadd', detail: '{ tag: string, reason: string, message: string }', description: 'Before each tag is added, bubbling and cancelable. A listener that cancels may set message.' },
    { name: 'beforetaginputremove', detail: '{ tag: string, reason: string }', description: 'Before a tag is removed, bubbling and cancelable.' },
    {
      name: 'taginputchange',
      detail: "{ added: string[], removed: string[], tags: string[], reason: 'enter' | 'separator' | 'paste' | 'button' | 'key' | 'reset' | 'page' }",
      description: 'After the tags changed, bubbling, once per change however many tags it holds.',
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'list', description: 'Yours: the list holding the checkboxes. With none, one is made at the first tag.' },
    { name: 'remove', description: 'A tag\'s remove button.' },
    { name: 'refusal', description: 'Why the text in the input was not taken; hidden once it is edited.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-border-control', '--vera-danger', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
