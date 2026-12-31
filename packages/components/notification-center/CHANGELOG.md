# @vera-components/notification-center

## 0.2.6

### Patch Changes

- 82d16ec: In the `./kit` file, a popup that fits on neither side of its button slides into the window, as the tag's own does. The rule for it stood behind a selector, where a browser drops it. In a copy of the file, take `:host` or `:where(:host)` out of the line that says `@position-try --vera-slide {`.
- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.5

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.4

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.3

### Patch Changes

- b5e889d: Built again with the popup placement rule it shares with the menu, popover, hover card and tooltip, which can now name their side by another attribute. Nothing changes for a page.
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.2.2

### Patch Changes

- 2e2a984: A closed popup no longer makes the page slower to read. In Chromium, one closed tooltip, popover or menu was enough: after some changes of the page, a script that read a computed style made the browser lay the whole page out for that read. Now a popup asks for its place only from just before it opens until it has closed and faded out.
  
  While it is placed it has the attribute `data-vera-placed`. A `position-area` of your own still wins.
- f0a0305: In a shadow root the focus goes back to the button, or to what had it before, when the popover closes with the focus inside. Chromium gives it back in a document and loses it in a shadow root, at Escape and at every other close.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.1

### Patch Changes

- 34b73aa: `@vera-components/notification-center/structure` registers `<vera-notification-center>` with no look, for a page that styles it itself, and `@vera-components/notification-center/notification-center.css` is the look as a file, for a `<link>`.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- 15859a7: An empty list has no margin or padding of the browser's, so the popup does not move when the first notification comes.
- 2d37504: `data-vera-look="none"` on something around a `<vera-notification-center>`, such as a `<vera-dialog>` with its look off, no longer takes its look: only the attribute on the element or inside it counts. If you relied on one attribute around it, put it on the element.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
