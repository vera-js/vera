# @vera-components/table

A look for your own `<table>`, sorting by a press on a header's button, row selection by your own checkboxes, rows that open to show their
details, and, by entries of their own, columns resized by a handle and columns moved.

<!-- recipe -->
```js
import { adopt } from '@vera-components/table';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <div data-vera-table-scroll>
    <table data-vera-table data-vera-zebra data-vera-sticky="column">
      <caption>Orders (use the column headers to sort)</caption>
      <thead>
        <tr>
          <th scope="col" aria-sort="ascending"><button type="button" data-vera-part="sort">Customer</button></th>
          <th scope="col"><button type="button" data-vera-part="sort">Placed</button></th>
          <th scope="col" data-vera-numeric><button type="button" data-vera-part="sort">Total</button></th>
        </tr>
      </thead>
      <tbody>
        <tr><th scope="row">Ada</th><td><time datetime="2026-11-28">28 November</time></td><td data-vera-numeric><data value="1204.5">$1,204.50</data></td></tr>
        <tr><th scope="row">Grace</th><td><time datetime="2026-10-02">2 October</time></td><td data-vera-numeric><data value="99">$99.00</data></td></tr>
      </tbody>
    </table>
  </div>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element. The table, its
caption, its buttons and its checkboxes are yours. Nothing is set up per table or per row, so rows added later work.

**Not tested:** any screen reader, Safari itself, a phone. The browser rows run on Playwright's Chromium, Firefox and WebKit, on Windows,
except forced colors, which run on Chromium and Firefox only.

## The look

On the `<table data-vera-table>`:

| Attribute | What it does |
| --- | --- |
| `data-vera-zebra` | stripes every other row that shows: a `hidden` row is not counted |
| `data-vera-density="compact"`, `"comfortable"` | less or more room in each cell |
| `data-vera-borders="all"`, `"none"` | every line, or none; a line under each row without it |
| `data-vera-stacked` | each row is a block of its own, one cell a line, where the wrapper is narrow: see "Stacked where it is narrow" |
| `data-vera-sticky="header"`, `"column"`, `"header column"` | the `<thead>`, the first cell of each row, or both stay in view |

On a cell, `data-vera-numeric` aligns it at the end with digits of one width: write it on the `<th>` and on each cell under it.
Every rule sits in `@layer vera` with zero specificity, so a rule of yours wins, a `:where()` one too; a rule in a layer of
your own wins once you declare the order first: `@layer vera, yours;`. `data-vera-look="none"` on the table, or on any
ancestor (one on `<body>` turns every table's look off), drops the look and keeps the behavior; the scrolling wrapper keeps
its focus ring, its only sign of focus. The look needs cascade layers (Chrome 99, Firefox 97, Safari 15.4); the switch on an
ancestor also needs container style queries on custom properties (Chrome 111, Firefox 151, Safari 18), and an engine without
them keeps the look and the switch on the table itself. Turning the look off from an ancestor restyles every table under it
once. No
rule changes the `display` of a table, a row or a cell unless you write `data-vera-stacked`: without it a wide table scrolls in its wrapper. A `:has()` of your own on the body, as `body:has(dialog:modal) .x`, makes Chrome restyle all that it names each time one of these rows is chosen: let it name few elements, or put a class on the body ([why](https://github.com/vera-js/vera/blob/main/docs/features/performance.md#a-has-of-your-own-on-the-body)).

**The look as a file.** `@vera-components/table/table.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

**Sticky** follows the nearest scroller. In the wrapper below, a sticky header needs the wrapper to be the one that scrolls: give it
a `max-block-size`. Without the wrapper it sticks to the page. A control that takes focus keeps 3.5em clear of a sticky header;
for a taller one, set `scroll-margin-block-start` on your controls. The caption does not stick.

**In print** nothing scrolls or sticks, and the sign for "can be sorted" goes. Remove a height limit you set on the wrapper yourself.

## The scrolling wrapper

