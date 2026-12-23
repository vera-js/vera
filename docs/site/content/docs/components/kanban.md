---
title: Kanban
entry-id: verbkanban
entry-type: component
status: published
summary: Columns of cards that people put in order and move from one column to another.
package: kanban
---
## Write it

Put your own headings and lists inside `<vera-kanban>`. Each list with `data-column` is a column, and each `<li>` is a card.

```html
<vera-kanban>
  <section aria-labelledby="todo"><h3 id="todo">To do</h3>
    <ul data-column="todo">
      <li><button type="button" data-vera-part="handle" aria-label="Move Fix login"></button> <a href="/7">Fix login</a></li>
    </ul>
  </section>
  <section aria-labelledby="doing"><h3 id="doing">Doing</h3>
    <ul data-column="doing"><li data-vera-part="empty">No cards yet</li></ul>
  </section>
</vera-kanban>
```

- A card moves by its `handle`, a button named for the card. A card without one stays where it is.
- `aria-labelledby` gives each column its name.
- The `empty` row shows only while the column has no cards.

## Know how people move a card

- Drag the handle.
- Or press the handle, and then press the place where the card should go.
- Or use the keys: Space picks the card up, the arrow keys move it, Space drops it, and Escape puts it back.

## Save the move

`kanbanchange` comes after a card has moved. `index` counts from 0.

```js
board.addEventListener('kanbanchange', ({ detail }) => {
  console.log(detail.item, detail.to.list.dataset.column, detail.to.index);
});
```

`beforekanbanchange` comes first. Call `preventDefault()` on it to refuse the move.

If a framework draws your cards, always do that, and move the card in your own data instead. Give each card an `id`. `kanbanchange` doesn't come then.

## Limit a column

Both go on the column's list:

- `data-limit="3"` marks the column when it has more than three cards. It refuses nothing.
- `data-closed` takes no cards from other columns.

## Know what it can't do

- With no script, people see the lists but can't move cards. A small form in each card can do it.
- A column that scrolls by itself hides a card that is dragged out of it. Let the page scroll instead.
- It moves one card at a time, and doesn't move columns.
