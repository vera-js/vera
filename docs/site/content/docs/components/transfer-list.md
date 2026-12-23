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

To search the chosen entries as well, add a second field.

```html
<label>Find in the chosen <input type="search" data-vera-part="search-chosen"></label>
```

An entry that this search hides keeps its place, and the form still sends it.

## Limit how many can be chosen

`max` is the most that people can choose. A note marked `limit` shows while no more can be chosen.

```html
<vera-transfer-list max="3" limit-message="Three at most. Remove one first.">
  …
  <p data-vera-part="limit" hidden>You have chosen three. Remove one to choose another.</p>
</vera-transfer-list>
```

- At the limit, the other checkboxes can still be reached. A press on one does nothing, and a screen reader hears `limit-message`.
- "Add all" stops at the limit.
- What your page starts with is kept, even if it is more than `max`. Check the number on your server too.

## Say that nothing is chosen

Mark a note `data-vera-part="empty"`. It hides when something is chosen.