`<div data-vera-table-scroll>` around one table scrolls it. At each press of Tab, a wrapper that overflows gets `tabindex="0"`,
`role="region"` and its table's name (the `<caption>`, else the table's `aria-labelledby` or `aria-label`), and one that does
not loses them, so there is no empty stop. Write `tabindex` yourself and the wrapper is yours: nothing is written on it. Without the
script the browser decides whether Tab reaches it: Chrome and Firefox are reported to, Safari not to (read, not tested here).

Its limit: the key must reach the page. A Tab that comes in from the browser's own bars finds the wrapper as the last Tab left
it. If that matters to you, write the three attributes yourself. Full keyboard access on iOS was not tested.

## Stacked where it is narrow

```html
<div data-vera-table-scroll>
  <table data-vera-table data-vera-stacked>…</table>
</div>
```

With `data-vera-stacked`, a table in a wrapper narrower than 30em (480 pixels at the usual text size) shows each row as a block, with
each cell on a line of its own under its column's name. It is the wrapper's width that counts, so a table in a sidebar stacks on a
wide screen too. Without the wrapper it never stacks, and neither does it in a browser without container queries (Chrome 105,
Firefox 110, Safari 16).

**Scrolling is the better answer where people compare rows**: a stacked table can no longer be read down a column. Stack one whose rows
are read one at a time, such as orders or contacts.

