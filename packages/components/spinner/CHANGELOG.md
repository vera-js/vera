# @vera-components/spinner

## 0.2.5

### Patch Changes

- 6bb9aed: The kit file's `static dependencies` now says what the file needs whenever it runs, and a new line beside it, `static hydrationOptional = true`, says that a tag a server drew needs no script at all: not this file, not the renderer, not `@verajs/renderer/hydration`. Until now an empty list said the second thing and left the first unsaid, so a `<vera-spinner>` or a `<vera-icon>` with `src` that a script made on a page without the renderer drew nothing. Those two lists gain `@verajs/renderer`; the others name what the file imports. Read both as the class's own fields. `hydrationOptional` is never `false`: where it is absent, nothing is known.

## 0.2.4

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.3

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.2

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.1

### Patch Changes

- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
- 982c5bf: A spinner in a pending `<vera-button>` that has a `pending-label` says nothing: the button does, and both were said. One with no label there is no longer warned about in development (`spinner-silent`).
  
  `@verajs/hooks/announce`: `want` says nothing inside an element with `data-vera-speaks`, as inside one with `aria-busy="true"`, and `underBusy` answers true there. Write it on any element that says its wait itself. The button writes it on its control.
- 0d1f020: A plain `<span data-vera-spinner data-vera-wait="Loading results">` is all a spinner needs: `spinner.css` turns it, before any script too, and `@vera-components/spinner/plain` says its words, with no element of ours and no core. `<vera-spinner>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- d960129: `@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
