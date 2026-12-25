import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-data-grid>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const dataGridDemo = {
  ask: 'Press Tab once, then the arrows. Press Enter on a total, type, and press Enter, Tab or Escape. The page writes nothing here, so a kept value is not shown.',
  interactive: [{ part: 'message', how: 'Open a total and type letters or a lone minus, then press Enter.' }],
  states: [
    {
      title: 'Default',
      markup:
        '<vera-data-grid><table data-vera-table><caption>Orders</caption><thead><tr><th data-key="name">Customer</th><th data-key="total" data-editable="number" data-vera-numeric>Total</th><th data-key="note" data-editable>Note</th></tr></thead><tbody><tr data-key="1"><th scope="row">Ada</th><td data-value="1204.5" data-vera-numeric>$1,204.50</td><td>Paid</td></tr><tr data-key="2"><th scope="row">Grace</th><td data-value="99" data-vera-numeric>$99.00</td><td></td></tr></tbody></table></vera-data-grid>',
    },
    {
      title: 'A field of your own, and a control in a cell',
      markup:
        '<vera-data-grid><table data-vera-table><caption>Tasks</caption><thead><tr><th data-key="state" data-editable>State<template data-vera-part="editor"><select><option>Open</option><option>Done</option></select></template></th><th data-key="more">More</th></tr></thead><tbody><tr data-key="a"><td>Open</td><td><button type="button">Delete</button></td></tr><tr data-key="b"><td>Done</td><td><button type="button">Delete</button></td></tr></tbody></table></vera-data-grid>',
    },
    {
      title: 'A search: a page that imports the ./filter entry has it; this one has the plain entry, and development says so',
      markup:
        '<vera-data-grid count-label="{count} people found" empty-label="Nobody found"><label>Search <input type="search" data-vera-part="search"></label><table data-vera-table><caption>People</caption><thead><tr><th data-key="name">Name</th><th data-key="city">City</th></tr></thead><tbody><tr data-key="1"><td>Zoé</td><td>Lyon</td></tr><tr data-key="2"><td>Bo</td><td>Oslo</td></tr><tr data-vera-part="empty" hidden><td colspan="2">Nobody by that name</td></tr></tbody></table></vera-data-grid>',
    },
  ],
} as const satisfies ComponentDemo;
