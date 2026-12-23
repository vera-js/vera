---
title: Menu
entry-id: veramenu01
entry-type: component
status: published
summary: A button that opens a short list of actions.
package: menu
---
## Write it

Inside `<vera-menu>`, mark your button `slot="trigger"` and the box of items `slot="menu"`.

```html
<vera-menu>
  <button slot="trigger" popovertarget="actions">Actions</button>
  <div slot="menu" id="actions" popover="auto">
    <button value="rename">Rename <kbd>F2</kbd></button>
    <a href="/export">Export…</a>
    <hr>
    <button value="delete" aria-disabled="true">Delete</button>
  </div>
</vera-menu>
```

- Items are your own buttons and links. An `<hr>` draws a line between them.
- `popovertarget`, `id` and `popover="auto"` let the menu open before the script runs.
- The arrow keys move, and typing a letter jumps to an item. Escape closes the menu and goes back to the button.
- A `<kbd>` only shows a shortcut. Your page has to make it work.

## Act on a choice

Each item's own `click` runs as usual. To handle them in one place, listen for `menuaction` on `<vera-menu>`. `event.detail.value` is the item's `value`, or its text if it has none.

The menu closes after a choice. To keep it open, call `preventDefault()` on `menuaction`, or put `data-keep-open` on the item.

## Add items that turn on and off

Write the role and `aria-checked`. The menu changes `aria-checked` for you.

```html
<button role="menuitemcheckbox" aria-checked="true" value="wrap">Word wrap</button>
<div role="group" aria-label="Sort">
  <button role="menuitemradio" aria-checked="true" value="name">Sort by name</button>
  <button role="menuitemradio" aria-checked="false" value="date">Sort by date</button>
</div>
```

Space changes an item and keeps the menu open. Enter changes it and closes the menu.

## Turn an item off

Use `aria-disabled="true"`. People can still reach the item and learn that it exists, but it does nothing. An item with plain `disabled` is skipped.

## Open it with a right click

Add `opener="context"`, and mark the area `slot="target"`. Shift+F10 opens it from the keyboard. There is no button to name this menu, so give it an `aria-label`.

```html
<vera-menu opener="context">
  <div slot="target" tabindex="0">Right click here</div>
  <div slot="menu" aria-label="Area actions">
    <button value="cut">Cut</button>
    <button value="copy">Copy</button>
    <button value="paste">Paste</button>
  </div>
</vera-menu>
```

## Put a menu inside a menu

Write a `<vera-menu>` among the items. Its trigger is an item of the outer menu.

```html
<vera-menu>
  <button slot="trigger">File</button>
  <div slot="menu">
    <button value="copy">Copy</button>
    <vera-menu>
      <button slot="trigger">Share</button>
      <div slot="menu">
        <button value="mail">By mail</button>
        <button value="link">Copy a link</button>
      </div>
    </vera-menu>
  </div>
</vera-menu>
```

- The right arrow key goes in, and the left one or Escape comes back. A press goes in too, and so does a mouse that rests on the item.
- A choice in the inner menu sends `menuaction` to the outer one as well, so one listener hears them all. Then every menu closes.
- It opens beside its item. `data-placement="block-end"` on the inner `slot="menu"` box opens it under the item.
