# @vera-components/markdown-editor

## 0.3.0

### Minor Changes

- ccaf078: **Breaking: the names that said "picture" say "image".** The `<picture>` element is not meant and stays.
  
  - **image-cropper:** the part `data-vera-part="picture"` is `data-vera-part="image"`, in your markup and your CSS. A copy of the `./kit` file needs it in its `static styles`, wherever `[data-vera-part="picture"]` stands.
  - **lightbox:** `data-vera-href="picture"` on an action is `data-vera-href="image"`.
  - **markdown-editor:** the entry `./pictures` is `./images`, its `pictures()` is `images()`, `PictureOptions` is `ImageOptions`, and what it draws is `data-vera-part="image"`. `./pictures` is gone.
  
  In the first two a development build says so where it meets an old name. With the old one the cropper makes no crop, so change the markup of your pages in the same step as the package.

### Patch Changes

- 72bc787: An image is called an image, and no longer a picture, in messages and docs, as in the avatar, the image, the cropper and the lightbox before.

## 0.2.8

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.
- 3b7c76b: With `symbols="never"`, a word that a keyboard corrects away from the caret leaves the caret where it is. With a space already typed behind the word, the caret came to stand before that space, and the next letter with it. With the caret behind the end of a code block, a longer word further up in the text was lost, and signs of the block were written under it.

## 0.2.7

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.
- ffc79df: With `symbols="never"`, a letter typed behind the end of a code block begins a paragraph under the block. It became part of that line, so the block had no end and all that stood below it was code.

## 0.2.6

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 559e274: Fixed, with `symbols="never"`: the end of a code block typed by hand came twice, since the editor writes it too since 0.2.5, and the one left over made code of all that stood below it. A typed end takes the place of the one that is there. Update if you use 0.2.5.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.5

### Patch Changes

