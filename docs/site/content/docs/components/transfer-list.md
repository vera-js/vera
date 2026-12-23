---
title: Transfer list
entry-id: verctransf
entry-type: component
status: published
summary: Two lists for choosing several things and putting them in order.
package: transfer-list
---
## Write it

Write a list of checkboxes, and an empty list marked `chosen`.

```html
<form>
  <vera-transfer-list>
    <ul aria-label="Columns">
      <li><label><input type="checkbox" name="cols" value="name" checked data-place="2"> Name</label></li>
      <li><label><input type="checkbox" name="cols" value="size" checked data-place="1"> Size</label></li>
      <li><label><input type="checkbox" name="cols" value="date"> Date</label></li>
    </ul>
    <ol data-vera-part="chosen" aria-label="Chosen columns"></ol>
  </vera-transfer-list>
</form>
```

- Checking a box adds an entry to the second list. Unchecking it takes the entry away.
- The form sends the checked values in the order of the second list.
- `data-place` sets the order at the start.
- Name both lists with `aria-label`.

If the order doesn't matter, one [listbox](/docs/components/listbox) is easier to use than two lists.

## Let people change the order

Without help, the order is the one in which boxes were checked. To let people move the entries, put the second list directly inside a [sortable list](/docs/components/sortable-list), and import that package too.

```html
<vera-sortable-list><ol data-vera-part="chosen" aria-label="Chosen columns"></ol></vera-sortable-list>
```

Each entry then gets a handle, which works by dragging and with the keys.

## Know what changed

The element has no events of its own. A checkbox sends `change`, and a move in the sortable list sends `sortablechange`. To refuse a choice, cancel the checkbox's `click`.

To read the order, use `new FormData(form).getAll('cols')`.

## Add a search and buttons for all

```html
<label>Find <input type="search" data-vera-part="search"></label>
<button type="button" data-vera-part="choose-all" hidden>Add all</button>
<button type="button" data-vera-part="remove-all" hidden>Remove all</button>
```

Write these inside `<vera-transfer-list>`. The buttons are `hidden` until the script shows them. "Add all" adds only the rows that the search shows.

## Say that nothing is chosen

Mark a note `data-vera-part="empty"`. It hides when something is chosen.
