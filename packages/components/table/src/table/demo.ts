import type { ComponentDemo } from '@verajs/shared-types';

const HANDLE = '<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="160" aria-label="Column width"';

/** A cell of a stacked table, as a server writes it. */
const cell = (label: string, text: string) => `<td role="cell" data-vera-cell-label="${label}">${text}</td>`;

/** **[data-vera-table]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const tableDemo = {
  ask: 'Sort, select and open rows by the keyboard alone. Are the stripes, the selected rows and the sorted column told apart in light and dark? In a narrow place, does the wide table scroll and the stacked one stack?',
  states: [
    {
      title: 'Sorted by a press on a header',
      markup:
        '<div data-vera-table-scroll><table data-vera-table data-vera-zebra data-vera-sticky="header column"><caption>Orders</caption><thead><tr><th scope="col" aria-sort="ascending"><button type="button" data-vera-part="sort">Customer</button></th><th scope="col"><button type="button" data-vera-part="sort">Placed</button></th><th scope="col" data-vera-numeric><button type="button" data-vera-part="sort">Total</button></th></tr></thead><tbody><tr><th scope="row">Ada</th><td data-vera-sort-value="2026-11-28">28 November</td><td data-vera-numeric><data value="1204.5">$1,204.50</data></td></tr><tr><th scope="row">Grace</th><td data-vera-sort-value="2026-10-02">2 October</td><td data-vera-numeric><data value="99">$99.00</data></td></tr><tr><th scope="row">Mary</th><td data-vera-sort-value="2026-12-01">1 December</td><td data-vera-numeric><data value="310">$310.00</data></td></tr></tbody></table></div>',
    },
    {
      title: 'Rows to select and to open',
      markup:
        '<div data-vera-table-scroll><table data-vera-table data-vera-density="comfortable"><caption>Parcels</caption><thead><tr><th scope="col"><input type="checkbox" data-vera-part="all-check" aria-label="Select all parcels"></th><th scope="col">Details</th><th scope="col">To</th></tr></thead><tbody><tr><td><input type="checkbox" data-vera-part="row-check" name="demo-table-parcel" value="1042" aria-label="Parcel 1042" checked></td><td><button type="button" data-vera-part="expand" aria-expanded="true" aria-label="Details of parcel 1042"></button></td><td>Ada</td></tr><tr data-vera-part="detail"><td colspan="3">Two books, sent on 28 November</td></tr><tr><td><input type="checkbox" data-vera-part="row-check" name="demo-table-parcel" value="1043" aria-label="Parcel 1043"></td><td><button type="button" data-vera-part="expand" aria-expanded="false" aria-label="Details of parcel 1043"></button></td><td>Grace</td></tr><tr data-vera-part="detail" hidden><td colspan="3">A lamp, sent on 30 November</td></tr></tbody></table></div>',
    },
    {
      title: 'Columns resized and moved',
      note: 'Drag the line at the end of a header, or a header itself; or use the arrows, with Shift to move',
      markup: `<div data-vera-table-scroll><table data-vera-table data-vera-borders="all" data-vera-moved-message="{column} is now column {place} of {count}"><caption>Books</caption><thead><tr><th scope="col" data-vera-movable><button type="button" data-vera-part="sort">Title</button> ${HANDLE}></span></th><th scope="col" data-vera-movable data-vera-label="Written by"><button type="button" data-vera-part="sort">Author</button> ${HANDLE} data-vera-value-text="{count} px"></span></th><th scope="col" data-vera-movable><button type="button" data-vera-part="sort">Year</button> ${HANDLE}></span></th></tr></thead><tbody><tr><td>Notes</td><td>Ada Lovelace</td><td>1843</td></tr><tr><td>Flatland</td><td>Edwin Abbott</td><td>1884</td></tr></tbody></table></div>`,
      script: "import '@vera-components/table/resize';\nimport '@vera-components/table/move';",
    },
    {
      title: 'Stacked where it is narrow',
      note: 'Served with its roles and labels, so it stacks before any script',
      markup: `<div data-vera-table-scroll style="inline-size:18em"><table data-vera-table data-vera-stacked role="table" aria-label="Contacts"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Name</th><th scope="col" role="columnheader" abbr="Phone">Phone, at work</th></tr></thead><tbody role="rowgroup"><tr role="row">${cell('Name', 'Ada')}${cell('Phone', '555 0100')}</tr><tr role="row">${cell('Name', 'Grace')}${cell('Phone', '555 0101')}</tr></tbody></table></div>`,
    },
    {
      title: 'Nothing to show, sorted by the server',
      markup:
        '<table data-vera-table data-vera-density="compact" data-vera-borders="none" data-vera-sort="manual"><caption>Refunds</caption><thead><tr><th scope="col" aria-sort="descending"><button type="button" data-vera-part="sort">Date</button></th><th scope="col">Amount</th></tr></thead><tbody><tr data-vera-part="empty"><td colspan="2">No refunds</td></tr></tbody></table>',
    },
    {
      title: 'Our look dropped',
      markup: '<table data-vera-table data-vera-look="none"><caption>Unstyled, and still sorted</caption><thead><tr><th scope="col"><button type="button" data-vera-part="sort">Name</button></th></tr></thead><tbody><tr><td>Grace</td></tr><tr><td>Ada</td></tr></tbody></table>',
    },
  ],
} as const satisfies ComponentDemo;
