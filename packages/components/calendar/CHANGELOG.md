# @vera-components/calendar

## 0.2.7

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.6

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.5

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.4

### Patch Changes

- 797a979: A page's own `previousIcon` and `nextIcon` stand in the middle of their buttons. They stood on the line of the text, about a pixel too high.

## 0.2.3

### Patch Changes

- 1201573: `<vera-calendar>` fires `calendarday`, with the day and `pointer` or `keyboard`, after every press on a day that can be chosen, the chosen day again too: a page that shows the calendar in a popup closes it by this. `input` and `change` are as they were.
- b5831a0: `<vera-calendar>` takes your own icons for its two buttons: `previousIcon` and `nextIcon`, each a node or a template. The buttons keep their names, and a page that is right to left turns the icons.
- 28b115d: `<vera-calendar weekday-format="narrow">` writes the days over the columns as narrow as the language does. Without it they are short, as they were.
- 356477e: `<vera-calendar weeks="fit">` draws only the rows a month needs, four to six. Without it every month has six, as before, so nothing under the calendar moves as the month turns.
- 514f6c2: A press on the words of a `<label>` focuses the select, the calendar or the tree in a form (`@vera-components/tree/form`) it names, as it does a native field: a select's trigger, the calendar's day and the tree's item that Tab goes to. Before, the focus went nowhere. A select does not open for it.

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
