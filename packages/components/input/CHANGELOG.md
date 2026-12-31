# @vera-components/input

## 0.2.7

### Patch Changes

- 70262e7: `./behavior` gives the element its `value` property, as the tag has it, so the `./kit` file has it too: reading it says the current text, and writing it shows in the field. Without it a value that a script or a framework set was lost: a field made by a script and filled before it was added to its form was sent empty, and one in the page's HTML was sent with its old text. A `value` in the HTML was right. A copy of the file has the property by the update of the package.
- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.6

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.5

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.4

### Patch Changes

- 228154f: The check, the sort triangles and the reveal button's dot are shapes, no longer characters. The select's buttons say `×` and the table's open row has a dash, which every font has. A page font that lacks a sign makes the browser look through the computer's fonts for it, which held up the first drawing. A page that gives its own check with `content` also takes the shape away: `border: 0; rotate: none; inline-size: auto; block-size: auto` (for the table's triangles, `clip-path: none; background: none`).
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.2.3

### Patch Changes

- 372bcb3: `<vera-input shortcut>` shows a `data-vera-part="shortcut"` hint that comes after the input too, as when a parser or a framework adds it later. It stayed hidden.
- fe5d0dc: Marks on your own `<input>` do what `<vera-input>` does around it: `<input data-vera-input>` with `input.css` has the look and needs no script; the clear and reveal buttons, the caps-lock hint and the busy mark are yours to write beside it in an element with `data-vera-input-box`, and `data-vera-shortcut` is a key that goes to the field. `@vera-components/input/plain` works them, with no core; `@vera-components/input/plain-stepper` works a stepper of yours beside a number input. `<vera-input>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.2

### Patch Changes

- 5a4ec4a: `shortcut` leaves a key alone where a listener before it has moved the focus to a field for that key. A closed `<vera-select>` with a search line does so with a letter, and an input with `shortcut="s"` took the "s".
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.2.1

### Patch Changes

- 13e886e: `@vera-components/input/structure` registers `<vera-input>` with no look, for a page that styles it itself, and `@vera-components/input/input.css` is the look as a file, for a `<link>`.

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
- 2d37504: `data-vera-look="none"` on something around a `<vera-input>`, such as a `<vera-dialog>` with its look off, no longer takes its look: only the attribute on the element or inside it counts. If you relied on one attribute around it, put it on the element.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 3369a20: `<vera-input type="email" name="e" />` in JSX rendered a plain text input with no name, so the form never sent it: `name`, `type`, `value`, `placeholder` and `autocomplete` were read only as attributes, once. `name`, `type`, `placeholder` and `autocomplete` are now properties too, and the input the element renders follows them when they change (an `<input>` you wrote yourself is never written with them). `el.value` is new: the current text of the input inside, yours or the rendered one, read and written as on a plain input, with no event. The `value` attribute, or a `value` given before the element is first drawn, is the rendered input's default text, which a form reset returns to. The development warning `input-host-changed` is gone with what it warned about.
- 19907fe: `shortcut="/"` (or `"Mod+K"`) on `<vera-input>` moves focus to the input at that key, never while somebody types elsewhere and never where the input can take no focus. A `<kbd data-vera-part="shortcut" hidden>` of yours inside it shows the key. The README has a recipe for a new password's strength, from your page's own check.
- d960129: `@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