- **A cell's name** is its header's `abbr`, else the header's text: `<th abbr="Total">Total, with tax</th>`. It is written in the cell's
  `data-vera-cell-label`. A cell across several columns gets none. A header that holds more than its name (a filter's button) needs `abbr`.
- **Sorting** still works: headers with a button, a link or a field stay, in a line above the rows. The others are not drawn, and are
  still there for a screen reader. A sticky first column does not stick; a sticky header does.
- **The roles** a table has by itself are written out (`table`, `rowgroup`, `row`, `columnheader`, `rowheader`, `cell`), because a browser may
  drop them with the layout: Safari did before version 17, as Adrian Roselli found. The caption's `id` goes in the table's `aria-labelledby`.
- **After your code adds the table or rows, or changes a header**, call `syncStacked(table)`: tables in the page when it loads are done by
  themselves, and nothing is watched. Until then a table with a new row in it scrolls as a table, and does not stack. To have it
  stacked at the first paint, serve the roles and `data-vera-cell-label`, and link `table.css`.
- **Not stacked**: a table with a `rowspan` in its body, one with a `role` of yours, and one in `<vera-data-grid>`, whose arrow keys follow
  the columns.
- **The wrapper needs a width from around it**, since it no longer takes one from the table: in a flex row give it `flex: 1`.

**Not tested with any screen reader**: that the written roles keep a stacked table a table, that a cell is read with its header, and that
the names drawn in the cells are not read a second time. Test with the ones your readers use, or let the table scroll.

## Sorting

A press on `data-vera-part="sort"` (a `<button>` or a link, in a `<th>` of the `<thead>`) sorts by that column: ascending first,
then the other way. `aria-sort` goes to its `<th>` and off the others; on a served table, write it on the column the server sorted by.

- **What a cell is sorted by**: its `data-vera-sort-value`; else the `value` of a `<data>` or the `datetime` of a `<time>` that is
  its only element; else its text. "1,234" and "$5" are text to a program: give them one of the first two.
- **How**: by value when every cell that is not empty is a number, or every one is a date (`2026-11`, `2026-11-28`, or a day
  and a time; a month or a day is its first moment, in local time); else by the nearest `lang`'s rules, with "Room 9" before "Room 10". Equal rows keep their order. Empty cells come
  last both ways.
- **The DOM's order is the truth.** Rows move, nothing remembers an earlier order, and there is no third press back to it.
- **Each `<tbody>` is sorted on its own**, below its `<th scope="rowgroup">` row if it starts with one. A
  `<tr data-vera-part="detail">` stays with the row above it, and a `<tr data-vera-part="empty">` ("No orders") stays last, or first, and is not read. A table with a `rowspan` in its body is refused and
  development says so; the press is then left to the page, so a link or a submit button still reaches the server.

**Events**, on the table, bubbling, with `detail` `{ header, direction }`: `beforetablesort`, which `preventDefault()` stops, then
`tablesort` once the rows are in place. `sort(header, 'descending')` sorts from a script, says whether it did, and fires neither.
Call it after you add rows to a sorted table: they are not moved by themselves. A control with focus in a row that moves gets it
back, after a `blur` and a `focus`.

**On the server**, or when a framework renders the rows (it would not know that they moved): write `data-vera-sort="manual"` on the
table. A press then fires `beforetablesort` and does nothing else: your code, or the form or link the button is, sorts and writes `aria-sort`.

```js
table.addEventListener('beforetablesort', ({ detail }) => {
  load({ sort: detail.header.id, direction: detail.direction });
});
```

**A press with Ctrl, Command or Shift** is left to the page. **Other buttons** in a header (a filter, a menu) are yours.

**There is no live region.** Adrian Roselli reports (October 2026) that NVDA, JAWS, Narrator and VoiceOver on iOS announce a changed
`aria-sort` by themselves, and VoiceOver on macOS and TalkBack do not; one added for those two would be heard twice by the others. To
add it, write your own `role="status"` from `tablesort`.

## Row selection

```html
<thead><tr><th><input type="checkbox" data-vera-part="all-check" aria-label="Select all orders"></th>…</tr></thead>
<tbody><tr><td><input type="checkbox" data-vera-part="row-check" name="order" value="1042" aria-label="Order 1042"></td>…</tr></tbody>
```

The header's box is checked when every row is, and mixed when some are. Pressing it checks or clears the rows that show: never a
`hidden` row (one you filtered out) or a disabled box. A selected row is tinted. Each box needs a name of its own.

Each change fires `tableselect` on the table, `detail.selected` being every checked box, those in hidden rows included: what a
form around the table sends. The header's box presses each box that differs, so each
fires its own `click`, `input` and `change` (1,000 rows are 1,000 of each) and can be canceled; `tableselect` fires once, after them.

**After a script adds, removes, hides or checks rows**, call `syncSelection(table)`. Without it the header's box is right again at the
next change, at a form reset, or when it takes focus.

## Rows with details

```html
<tr>
  <td><button type="button" data-vera-part="expand" aria-expanded="false" aria-label="Details of order 1042"></button></td>
  <td>Ada</td>
</tr>
<tr data-vera-part="detail" hidden><td colspan="2">Two books, sent on 28 November</td></tr>
```

A press on the button shows the row's details, and another hides them: the `<tr data-vera-part="detail">` right after its row, or
several. Sorting keeps them together, stripes do not count them, and "select all" passes over a box in a closed one.

- **What you write is how it starts**: `hidden` on the detail row and `aria-expanded="false"` on the button, or neither `hidden` nor
  `false`. The detail row's own `hidden` is what counts: `aria-expanded` and `aria-controls` are written from it at a press and as
  the button takes focus. A detail row with no `id` gets one.
- **With no JavaScript every detail row can be read** if the page links `table.css`: where scripting is off it shows the closed ones and
  hides their `type="button"` buttons (Chrome 120, Firefox 113, Safari 17; read, not tested here). Without that file, or in an older browser, a row you
  serve `hidden` stays closed, so serve it open.
- **Find in page** does not reach a closed row. `hidden="until-found"` does nothing on a table row, which stays in view.
- **On paper** a closed row stays closed, since a row your filter hid is `hidden` too. To print them all:
  `@media print { tr[data-vera-part="detail"] { display: table-row } }`.
- **A filter of yours** hides a row and its detail rows. When the row comes back, show its details if the button's `aria-expanded` is `true`.

The button's sign, a plus or a minus, is drawn before what you write in it. For a sign of your own, take it off:
`[data-vera-part="expand"]::before { content: none }`.

**Events**, on the table, bubbling, with `detail` `{ row, open }`: `beforetableexpand`, which `preventDefault()` stops, then
`tableexpand` once the details show or are hidden. `expand(row, true)` opens a row from a script, tells you whether it has details, and
fires neither. To fetch details at the first press, stop the event and open the row when they are there:

```js
table.addEventListener('beforetableexpand', async (event) => {
  const { row, open } = event.detail;
  if (!open || row.nextElementSibling?.matches('[data-vera-part="detail"]')) return;
  event.preventDefault();
  row.insertAdjacentHTML('afterend', await detailsOf(row));
  expand(row, true);
});
```

A framework that renders the rows does not know that `hidden` changed: stop the event there too, and render it.

## Resizing columns

An entry of its own, `@vera-components/table/resize`: a page that does not import it has nothing of it.

<!-- recipe -->
```js
import { adopt as adoptTable } from '@vera-components/table';
import { adopt as adoptResize } from '@vera-components/table/resize';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adoptTable(root);
adoptResize(root);
const handle = '<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="180" aria-label="Column width"></span>';
root.innerHTML = `
  <div data-vera-table-scroll>
    <table data-vera-table>
      <caption>Orders</caption>
      <thead><tr><th scope="col">Customer ${handle}</th><th scope="col">Note ${handle}</th></tr></thead>
      <tbody><tr><th scope="row">Ada</th><td>Two books</td></tr></tbody>
    </table>
  </div>`;
```

**In the document** `import '@vera-components/table/resize'` is enough, beside the table's own; its `adopt(root)` is for a shadow root. Its
look comes with the script, not with `table.css`: a handle shows once the script has run, and moves nothing as it does.

The handle is a line at the end of its header. Drag it, or use its keys: the arrows change the width by 10 pixels, with Shift by 50 (a resizer's `data-vera-steps` is not read here);
Home and End go to the narrowest and the widest; Escape in a drag puts it back. **A double click or Enter gives every column back to your CSS**, where the
browser fits them to what is in them. `aria-disabled="true"` turns a handle off.

- **The first change fixes every column** at the width it has. From then on one column changes alone, and the table grows or shrinks
  with it: keep it in the scrolling wrapper. Long words wrap in a narrow column.
- **The bounds** are the header's `min-width` and `max-width` in pixels, as your CSS means them: its padding and border come on top, unless it is a
  `border-box`. Without them a column is at least 40 pixels wide and has no widest.
- **Where the widths are written**: on your `<col>`s if the table has them, one for each column, else on the cells of the first header
  row. A table whose header has two rows needs the `<col>`s. If you hide a column, hide its `<col>` too. A header across several columns has none to change.
- **Right to left** needs nothing. In a stacked table the handles are not shown. On paper the lines are not drawn, and the widths stay.
- **The handle's name** may be read with the column's, as it is inside the header: keep it short. A screen reader hears the width as "180 pixels";
  `data-vera-value-text="{count} px"` on the handle is your own.

**Events**, on the table, bubbling, once for each drag, key or double click that changed something: `beforetableresize`, whose
`preventDefault()` puts the columns back, then `tableresize`. `detail` is `{ header, width, widths }`, in whole pixels: `widths` has every
column that shows, first to last, and is empty after a double click or Enter.

**In a `<vera-data-grid>`** the arrows go through the cells, so a handle there is no tab stop: Enter on its header goes in to it, the keys above are its
own there, and Escape goes back.

**Keeping the widths**: save `detail.widths`, and serve them with their sum as the table's width. The first paint is right with no script:

```html
<table data-vera-table style="table-layout: fixed; width: 420px; overflow-wrap: break-word">
  <colgroup><col style="width: 180px"><col style="width: 240px"></colgroup>
```

## Moving columns

An entry of its own too, `@vera-components/table/move`. Import it beside the table's, and write `data-vera-movable` on each `<th>` whose column may move:

```html
<script type="module">
  import '@vera-components/table';
  import '@vera-components/table/move';
</script>
<table data-vera-table data-vera-sticky="column">
  <thead><tr>
    <th scope="col">Order</th>
    <th scope="col" data-vera-movable><button type="button" data-vera-part="sort">Customer</button></th>
    <th scope="col" data-vera-movable><button type="button" data-vera-part="sort">Total</button></th>
  </tr></thead>
  …
```

**Drag the header**, by its button too: a line shows the edge the column would stand at. (With the look off it is yours to draw: `th[data-vera-drop]`, `left` or `right`, and under forced colors by an outline and not by a shadow.) Escape puts it back. **Shift and the Left or Right arrow** move
it one place with the focus in its header, which stays there. The place is said: "Total, column 2 of 3".

- **A column changes places only with those beside it that are movable.** One without the attribute stays where it is, and nothing passes it: leave it off a
  sticky first column. A `hidden` column is passed over.
- **The keys need something in the header that takes the focus**: its sort button, or a `<vera-data-grid>` around the table. For people who can neither drag nor
  press two keys, put a menu in the header with "Move left" and "Move right", and call `moveColumn` from it.
- **Your DOM is the order.** The cells move in every row, and the `<col>`s with them if the table has one for each column. A row with another number of cells (a
  row's details, "No orders") stays as it is. Nothing remembers the order, so **rows you add later must come with their cells in it**, and so
  must the page you serve next time.
- **A table with a `colspan` or a `rowspan`** beyond such a row is left as it is.
- **On a touch screen** a finger on a movable header moves the column and does not scroll the table sideways; anywhere else it still does.
- **To a column out of view**: the next one comes into view as you pass one. Farther, turn the wheel as you hold, or use the keys.
- **The words** are `data-vera-moved-message` on the table, by default `{column}, column {place} of {count}`; empty says nothing. A column's name is its header's
  `abbr`, else its `data-vera-label`, else its text, its sort button's with it and other buttons' without.
- **Stacked, with its headers on more than one line**, the keys alone move a column.

**Events**, on the table, bubbling: `beforetablecolumnmove`, which `preventDefault()` stops, then `tablecolumnmove` once the cells are in place. `detail` is
`{ header, from, to }`: the header cell, and its old and new place among the cells of its row, from 0, hidden ones counted.
`moveColumn(header, 2)` moves one from a script, tells you whether it did, and fires neither: use it to put back an order you saved.

**When a framework renders the rows** it would not know that the cells moved. Stop the event, change your own list of columns, and say where the
column went once it is drawn:

```js
import { sayColumn } from '@vera-components/table/move';

table.addEventListener('beforetablecolumnmove', async (event) => {
  event.preventDefault();
  const { header, from, to } = event.detail;
  await setColumns((columns) => columns.toSpliced(from, 1).toSpliced(to, 0, columns[from]));
  sayColumn(header);
});
```

Render the columns by a key, so the header keeps its element, and with it the focus. While it is dragged the header has `data-vera-lifted`, and the one
whose place it would take `data-vera-drop="left"` or `"right"`, for a look of your own.

## Not here

Shift and a press on a row's box to check a run of rows (as in Gmail and MUI's data grid) is the page's: each box fires its
own `click`, so a listener of yours can check the run and call `syncSelection(table)`.

Virtual rows, editing in cells, filtering as one types, arrow keys between cells: those belong to a data grid,
whose `role="grid"` changes how a screen reader works in it. This stays a table.

## The tag, `<vera-table>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-table>` goes around your `<table>`, in place of the wrapper
that scrolls.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/table/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-table>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/table/behavior` and `@vera-components/table/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-table zebra sticky="header">
  <table>
    <caption>Orders</caption>
    <thead>
      <tr><th scope="col"><button type="button" data-vera-part="sort">Customer</button></th></tr>
    </thead>
    <tbody>
      <tr><td>Ada</td></tr>
      <tr><td>Grace</td></tr>
    </tbody>
  </table>
</vera-table>
```

`zebra`, `density`, `borders`, `sticky`, `stacked` and `sort` stand on the tag and say what `data-vera-zebra` and the others say on a marked table. What a cell or a
part says of itself stays on it. A table that comes late, or takes another's place, is served by itself; after your own code adds rows, call `syncStacked(table)`
or `syncSelection(table)` as for a marked one. `./resize` and `./move` are imported beside it and work as they do there.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. What the tag does is `@vera-components/table/behavior`: all that `.` exports,
and the tag's `setup`, with no look. What it exports can change in a minor version while this package is below 1.0.
