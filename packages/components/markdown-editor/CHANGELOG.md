# @vera-components/markdown-editor

## 0.2.2

### Patch Changes

- 68e607d: A mark on your own box around a `<textarea>` and its buttons, `<div data-vera-markdown-editor>`, does what `<vera-markdown-editor>` does: `@vera-components/markdown-editor/plain`, with no core. A button says its command as `data-vera-command="bold"`, the options and words are the tag's with `data-vera-` before them, and what were the tag's methods and its `plugins` are functions with the box first: `ready`, `setPlugins`, `format`, `insert`, `commands`, `select`, `selectionOf`, `reveal`, `receive`. `<vera-markdown-editor>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.

## 0.2.1

### Patch Changes

- 5113f14: Its menu of suggestions is built again with the shared rules of such a list in two parts. Nothing changes for a page: the same rules in the same order.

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
- d2f3017: `data-vera-look="none"` on something around a `<vera-combobox>` or a `<vera-mention-input>`, such as a `<vera-dialog>` with its look off, no longer takes their look, nor that of the Markdown editor's `./suggest` menu. Only the attribute on the element or inside it counts. If you relied on one attribute around them, put it on each.

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- d29b792: Undo no longer empties a text that your page put in after the editor was there: one that arrives in an empty editor nobody has written in is no undo step.
- 839db23: An editor in a frame that the page takes out, or in a window that is closed, ends with it. In Chromium it reported a ResizeObserver error at every frame from then on.
- e0ee718: A value your script writes on the textarea while the editor has focus is no longer lost at the next letter: the two are compared line by line and both kept, each an undo step of its own, and `change` is told only for what the person changed. No plugin's filter refuses part of such a value.
- aa3ff55: Marks on the words of a text, for comments, spelling or a checker's findings: the new `./marks` entry has `marks()` for a plugin, `setMarks`, `marksOf`, `goToMark` and `replaceMark`. They stay on their words while the text changes and are never in it.
- 05c4cd8: A new entry, `./place`: `placeOf(editor)` is where a person was, with what undo knows, as plain data, and `restorePlace(editor, place)` brings both back on the next page.
- 1403681: `receive(text, { from, undo })` puts in a whole text from outside beside what was typed since the text it was made from. Where the person changed the same line it writes nothing and answers where.
- 4261d44: Find and replace: the new `./search` entry gives a plugin CodeMirror's search panel in the shared look, and `openSearch(editor)` opens it from a button. `@codemirror/search` is an optional peer, needed only by that entry.
- 4eac253: Suggested changes, shown in the text and accepted or refused one by one or all at once: the new `./suggestions` entry has `suggestions()` for a plugin, `propose`, `setSuggestions`, `suggestionsOf`, `acceptSuggestion`, `refuseSuggestion` and `goToSuggestion`. The textarea's value has none of it until it is accepted.
- d9ece4e: Undo goes on where the element moves to another window, or is taken out and put back, with the same text in it.
- a65f8ec: A form around the editor hears one `input` for a change, from the textarea. The browser's own event for the editable area came to it as well, with no value to read: in every browser for the rich text editor, in Firefox and Safari for the other two.
- e08dc42: The textarea's `maxlength` counts what an edit came to, after the CodeMirror extensions of a plugin that rewrite edits: before, such a rewrite could pass it.
- e0ee718: `tasks` over lines where some are tasks already leaves those as they are, so a ticked one stays ticked. `heading` knows an underlined heading and takes its line of `===` or `---` off with the change. Neither they nor `quote` write in front matter. `insert()` of a text with Windows line breaks leaves the caret at its end.
- e6757bb: New commands: `tick` for the box of a task, `move-up` and `move-down` for a whole block. `selection`, `select(from, to)` and `reveal(at)`: read and set what is selected, and scroll to a place, without taking the focus. `commands()` lists every command with its keys and whether it is on. A code block set in deep, in a list in a list, is seen as one.
- d29b792: Typing `<div>` no longer adds `</div>`.
  
  What may break: a page that wants the closing tag gives `autoCloseTags` of `@codemirror/lang-html` in a plugin.
- 5ca3d21: Ctrl+Alt+1 to 6 (Command+Option on Apple platforms) make a line a heading of that level, and Ctrl+Alt+0 plain text. A plugin's `keys` may have `Alt`, and a value after the command's name.
- fda28cd: Each line is written in the direction of its own first letter, so a text of Arabic and English lines reads well. A `dir` on the textarea decides for all of them.
- 4099d0c: A new entry, `./link-card`: a card of the page's own under the link the caret is in, to open it, change its address or take it off. The `link` command takes an address as its value.
- 8f59610: A new entry, `./outline`: the headings as a list in a nav of the page's own, and the commands `section-up` and `section-down`, which move a heading with all that is under it.
- 0387f55: A new entry, `./pictures`: the pictures of the text are drawn in it, by addresses your page can change or refuse.
- feabe32: A new entry, `./paste`: a paste from a web page, Word or Google Docs becomes Markdown.
- 7f026ae: A new entry, `./suggest`: a menu at the caret, opened by any sign you name (`/`, `:`, `@`, `[[`), with your own items. It stays closed in code, unless a sign asks for it there (`inCode`).
- 9eed66d: `symbols="never"`: the Markdown signs are out of sight at the caret too. Keys take out what is seen, bold goes on over a space and over Enter, and no sign is left alone in the text. Its rules are an entry of their own, `./unseen`, loaded only where it is asked for. Of several spaces after a heading's `#` one is out of sight, not all.
- 05b8da1: A new entry, `./tables`: commands that add, delete and move the rows and columns of the table the caret is in, align a column, line the table up and delete it.
- 6f85e1f: A task in the text has a checkbox in the place of its `[ ]`, and a press ticks it.
- f7211f6: A new entry, `./typography`: the quotes of the text's language, dashes, an ellipsis and apostrophes as one types, and never in code, an address or a tag.
- dbe2f06: A new entry, `./uploads`: files pasted, dropped or chosen are sent by your function, shown on their way where they will stand, and written as pictures and links. `beforefiles` says where a file was dropped, not where the caret was, and which words were pasted beside it (`detail.text`). A `|` in a link's address no longer ends a table's cell.
