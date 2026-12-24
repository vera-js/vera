# @vera-components/menu

## 0.2.1

### Patch Changes

- a8e4c8b: In forced colors (a high contrast theme) the text of the item with the focus can be read in Chrome. The browser put a plate of the page's background behind it, and in some themes that is the color of the text.
- 77b829c: `@vera-components/menu/structure` registers `<vera-menu>` with no look, for a page that styles it itself, and `@vera-components/menu/menu.css` is the look as a file, for a `<link>`.
  
  With the look off, `data-vera-look="none"`, a submenu is level with the item it opens from; it stood 5px above it, which made room for the look's own padding.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- 6da21c6: tooltip: the focus that a closing popover gives back to a trigger opens its tooltip once the close is over; Chromium threw "Invalid to show a popover during another show operation" to the page, and it stayed closed. menu, roving-focus: a closed menu with no item to reach is no longer warned of; it is said as it opens.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- e9072b7: Smaller, with nothing changed in how it works.
- 48adf7d: Submenus: a `<vera-menu>` among another menu's items is one. ArrowRight goes in and ArrowLeft comes back (swapped right to left), Escape closes one menu at a time, a resting mouse opens it, a choice closes every menu, and it opens beside its item.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
