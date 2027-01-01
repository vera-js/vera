# @vera-components/tree

## 0.2.7

### Patch Changes

- a128f5b: Rendered on a server, a closed branch is `hidden="until-found"`, so find-in-page opens it in the served page too. It was written with a plain `hidden`, which the script then left alone.

## 0.2.6

### Patch Changes

- 2f6f7f0: In the `./kit` file, the field of a rename in a tree with `selection="checkbox"` starts its text where the label's stood, behind the box, as the tag's own does. It stood 20 px before it. A copy of the file needs the rule by hand, as the last one of `static styles`:
  
  ```css
  :host([selection="checkbox"]) [data-vera-part="tree"] [role="treeitem"][aria-checked] > [data-vera-part="rename"] {
    max-inline-size: calc(100% - 2.5em - 1px);
    margin-inline-start: calc(2.5em + 1px);
  }
  ```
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

- 514f6c2: A press on the words of a `<label>` focuses the select, the calendar or the tree in a form (`@vera-components/tree/form`) it names, as it does a native field: a select's trigger, the calendar's day and the tree's item that Tab goes to. Before, the focus went nowhere. A select does not open for it.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
- fbe4fa0: `tree.isOpen = (item) => boolean` answers whether a folder starts open, such as from what was open the last time. It is asked once for each folder with no `aria-expanded`, before it is first drawn. A lazy folder it opens fires `treeload`.
- 729de46: A mark on your own nested list, `<ul data-vera-tree>` or `<ol>`, does what `<vera-tree>` does around it: `@vera-components/tree/plain`, with no core, and `tree.css`, new. The methods are functions of that import, with the list first: `filter`, `rename`, `expand`, `moveInto`, `takeDrag`, and `allowMoves` for `mayMove`. `@vera-components/tree/plain-form` beside it makes a list with `data-vera-name` a field of its form. `<vera-tree>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- 9e2bfa4: A closed branch's chevron points to the left in a right-to-left page. Its rule asked for an element between `<vera-tree>` and its list, where there is none, so it pointed to the right.
- aab0d5b: `beforetreeselect` and `treeselect` say what was asked for: `detail.kind` is `'one'`, `'toggle'`, `'range'` or `'all'`, and `detail.from` the item a range began at. A page that wants a range to replace what was chosen can make its own from it.
  
  While items are dragged, each has `data-vera-dragging`.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.2

### Patch Changes

- a8e4c8b: In forced colors (a high contrast theme) the text of the selected row can be read in Chrome. The browser put a plate of the page's background behind it, and in some themes that is the color of the text.

## 0.2.1

### Patch Changes

- 06c1882: `tree.mayMove` gets a fourth argument, `reason`: `'pointer'` for a drag and its drop, `'keyboard'` for Ctrl+V and Alt with an arrow, as `beforetreemove` names it. A move refused by a key fires no event, so a page that shows why it refused can now tell a key from a drag, which asks at every place it comes to. A function with three arguments goes on as it is.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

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
- 6718e94: `tree.mayMove = (to, before, items) => boolean` says where a person may move items. It is asked at each place a drag comes to and at its drop, at Ctrl+V and at Alt with an arrow, before `beforetreemove`. A refused place shows no mark, and a refused key says "Not moved". `moveInto` does not ask it.
  
  A closed branch that is refused, by `mayMove` or by the `may` of `takeDrag`, now opens under a drag that stays on it, as an allowed one does: it can hold a branch that is allowed.
- e31646a: In WebKit an item of a tree, or an event of a scheduler that is no link, can be dragged right after another drag. The first press after a drag comes there as a `pointermove`, not a `pointerdown`, so every second drag did not begin.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 92d5dc6: A `<dialog>`, or a tree's list, that comes after the element is served. It was looked for once, as the element was set up.
- 65ec0a0: Items move between two items. `movable="between"` lets a drag go before or after an item as well as into a branch, with a line at the place, and Alt with an arrow moves the focused item, or the selected ones, up, down, into the branch above or out. `moveInto(items, branch, before)` takes the item to put them in front of, or `null` for the end, `before` is told in `beforetreemove`, `treemove` and `treedrop`, and `takeDrag`'s `may` is asked with it. `placed-message` says the place. A bare `movable` is as it was.
  
  A button in a label with `tabindex="-1"` and `aria-hidden="true"` is pressed without taking the focus, choosing the item or starting a drag, and what is `aria-hidden` in a label is no part of the name that typing, the filter and the messages use.
- 46b7134: With `@vera-components/tree/form`, a named `<vera-tree selection="checkbox">` is a form field: it submits the value of each checked item that has no items in it, `required` asks for one, and a reset and a restore bring the checks back.
- f9fe3d8: `selection="checkbox"` draws a checkbox on every item of a `<vera-tree>`. A branch is checked, unchecked or mixed as its items are, and a press or Space on it checks everything in it that is not hidden or disabled. Write `aria-checked="true"` on an item or a branch to serve it checked, and hear `beforetreeselect` and `treeselect` as in the other selecting trees.
- 656271b: A branch with nothing in it looks and acts as a leaf: it has no arrow and no `aria-expanded` (it had both), `expand` answers `false` for it, and it is still a place to move items into. With its first item it is an open branch. A lazy branch that has yet to load is as it was, and one that loaded nothing is such a leaf. The file browser's `refresh()` still reads a folder again that had no folder in it.
- 0bded55: Three faults. An `aria-disabled` item could be chosen by a press, a key, a range or Ctrl+A, and one chosen out of sight lost its choice to Ctrl+A. Space held down chose an item on and off in turn, and without `selection` Space or Enter opened and closed a branch in turn; each now does so once. With `@vera-components/tree/form`, a list that came after the element never became a form field, so its choice was not sent.
- e2dd682: With `@vera-components/tree/form`, a `name`, `required`, `selection` or `required-message` given as a property, as JSX gives it, stays after a choice, a reset and a restore. The first choice lost them, so nothing was sent. `required={false}` and a name of `undefined` are none.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
