# @vera-components/command-palette

## 0.2.5

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.4

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 4128cb1: In the `./kit` file, each part's look is in one rule where it was in two or three.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.3

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.2

### Patch Changes

- 27f6adb: `@vera-components/command-palette/structure` registers `<vera-command-palette>` with no look, for a page that styles it itself, and `@vera-components/command-palette/command-palette.css` is the look as a file, for a `<link>`.
  
  The look sets the room above the dialog by a property of its own; nothing moves.

## 0.2.1

### Patch Changes

- ecc135f: Enter while the list is `aria-busy="true"` waits for the answer and runs its first command. It ran the first one found for the text before. More typing, another key or closing forgets it; a command reached by the arrows runs at once.
- 06400ef: A `<vera-command-palette>` in a `popover` works as it does in a `<dialog>`: a menu with a text field at a button. It serves the nearest of the two around it. Its button, `showPopover()`, `show()` or the `shortcut` opens it with an empty text and focus in the field, and a command closes it before its click.
  
  One in a `popover` that is itself in a `<dialog>` served that dialog before, and serves the popover now.
- f69d97d: A command pressed in the same task the page wrote the list in runs as any other: the dialog closes first. It stayed open, and Enter ran the command that stood there before.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- 2d37504: `data-vera-look="none"` on something around a `<vera-command-palette>`, such as a `<vera-dialog>` with its look off, no longer takes its look: only the attribute on the element or inside it counts. If you relied on one attribute around it, put it on the element.
- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- 0f88a4e: A palette with nothing typed and nothing found, as one with `filter="none"` that the page has not filled yet, no longer has "No results" announced a second after it opens. A text that finds nothing is still said.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- 8b9324b: A page's reset (`* { margin: 0 }`) leaves the dialogs in the middle of the window, and the file browser's in a frame.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
