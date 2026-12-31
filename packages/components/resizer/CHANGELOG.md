# @vera-components/resizer

## 0.2.5

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.
- d99abba: The README names the plural forms of the size's words as they are read: `data-vera-value-text-one`, `-few`, `-other` and so on.

## 0.2.4

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.
- 7d9cbaf: New: `./kit`, the same as a component, such as `<vera-popover>` or `<vera-copy-button>`: one readable file with its CSS in `static styles`; and `./behavior`, what this package does with no look. They need `@verajs/core` and `@verajs/styles`, which are optional peers: the import and the stylesheet of before need neither.

## 0.2.3

### Patch Changes

- 6b27252: README examples: the panels are `<div>`s and not a second `<main>`, and the icon's sprite example has its sprite.
- bea8bd5: The texts on the bar are `data-vera-value-text` and `data-vera-collapsed-text` (before: `data-value-text`, `data-collapsed-text`). The name before is still read, until the next minor version, and development names the new one.
- 7c47977: In a flex row, or a flex column with a height, a part grows no further than the row has room for: it stops where the others are at their own minimum. End goes to that limit, and `aria-valuemax` says it once it was met. A row that scrolls along, wraps or grows with its content has no such limit, as before.

## 0.2.2

### Patch Changes

- cb9603e: An arrow's step sizes are `data-vera-step-sizes="16 64"`. `data-vera-steps` is the mark of a list of steps, so a bar inside such a list took the mark for its sizes and said they were wrong, and a wrapper with sizes got the list's look. The old name is still read where it has a value, until the next minor version, and development names the new one.

## 0.2.1

### Patch Changes

- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- e5d7d17: `data-vera-steps="16 64"`, on a bar or on anything around it, gives the pixels an arrow moves it, and with Shift. Without it they are 10 and 50, as before.

## 0.1.1

### Patch Changes

- 8161cc1: The package ships its public names as data, `components.json`: attributes with their words, functions, events, parts, states, tokens and entries, for a tool to read. `package.json` names it at `vera.surface`.
