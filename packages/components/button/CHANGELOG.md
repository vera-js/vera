# @vera-components/button

## 0.2.8

### Patch Changes

- 326f4fe: A server writes the mark on your own element inside the tag, so it has its look before the script comes and with none: `data-vera-avatar` on the image, `data-vera-button` and the variant, appearance, scale and shape on the control, `data-vera-checkbox`, `data-vera-inline-edit`, and `data-vera-switch` with `role="switch"`. In HTML that nothing renders, write the same marks yourself; each README says which. On a button, a mark that says what the tag says follows the tag from then on. Any other mark that was in the HTML is yours: an input moved out of its tag keeps it, and a switch keeps its `role="switch"`. An avatar's goes with the image's tag, since its value is the image's state.

## 0.2.7

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.6

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 4128cb1: In the `./kit` file, each part's look is in one rule where it was in two or three.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.5

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.4

### Patch Changes

- 602ecd2: A toggle shows whether it is on. A filled `<vera-button>` with `aria-pressed="false"` is soft now, and has its full color at `"true"`; it looked the same both ways. An outlined or plain one gets a light tint and a full edge while it is on. One with `role="radio"` shows `aria-checked` so too. In a button group a pressed button of the page's own gets a tint and an edge of `--vera-accent`, where it had no look, and in a `<vera-toolbar>` too, with a checked radio, where it had the pale `--vera-hover`. The color of its words stays the page's. A `<vera-button>` in a toolbar keeps its own look.
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.2.3

### Patch Changes

- aff3102: The words of a brand button read at 4.5 to 1 or more on a light page while the pointer is on it, too: its hover tint is 8%, before 10%, and a filled one hovers at 94% of its color, before 90%. They were at 4.4 and 4.3 to 1.
- 79b6b09: `@vera-components/button/plain` gives your own `<button data-vera-button>` or `<a data-vera-button>` what `<vera-button>` does, with no element around it and no core: `data-vera-wait="Saving"` refuses every press and submit, keeps focus and width, turns a mark over the label and is said to a screen reader, and `data-vera-done` is said when it ends. `<vera-button>` now says a `done-label` written in the same step that takes `pending` off.
- 018a46f: `<vera-button>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the marks to write on your own button in its place, with `@vera-components/button/plain`.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
- 982c5bf: A spinner in a pending `<vera-button>` that has a `pending-label` says nothing: the button does, and both were said. One with no label there is no longer warned about in development (`spinner-silent`).
  
  `@verajs/hooks/announce`: `want` says nothing inside an element with `data-vera-speaks`, as inside one with `aria-busy="true"`, and `underBusy` answers true there. Write it on any element that says its wait itself. The button writes it on its control.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.2

### Patch Changes

- 3e3b82a: A size you write on your own control, `<button data-vera-button="sm">`, stays when the `<vera-button>` around it has no `scale`: it was emptied.
- 57ebeb1: A button in a row too narrow for it keeps its icon and its words: it had a least width, and any least width lets a flex row squeeze a button under its content, so the icon went to nothing and the words ran into the next button. It is at least 24 CSS px wide by its padding now, which is 11px where it was less, in text under 12.6px. `shape="square"` and `"circle"` keep their size as before.

## 0.2.1

### Patch Changes

- 13e886e: `@vera-components/button/structure` registers `<vera-button>` with no look, for a page that styles it itself, and `@vera-components/button/button.css` is the look as a file, for a `<link>`.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- c56c17d: With `data-vera-look="none"` the mark of a pending button stands over the button. It stood in the middle of the page, or of the nearest box with a `position`.
- 809a22f: `<vera-button pending-mark="none">` draws no pending mark and leaves the label in sight, for a label that says itself what is under way. The press is refused, the focus stays and the wait is said as before.
- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2
