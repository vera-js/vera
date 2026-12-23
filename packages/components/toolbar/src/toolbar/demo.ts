import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-toolbar>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute added to the element is shown here in the
 * same change).
 */
const FORMAT =
  '<button type="button" aria-pressed="false">Bold</button>' +
  '<button type="button" aria-pressed="false">Italic</button>' +
  '<button type="button" aria-pressed="false">Underline</button>' +
  '<hr>' +
  '<span role="radiogroup" aria-label="Alignment">' +
  '<button type="button" role="radio" aria-checked="true">Left</button>' +
  '<button type="button" role="radio" aria-checked="false">Center</button>' +
  '<button type="button" role="radio" aria-checked="false">Right</button>' +
  '</span>';

export const toolbarDemo = {
  ask: 'Judge the keys and the look: Tab enters once and leaves in one more stop; Left and Right move, Home and End jump. Press Bold: it stays pressed. Pick an alignment: the others clear. In the search box, Left and Right move the caret, and leave the box only at its ends.',
  states: [
    {
      title: 'Formatting',
      note: 'toggles: your own buttons flip and check on a press; a separator; an alignment radio group',
      markup: `<vera-toolbar aria-label="Formatting" toggles>${FORMAT}</vera-toolbar>`,
    },
    {
      title: 'With a search field',
      note: 'The field keeps the keys its caret needs; a disabled button is passed over',
      markup:
        '<vera-toolbar aria-label="Files">' +
        '<button type="button">New</button><button type="button">Open</button><button type="button" disabled>Save</button>' +
        '<hr><input type="search" aria-label="Search files" placeholder="Search">' +
        '</vera-toolbar>',
    },
    {
      title: 'A More button',
      note: 'Narrow the window: what does not fit goes behind your button; press it, and Escape closes',
      markup:
        `<vera-toolbar aria-label="Formatting, folded" toggles style="max-inline-size:260px">${FORMAT}` +
        '<button type="button" data-vera-part="more" hidden>More</button></vera-toolbar>',
    },
    {
      title: 'Vertical',
      note: 'orientation="vertical": Up and Down move',
      markup: `<vera-toolbar aria-label="Tools" orientation="vertical"><button type="button">Select</button><button type="button">Draw</button><button type="button">Erase</button></vera-toolbar>`,
    },
  ],
} as const satisfies ComponentDemo;
