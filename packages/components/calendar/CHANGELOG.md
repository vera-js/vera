# @vera-components/calendar

## 0.2.2

### Patch Changes

- 7b17a9f: `@vera-components/calendar/structure` registers `<vera-calendar>` with no look, for a page that styles it itself, and `@vera-components/calendar/calendar.css` is the look as a file, for a `<link>`.

## 0.2.1

### Patch Changes

- b709d59: The month and year menus are 24px high or more in Safari on macOS too, where the engine put its own least height in place of ours.
- 8f69d9e: A day can carry a note: `calendar.note = (date) => ({ text: '••', label: '2 posts' })`, or null for none. The text is drawn under the number, a dot where there is none, and the label is added to the day's spoken name.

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

- 176c419: A `name` given as a property, as JSX gives it, names the form entry. The date was not sent.
- 9545364: `selection="range"` chooses a first and a last day, and `selection="multiple"` several. `week-numbers` begins each row with its ISO 8601 number, `months` shows up to 12 months side by side, and `month-menus` puts two selects in place of the title. A calendar emptied by a script stays empty when the page is gone back to.
- d960129: `@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