- 239f400: **More signs turn when they are finished, with `symbols="never"`**, each in a step of its own that one undo takes back: `> `, `+ `, `3. ` and any number of one or two digits, `- [ ] ` and `- [x] `, `***` alone in its line, `__bold__`, `***both***`, code between two or more backticks, `[words](address)` and `![words](address)`, three backticks or `~~~` with Enter, and a table with its line of dashes, whose next rows may be written by hand under it. They stayed letters since 0.2.3. `2*3*4`, `2024. A year`, `#1`, `-5` and `<b>` stay as typed, as before.
  
  **`__init__` by itself turns bold now**, as nothing tells it from `__bold__`; one undo brings it back. `my__init__x` and `a.__init__` stay.
  
  A sign that stays a letter is written so that every reader takes it for one: `\<!-- note -->` and not `<!-\- note -->`, and every backtick of a run gets its `\`.

## 0.2.4

### Patch Changes

- 465a679: Words of a form were left out where a field had certain names, with nothing said: a form gives a field named `nodeType` or `childNodes` in place of its own property. The rich text editor holds such a form whole, as your HTML, beside a plugin that reads forms too; a field called `name` or `title` changes nothing. A paste in either editor keeps its words whatever the page's fields and pictures are called: in Firefox and WebKit a picture named `body` had left the paste out. The scheduler reads an event's own words the same way.

## 0.2.3

### Patch Changes

- ae7d615: `@codemirror/view` is 6.44.5 or newer. With an older one the editor could keep a wrong height for a line with something hidden in it, such as a row of a table that is typed in as one, and a press then put the caret in the row beside it.
- 517e4ef: Ctrl+Shift+Z redoes on Windows too, as it does elsewhere. In the Markdown editor a plugin's key may be a named one, such as `Mod-Enter`, which was never heard. A key is written by its own name, `Enter` and not `enter`.
- c39c1f6: The types `MarkdownEditor`, `Live` and `SuggestionsChangeDetail` are interfaces now. A `Live` or a `SuggestionsChangeDetail` no longer passes for a `Record<string, unknown>`: hand over a copy, `{ ...it }`, where one is asked for. The members of all three are the same.
- 2a21ec0: Enter on an empty item or quote line, which ends the list or the quote, now leaves an empty line before what you write next, so a page shows it as a paragraph of its own and not as more of the item. What hung under the item stays a list. With `symbols="never"`, Backspace at the start of an item or a quote does the same.
- 300ad08: `linkCard({ opens: (address) => boolean })` says which addresses the link card opens, such as only the web and mail. One it refuses is still shown. Left out, all open that did before, and one that would run something never does.
- 6c7d807: The Markdown editor has a small look for bold, italic, strikethrough, headings and code, which had none until a page styled them. It is in `@layer vera`, so your own rules win, and `data-vera-look="none"` leaves it out.
- c4c54cf: With `symbols="never"`, a `|` typed in a cell of a table, or pasted there with no line break, is a letter there, written `\|`. It ended the cell, and the last one of the row was lost to a page.
- 2f0e902: With `symbols="never"` a table is typed in as a table, by a new entry that is loaded where the text has one: `@vera-components/markdown-editor/cells`. With no bundler, map it beside `./unseen`; without it a table shows its signs where the caret is in it, as before. Where the text has a table the editor waits for that entry before it opens, 300 ms at most, so the page under it does not move. With `tab-indents`, Tab in the last cell writes a new row.
- e690390: With `symbols="never"`, a copy or a cut keeps its looks: HTML for a mail, a page or a word processor, the words as they are seen for a plain text, and the Markdown for an editor of ours. A paste of such a copy keeps the looks in every mode, without the entry for rich pastes. Before, the signs nobody had seen came along.
- bd9d565: `symbols="never"` draws what a line begins with: bullets and numbers for a list, a bar for a quote, a line for `---`, and no `===` under a heading. Backspace takes each whole, and the caret stands behind it. New parts to style: `bullet` and `divider`.
- 85eb56e: With `symbols="never"`, bold, italic and strikethrough pressed with nothing chosen are for what is typed next, as in a word processor, and the button says so at once. Pressed again they end there. Before, the word beside the caret was styled, or nothing happened.
- 7854463: With `symbols="never"`, Enter begins a paragraph: it writes the empty line Markdown needs, drawn as a small gap that the caret passes. One line break was one paragraph on a page, though two were seen. Shift+Enter is the single line break. Backspace at a paragraph's start and Delete at its end join the two in one press.
- 88c54a9: With `symbols="never"`, signs that are typed stay as typed: `2*3*4` lost its stars, and `2024. A year` became a list. Where Markdown would read a sign, a `\` is written before it, out of sight. `**bold**`, `*italic*`, `~~struck~~`, code, `- `, `1. `, `# ` and `---` turn when they are finished, and one undo brings the signs back.
- 8c2e126: `./paste` keeps the words that stand in a list beside its items, and a table's caption, which it lost. A code block with an element or a table's row for each line keeps its lines. It leaves out what a code block has that nobody sees (a script, a style, a drawing) and buttons, except one that is all a heading has, keeps the words of a nested table's cells apart, and takes an emoji that a page draws as a picture as the emoji.
  
  With `symbols="never"` a task has its checkbox, as it has without.
- 5cec97b: With `./pictures` and `symbols="never"`, Backspace right behind a picture and Delete right before it take the whole picture, as one step to undo. They took the last or the first sign of its address, and left the rest as text.
- 8a5c772: New: `raw`, from `@vera-components/markdown-editor/raw`, a plugin that leaves stretches of your own language, such as `{{ title }}`, as they are: no star in one is read as Markdown. Your function says where each ends. A plugin may bring rules for the parser of Markdown, as `syntax`.
- 59d4462: Enter in a cell of a table goes to the cell below, and from the last row to a line of its own under the table. It cut the row in two. At the end of a row's line it is still a line break, for the next row, except with `symbols="never"`. Undo takes the new line back in one step.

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
