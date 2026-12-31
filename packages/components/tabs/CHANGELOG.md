# @vera-components/tabs

## 0.2.7

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.6

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.5

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.4

### Patch Changes

- 83d2630: In development, `<vera-tabs>` counts its tabs and panels a task after it connects, so panels the page draws right after their tabs no longer bring the `tabs-count-mismatch` warning. A page that really lacks a panel is still told.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.3

### Patch Changes

- 05b6e7d: A tab that is partly cut off in a list that scrolls is brought in whole when it is chosen by a press or a key, as it is when `value` chooses it. Only the list scrolls, and a tab that is whole in view moves nothing.

## 0.2.2

### Patch Changes

- f4f27fb: A screen reader finds the shown panel alone. A closed panel kept `role="tabpanel"` and its tab's name while find-in-page could reach it, so it was an empty tab panel. A rule of yours on `[role="tabpanel"]` now matches the shown panel only; `[data-value]` matches each.
- 27d18da: The line under the selected tab slides to the next one in every engine. In Firefox it went straight there. It is still the tab list's own `::after`, so nothing changes for a page that styles it.
- 33a3073: Tabs whose `aria-controls` name panels elsewhere on the page no longer warn of a mismatch in development. An id that names nothing still does.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.2.1

### Patch Changes

- 13e886e: `@vera-components/tabs/structure` registers `<vera-tabs>` with no look, for a page that styles it itself, and `@vera-components/tabs/tabs.css` is the look as a file, for a `<link>`.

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
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- e7ad9c4: A part with `hidden` set is hidden. The sheet's own display had kept these on the page: a chip group and its list, a list of tabs, a pagination's form, a summary, an avatar's picture and a dialog's handle.
- e7ad9c4: A scroll that brings a row or a tab to the edge shows all of it. WebKit and Chromium keep a scroll to whole pixels, so it could stay cut by up to a pixel.
- e7ad9c4: A panel, or a list whose rows hold controls, takes focus itself when Tab would stop on none of them: a disabled control or one with `tabindex="-1"` no longer counts.
- 968aa78: The README and the descriptions say that `findable` is turned off by the word "false", as an attribute or a property.
- 074a47b: A panel you fill as its tab is shown, or later, is no Tab stop of its own once it holds a control; it kept the `tabindex="0"` that an empty one gets.
- c56ccab: A list of tabs that comes after the element, or takes another's place, is served. It was found once, as the element was set up.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
