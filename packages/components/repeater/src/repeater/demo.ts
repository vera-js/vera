import type { ComponentDemo } from '@verajs/shared-types';

const row = (index: number, id = `r${index}`): string =>
  `<li><fieldset><legend>Item <span data-vera-part="number">${index + 1}</span></legend><label for="${id}">Name</label> <input id="${id}" name="items[${index}][name]"> ` +
  '<button type="button" data-vera-part="earlier">Earlier</button> <button type="button" data-vera-part="later">Later</button> <button type="button" data-vera-part="copy">Copy</button> <button type="button" data-vera-part="remove">Remove</button></fieldset></li>';
const BUTTONS = '<button type="button" data-vera-part="add">Add an item</button> <button type="button" data-vera-part="undo" hidden>Undo</button>';

/**
 * **<vera-repeater>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const repeaterDemo = {
  ask: 'Type in a row, copy it, move it, remove it and undo. Judge where focus goes after each, and whether the ends are clear.',
  states: [
    { title: 'One to three rows', markup: `<vera-repeater name="items" min="1" max="3"><ol>${row(0)}${row(1)}</ol><template>${row(0, '{id}')}</template>${BUTTONS}</vera-repeater>` },
    {
      title: 'Focus on the field, names kept, its own words, look none, rows in a box of another kind',
      markup: `<vera-repeater name="items" names="keep" focus-on="field" data-vera-look="none" removed-message="Gone" moved-message="Now {number}" undone-message="Back"><div data-vera-part="rows"><p><label>One <input name="items[a][name]"></label> <button type="button" data-vera-part="remove">Remove</button></p></div><template><p><label>New <input name="items[][name]"></label> <button type="button" data-vera-part="remove">Remove</button></p></template>${BUTTONS}</vera-repeater>`,
    },
  ],
} as const satisfies ComponentDemo;
