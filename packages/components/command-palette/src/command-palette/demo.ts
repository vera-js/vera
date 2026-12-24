import type { ComponentDemo } from '@verajs/shared-types';

/** A palette and the button that opens it. Each has an id of its own, for the button. */
const palette = (id: string, attributes: string, list: string, after = ''): string =>
  `<button type="button" commandfor="${id}" command="show-modal">Open</button>` +
  `<vera-command-palette${attributes}><dialog id="${id}" aria-label="Commands" closedby="any"><input type="search" placeholder="Type a command">${list}${after}</dialog></vera-command-palette>`;

const LIST =
  '<ul><li><strong>Pages</strong><ul><li><a href="#settings" data-keywords="preferences options">Settings</a></li><li><a href="#billing">Billing</a></li></ul></li>' +
  '<li><strong>Files</strong><ul><li><button type="button" value="new-file">New file <kbd>Ctrl+N</kbd></button></li><li><button type="button" aria-disabled="true">Save (nothing to save)</button></li></ul></li></ul>';

/**
 * **<vera-command-palette>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const commandPaletteDemo = {
  ask: 'Press the shortcut or the button, type, and judge which command is active and whether it is always in view. Try the arrows past both ends, Enter on a link and on a button, Ctrl or Command with Enter on a link, Escape with a text typed, and a text that finds nothing.',
  states: [
    {
      title: 'Links, buttons and groups',
      note: 'Ctrl+K, or Command+K. "pref" finds Settings by its keywords.',
      markup: palette('demo-palette', ' shortcut="mod+k"', LIST, '<p data-vera-part="empty" hidden>Nothing found.</p>'),
    },
    {
      title: 'Fuzzy, with the recent first',
      note: '"stg" finds Settings, and "nf" New file. Run one, open it again: it comes first.',
      markup: palette('demo-palette-fuzzy', ' filter="fuzzy" recent="3" recent-key="vera-demo-palette"', LIST),
    },
    {
      title: 'Many',
      note: 'The active command stays in view.',
      markup: palette('demo-palette-many', '', `<ul>${Array.from({ length: 60 }, (_, at) => `<li><a href="#room-${at + 1}">Room ${at + 1}</a></li>`).join('')}</ul>`),
    },
    {
      title: 'Loading, filtered by the page',
      markup: palette('demo-palette-loading', ' filter="none" loading-label="Loading commands" count-label="Commands: {total}" empty-label="No commands"', '<ul aria-busy="true"><li><a href="#recent">Recent</a></li></ul>'),
    },
    {
      title: 'In a popover',
      note: 'A menu at a button. Escape, or a press outside, closes it.',
      markup:
        '<button type="button" popovertarget="demo-palette-popover">Insert</button><div id="demo-palette-popover" popover data-vera-popover role="dialog" aria-label="Insert" style="inline-size:20rem">' +
        `<vera-command-palette><input type="search" placeholder="Find a command">${LIST}</vera-command-palette></div>`,
    },
    { title: 'Right to left', markup: `<div dir="rtl">${palette('demo-palette-rtl', '', LIST)}</div>` },
    { title: 'Unstyled', markup: palette('demo-palette-plain', ' data-vera-look="none"', LIST) },
  ],
  interactive: [
    { part: 'list', how: 'Open the first one: nothing is written on your markup before that.' },
    { part: 'option', how: 'Open the first one: each link and button in the list.' },
    { part: 'group', how: 'Open the first one: the list under "Pages".' },
    { part: 'group-label', how: 'Open the first one: "Pages".' },
  ],
} as const satisfies ComponentDemo;
