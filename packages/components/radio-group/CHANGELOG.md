# @vera-components/radio-group

## 0.2.6

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.5

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.4

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.3

### Patch Changes

- a874c94: The README has you write the role on your own element (`role="radiogroup"` on the fieldset, `toolbar` around chips, `list` on a sortable `<ul>`), so a screen reader has it before the script has run. Nothing changes where you leave it out: the import writes it, a frame after the element is added.

## 0.2.2

### Patch Changes

- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
- b67a2bf: In Safari's engine, moving the focus anywhere on a page with `<vera-radio-group>`'s look no longer restyles the page: on 6,000 elements a change of focus took about 0.5 ms more than without it.
- bfec6da: A mark on your own fieldset, `<fieldset data-vera-radio-group>`, does what `<vera-radio-group>` does around it: `radio-group.css` has the looks with no script (`data-vera-appearance`, `data-vera-orientation`), and `@vera-components/radio-group/plain`, with no core, the arrows on every engine, the states, `data-vera-readonly` and `data-vera-deselect`. `<vera-radio-group>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- 3789f2d: A segmented `<vera-radio-group>` that nobody is using no longer makes Chrome lay the page out again when a script writes a custom property on the root and reads a style. There its pill slides while the pointer is over the group or the focus is in it. A choice your code makes while it is not in use moves the pill at once.

## 0.2.1

### Patch Changes

- d4baabc: `@vera-components/radio-group/structure` registers `<vera-radio-group>` with no look, for a page that styles it itself, and `@vera-components/radio-group/radio-group.css` is the look as a file, for a `<link>`.
- 1500902: READMEs: how to put your own look on our components, in a layer after `vera`, and what to keep; and how to act on Space or Enter on the radio that is chosen already.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.
