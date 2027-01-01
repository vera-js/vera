# @vera-components/inline-edit

## 0.2.5

### Patch Changes

- 326f4fe: A server writes the mark on your own element inside the tag, so it has its look before the script comes and with none: `data-vera-avatar` on the image, `data-vera-button` and the variant, appearance, scale and shape on the control, `data-vera-checkbox`, `data-vera-inline-edit`, and `data-vera-switch` with `role="switch"`. In HTML that nothing renders, write the same marks yourself; each README says which. On a button, a mark that says what the tag says follows the tag from then on. Any other mark that was in the HTML is yours: an input moved out of its tag keeps it, and a switch keeps its `role="switch"`. An avatar's goes with the image's tag, since its value is the image's state.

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

- 6072f4e: `data-vera-look="none"` on the element drops the look too. Before, it counted only on the field.
- fe5d0dc: A mark on your own `<input>` or `<textarea>`, `data-vera-inline-edit`, does what `<vera-inline-edit>` does around it: `inline-edit.css` draws it as text with no script, and `@vera-components/inline-edit/plain`, with no core, saves it on Enter or as it is left, puts it back with Escape, and sends `inlineeditsave` from it. A save and a cancel button name the field in `aria-controls`, and so may any other: the focus in one is still in the field. `<vera-inline-edit>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- abccdd0: `@vera-components/inline-edit/structure` registers `<vera-inline-edit>` with no look, for a page that styles it itself, and `@vera-components/inline-edit/inline-edit.css` is the look as a file, for a `<link>`.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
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

- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2
