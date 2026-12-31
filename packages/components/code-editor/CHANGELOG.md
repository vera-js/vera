# @vera-components/code-editor

## 0.1.7

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.1.6

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.1.5

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.1.4

### Patch Changes

- c39c1f6: The types `CodeEditor`, `Live` and `SuggestionsChangeDetail` are interfaces now. A `Live` or a `SuggestionsChangeDetail` no longer passes for a `Record<string, unknown>`: hand over a copy, `{ ...it }`, where one is asked for. The members of all three are the same.
- ae7d615: `@codemirror/view` is 6.44.5 or newer. With an older one the editor could keep a wrong height for a line with something hidden in it, such as a row of a table that is typed in as one, and a press then put the caret in the row beside it.
- 517e4ef: Ctrl+Shift+Z redoes on Windows too, as it does elsewhere. In the Markdown editor a plugin's key may be a named one, such as `Mod-Enter`, which was never heard. A key is written by its own name, `Enter` and not `enter`.

## 0.1.3

### Patch Changes

- e37ddad: A mark on your own box around a `<textarea>`, `<div data-vera-code-editor>`, does what `<vera-code-editor>` does: `@vera-components/code-editor/plain`, with no core. Its options are `data-vera-tab-indents`, `data-vera-no-line-numbers`, `data-vera-folding`, `data-vera-wrap` and `data-vera-load`, and what were the tag's methods and its `plugins` are functions with the box first: `ready`, `setPlugins`, `setProblems`, `select`, `selectionOf`, `reveal`, `receive`. `<vera-code-editor>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.

## 0.1.2

### Patch Changes

- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.

## 0.1.1

### Patch Changes

- 93d1e78: `selection`, `select(from, to)` and `reveal(at)`: read and set what is selected, and scroll to a place, without taking the focus.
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
