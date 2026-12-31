# @vera-components/tooltip

## 0.2.4

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.3

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.
- 7d9cbaf: New: `./kit`, the same as a component, such as `<vera-popover>` or `<vera-copy-button>`: one readable file with its CSS in `static styles`; and `./behavior`, what this package does with no look. They need `@verajs/core` and `@verajs/styles`, which are optional peers: the import and the stylesheet of before need neither.

## 0.2.2

### Patch Changes

- bea8bd5: The options on your tooltip are `data-vera-placement` and `data-vera-delay` (before: `data-placement`, `data-delay`). The name before is still read, until the next minor version, and development names the new one.

## 0.2.1

### Patch Changes

- 2e2a984: A closed popup no longer makes the page slower to read. In Chromium, one closed tooltip, popover or menu was enough: after some changes of the page, a script that read a computed style made the browser lay the whole page out for that read. Now a popup asks for its place only from just before it opens until it has closed and faded out.
  
  While it is placed it has the attribute `data-vera-placed`. A `position-area` of your own still wins.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- 6da21c6: tooltip: the focus that a closing popover gives back to a trigger opens its tooltip once the close is over; Chromium threw "Invalid to show a popover during another show operation" to the page, and it stayed closed. menu, roving-focus: a closed menu with no item to reach is no longer warned of; it is said as it opens.

## 0.1.1

### Patch Changes

- 8161cc1: The package ships its public names as data, `components.json`: attributes with their words, functions, events, parts, states, tokens and entries, for a tool to read. `package.json` names it at `vera.surface`.
- 998ff70: Escape goes on to the page where only the pointer opened the tooltip or the card, over the page itself. It was taken there, so a page's own Escape needed a second press. In a dialog or a popover, and where the focus opened it, the first Escape is still its own. Its distance to the trigger has no specificity, so a class of yours changes it.
