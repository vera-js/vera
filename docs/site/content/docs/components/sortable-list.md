---
title: Sortable list
entry-id: vercsortab
entry-type: component
status: published
summary: A list that people put in their own order.
package: sortable-list
---
## Write it

Put your own `<ul>` or `<ol>` inside `<vera-sortable-list>`, with a handle in each item.

```html
<form>
  <vera-sortable-list>
    <ul>
      <li><button type="button" data-vera-part="handle" aria-label="Move Milk"></button> Milk <input type="hidden" name="order" value="milk"></li>
      <li><button type="button" data-vera-part="handle" aria-label="Move Bread"></button> Bread <input type="hidden" name="order" value="bread"></li>
    </ul>
  </vera-sortable-list>
</form>
```

- An empty handle is drawn as a grip. Name each one for its item with `aria-label`.
- An item without a handle can't be picked up.
- The fields in the items are sent in the order people see. Resetting the form doesn't bring the old order back.

## Know the ways to move an item

- Drag the handle.
- Press the handle, then press the row whose place it should take.
- On the handle, press Space or Enter. Move with Up, Down, Home and End. Press Space or Enter again to drop it, or Escape to put it back.

## Add buttons for one step

They need no explaining, so add them where you have room. They work with a handle or without one.

```html
<li>Read
  <button type="button" data-vera-part="earlier" aria-label="Move Read up">↑</button>
  <button type="button" data-vera-part="later" aria-label="Move Read down">↓</button>
</li>
```

## Know what moved

`sortablechange` comes once after each move. `detail` has the `item`, and its place before and after as `from` and `to`, counted from 0.

```js
document.querySelector('vera-sortable-list').addEventListener('sortablechange', (event) => console.log(event.detail.from, event.detail.to));
```

`beforesortablechange` comes first. Cancel it to refuse the move. If a framework draws your list, cancel it too, and move the item in your data.

## Say it in your language

`lifted-message`, `moved-message`, `dropped-message` and `canceled-message` are what a screen reader hears. They can hold `{item}`, `{position}` and `{count}`.

## Know what it can't do

It sorts one column. Items side by side, and moves between two lists, are not included.
