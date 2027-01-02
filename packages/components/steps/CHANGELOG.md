# @vera-components/steps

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

- c0d2a4c: New: `./kit`, the same look as a component, such as `<vera-badge>` or `<vera-steps>`: one readable file with its CSS in `static styles`. It needs `@verajs/core` and `@verajs/styles`, which are optional peers: the import and the stylesheet of before need neither.

## 0.2.1

### Patch Changes

- bea8bd5: The options are `data-vera-orientation` on the list and `data-vera-status` on an item (before: `data-orientation`, `data-status`). The name before is still read, until the next minor version, and development names the new one.
- 228154f: The check, the sort triangles and the reveal button's dot are shapes, no longer characters. The select's buttons say `×` and the table's open row has a dash, which every font has. A page font that lacks a sign makes the browser look through the computer's fonts for it, which held up the first drawing. A page that gives its own check with `content` also takes the shape away: `border: 0; rotate: none; inline-size: auto; block-size: auto` (for the table's triangles, `clip-path: none; background: none`).
- 6b27252: A part for a word that a screen reader reads and nobody sees: `<span data-vera-part="said">done</span>` in a complete step. The README's example used a class of the page's own for it.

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
