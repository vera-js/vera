# @vera-components/button-group

## 0.2.3

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.2

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.
- 7d9cbaf: New: `./kit`, the same as a component, such as `<vera-popover>` or `<vera-copy-button>`: one readable file with its CSS in `static styles`; and `./behavior`, what this package does with no look. They need `@verajs/core` and `@verajs/styles`, which are optional peers: the import and the stylesheet of before need neither.

## 0.2.1

### Patch Changes

- bea8bd5: The options on the group are `data-vera-orientation` and `data-vera-toggles` (before: `data-orientation`, `data-toggles`). The name before is still read, until the next minor version, and development names the new one.
- 602ecd2: A toggle shows whether it is on. A filled `<vera-button>` with `aria-pressed="false"` is soft now, and has its full color at `"true"`; it looked the same both ways. An outlined or plain one gets a light tint and a full edge while it is on. One with `role="radio"` shows `aria-checked` so too. In a button group a pressed button of the page's own gets a tint and an edge of `--vera-accent`, where it had no look, and in a `<vera-toolbar>` too, with a checked radio, where it had the pale `--vera-hover`. The color of its words stays the page's. A `<vera-button>` in a toolbar keeps its own look.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

## 0.1.1

### Patch Changes

- 8161cc1: The package ships its public names as data, `components.json`: attributes with their words, functions, events, parts, states, tokens and entries, for a tool to read. `package.json` names it at `vera.surface`.
