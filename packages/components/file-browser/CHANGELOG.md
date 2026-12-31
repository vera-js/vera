# @vera-components/file-browser

## 0.2.4

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.3

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 4128cb1: In the `./kit` file, each part's look is in one rule where it was in two or three.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.2

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.1

### Patch Changes

- c39c1f6: The type `FileBrowserHost` is an interface now, with the same members.
- 228154f: `<vera-file-browser>` draws a folder and a file as pale shapes in the text color, in place of two emoji, which looked different on each system. Each is a part, `folder` or `file`, for a page that wants its own picture there; an item's `thumbnail` stands in it as before. The README says how to give them a color, a size or a picture of your own.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- Updated dependencies [39e754b]
- Updated dependencies [a2b41b1]
- Updated dependencies [6da21c6]
- Updated dependencies [6718e94]
- Updated dependencies [e31646a]
  - @vera-components/listbox@0.2.0
  - @vera-components/menu@0.2.0
  - @vera-components/tree@0.2.0
  - @vera-components/breadcrumb@0.2.0

## 0.1.1

### Patch Changes

- 8b9324b: A page's reset (`* { margin: 0 }`) leaves the dialogs in the middle of the window, and the file browser's in a frame.
- 656271b: A branch with nothing in it looks and acts as a leaf: it has no arrow and no `aria-expanded` (it had both), `expand` answers `false` for it, and it is still a place to move items into. With its first item it is an open branch. A lazy branch that has yet to load is as it was, and one that loaded nothing is such a leaf. The file browser's `refresh()` still reads a folder again that had no folder in it.
