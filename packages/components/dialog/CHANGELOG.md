# @vera-components/dialog

## 0.2.6

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.5

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 4128cb1: In the `./kit` file, each part's look is in one rule where it was in two or three.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.4

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.3

### Patch Changes

- 382a678: An alert dialog does as its `dismiss` says. `dismiss="outside"` on a `<vera-dialog>` with `role="alertdialog"` closes it on a press outside, and `dismiss="ask"` asks at one; both were passed over there. **If you wrote either on an alert dialog and want no press outside to close it, take it off.** With no `dismiss` an alert dialog stays open as before, and so does `confirm({ danger: true })`.
- 6f183b8: `confirm()` asks with a plain `<dialog data-vera-dialog>` on a page that imports `@vera-components/dialog/plain` and links `dialog.css`, so it needs neither `<vera-dialog>` nor core. A page that has only the tag has its question as before.
- 8699ccd: `confirm({ …, wait: 800 })`: the confirm button can't be pressed until the question has been on the screen that long, and the first focus is on cancel. Off without it.
- 5389a8a: An open `<vera-dialog>` that is moved by an `append` of it stays a modal. It was left open as no modal, over a page that stayed locked.
- 5389a8a: `@vera-components/dialog/plain` gives your own `<dialog data-vera-dialog>` what `<vera-dialog>` does, with no element around it and no core: the platform's `commandfor` and `closedby`, `data-vera-open` to open it by an attribute, drawers by `data-vera-placement`, the page's lock, its name, focus back, a handle to drag. Nothing is set up for a dialog that is closed. `@vera-components/dialog/plain-ask` asks at each try to leave. `<vera-dialog>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the marks to write in its place.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.

## 0.2.2

### Patch Changes

- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.

## 0.2.1

### Patch Changes

- 13e886e: `@vera-components/dialog/structure` registers `<vera-dialog>` with no look, for a page that styles it itself, and `@vera-components/dialog/dialog.css` is the look as a file, for a `<link>`.
  
  `data-vera-look="none"` on a drawer now drops its slide too, so a page's own fade is seen as it closes. If you turned the look off and gave the drawer a transition of `translate` to have the slide, write its `translate` for `:not([open])` as well.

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
- abec7b0: dialog: `dismiss="ask"`, from a new entry, `@vera-components/dialog/ask`, imported in place of the plain one, asks the page at every try to leave: each Escape, press outside and, where the browser has `CloseWatcher`, phone's back fires a `cancel` that may be canceled, the second in a row too.
- 18671f4: dialog: in an engine whose `<dialog>` fires no `toggle` (before Chromium 132, Firefox 133 and Safari 26, so an iPhone on iOS 18), a dialog opened by its trigger writes the host's `open`, so taking it off closes the dialog; the page behind a modal does not scroll; and `dismiss="none"` holds. The element says `beforetoggle` and `toggle` itself there. A modal of the page's own over a `dismiss="none"` dialog has its Escape.

## 0.1.1

### Patch Changes

- 49c790e: `confirm({ title, body, confirmLabel, cancelLabel, danger, signal, parent })`, from the new entry `@vera-components/dialog/confirm`, asks in a `<vera-dialog>` of its own and answers with a promise of true or false. A dangerous question starts on its cancel button.
- ab181f0: The README's way to bind `open` opened the dialog when the value was `false`: it now shows the forms that work, `?open=${isOpen}` in a template and `open={isOpen ? '' : null}` in JSX.
- b2cb982: A centered dialog stays in the middle on a page whose reset takes every margin away (`* { margin: 0 }`, Tailwind's among them); it opened in the top left corner.
- d6d252a: `dismiss="none"`: Escape does not close the dialog, however often it is pressed; the page does, or a button in it.
- e7ad9c4: A part with `hidden` set is hidden. The sheet's own display had kept these on the page: a chip group and its list, a list of tabs, a pagination's form, a summary, an avatar's picture and a dialog's handle.
- 92d5dc6: A `<dialog>`, or a tree's list, that comes after the element is served. It was looked for once, as the element was set up.
