---
title: Markdown editor
entry-id: veramarkdo
entry-type: component
status: published
summary: An editor for Markdown that shows the formatting as people write.
package: markdown-editor
---
## Write it

Put a `<textarea>` inside `<vera-markdown-editor>`, with buttons for the commands you want.

```html
<form>
  <label for="body">Text</label>
  <vera-markdown-editor>
    <div role="toolbar" aria-label="Formatting">
      <button type="button" data-format="bold" aria-pressed="false">Bold</button>
      <button type="button" data-format="heading" value="2" aria-pressed="false">Heading</button>
      <button type="button" data-format="link">Link</button>
    </div>
    <textarea id="body" name="body" rows="8"></textarea>
  </vera-markdown-editor>
</form>
```

- The textarea is your form's field, and its value is plain Markdown. Read it, and listen to its `input`, as usual.
- The editor uses CodeMirror, which npm installs with it. It loads when the textarea comes into view, or at once with `load="eager"`.
- With no script, or if the editor can't load, people get the plain textarea.

## Choose the buttons

`data-format` is the command: `bold`, `italic`, `strike`, `code`, `link`, `heading`, `bullets`, `numbers`, `tasks`, `tick`, `quote`, `divider`, `table`, `indent`, `outdent`, `move-up` or `move-down`. A second press takes a format off. `tick` checks the box of a task, and the two moves take a paragraph or a list item past the one beside it.

A button's `value` is the heading's level, how many columns a table has, or a link's address. Level 0 makes a heading plain text again. With `aria-pressed`, a button shows whether its format is on.

## Show or hide the Markdown signs

The signs, such as `**`, show only where the cursor is. `symbols` shows them all the time.

```html
<vera-markdown-editor symbols load="eager">…</vera-markdown-editor>
```

`symbols="never"` hides them at the cursor too, for people who don't know Markdown. The text is still Markdown.

```html
<vera-markdown-editor symbols="never" load="eager">…</vera-markdown-editor>
```

- Backspace takes out the letter you see. The signs go with the last letter inside them.
- Text typed right after a bold word is bold too. After a space it is plain.
- A link's address is hidden, so add the card for a link (below), which shows and changes it.
- Some signs still show: those of lists, quotes and code blocks, and a table while the cursor is in it.

## Know the keys

- Ctrl+B is bold, Ctrl+I is italic, Ctrl+K is a link and Ctrl+Shift+X is strikethrough. Use Command on a Mac.
- Ctrl+Alt+1 to 6 makes a heading of that level, and Ctrl+Alt+0 plain text. On a Mac it is Command+Option.
- Enter in a list starts the next item. On an empty item it ends the list.
- Pasting an address over selected words makes them a link. Ctrl+Shift+V pastes as plain text.
- A task has a checkbox. A press on it ticks the task in the text.
- Tab leaves the editor. With `tab-indents` it indents a list instead, and Escape then Tab leaves.

## Upload files

Add the `uploads` plugin and give it a function that sends a file and returns its address. Set `plugins` before the editor loads. If you use several plugins, put them all in one list.

```js
import { uploads } from '@vera-components/markdown-editor/uploads';

editor.plugins = [
  uploads({
    upload: async (file, { signal }) => {
      const answer = await fetch('/files', { method: 'POST', body: file, signal });
      if (!answer.ok) throw new Error(answer.statusText);
      return (await answer.json()).url;
    },
  }),
];
```

- It takes pasted files. Add `accepts-files` to the element to take dropped ones too. For a file field of your own, call `uploadFiles(editor, input.files)` from the same import.
- While a file is on its way, its place in the text says so, and people write on. Then an image becomes a picture and any other file a link.
- A file that fails says so, with a button to try again and one to give up.
- `takes: (file) => file.type.startsWith('image/')` takes only images. For a progress bar, call `onprogress` with a number from 0 to 1. It comes beside `signal`.
- A file on its way is not in the textarea's value. Before you save, `uploadsOf(editor)` lists those that are missing. `uploadschange` comes when that changes.

To handle files yourself, listen for `beforefiles`. The files are in `detail.files`, and their place is in `detail.at`. Call `preventDefault()`, and then `insert(text, at)` with the Markdown to add.

## Show pictures in the text

```js
import { pictures } from '@vera-components/markdown-editor/pictures';

editor.plugins = [pictures({ address: (written) => new URL(written, 'https://my.site/posts/').href })];
```

- A picture is drawn in place of its Markdown. With the cursor in it, the Markdown shows too. A press selects it, and Backspace deletes it.
- `address` gets the address in the text and returns the one to load. Return `null` to load none. Leave `address` out to load each as it is written.
- If `address` throws, that one picture stays text, and the console shows the error. `new URL` throws while someone types `http://`.
- A picture from another site tells that site that someone opened the text. If people write texts for each other, return `null` for those.

## Edit a table's rows and columns

```js
import { tableTools } from '@vera-components/markdown-editor/tables';

editor.plugins = [tableTools()];
```

Then add buttons to the element. They work on the table the cursor is in.

```html
<button type="button" data-format="row-after" aria-disabled="true">Add row</button>
<button type="button" data-format="column-after" aria-disabled="true">Add column</button>
<button type="button" data-format="align-center" aria-pressed="false">Center</button>
```

| To | Commands |
| --- | --- |
| Add | `row-before`, `row-after`, `column-before`, `column-after` |
| Move | `row-up`, `row-down`, `column-left`, `column-right` |
| Delete | `row-delete`, `column-delete`, `table-delete` |
| Align a column | `align-left`, `align-center`, `align-right` |
| Line up the Markdown | `table-tidy` |

The header row stays first, and can't be deleted alone. With `aria-disabled`, a button shows when its command has nothing to do.

## Show a card for a link

While the cursor is in a link, the card shows where it goes. People can open it, change the address or take the link off.

```js
import { linkCard } from '@vera-components/markdown-editor/link-card';

editor.plugins = [linkCard()];
```

The card is your own HTML, in the element after the textarea. Leave out any part you don't want.

```html
<div data-vera-part="link-card" role="group" aria-label="Link" hidden>
  <a data-vera-part="link-address" target="_blank" rel="noopener noreferrer"></a>
  <input data-vera-part="link-input" aria-label="Address">
  <button type="button" data-format="link">Unlink</button>
</div>
```

Enter in the field changes the address, and Escape goes back to the text. Give the field no `name`, or your form sends it.

## Show an outline

The outline lists the text's headings, and a press goes to one. It needs an empty `<nav>`, anywhere on your page.

```html
<nav id="outline" aria-label="Outline"></nav>
```

```js
import { outline } from '@vera-components/markdown-editor/outline';

editor.plugins = [outline(document.querySelector('#outline'))];
```

The heading that the cursor is under has `aria-current="location"`, for your style. The plugin also adds two commands for buttons, `section-up` and `section-down`. They move a heading with everything under it.

## Open a menu while typing

A sign opens a menu at the cursor: `/` for blocks, `:` for emoji, `@` for people, or any other you choose.

```js
import { suggest } from '@vera-components/markdown-editor/suggest';

editor.plugins = [
  suggest({
    triggers: [
      {
        open: '/',
        label: 'Blocks',
        items: [
          { label: 'Heading', command: 'heading', value: '2' },
          { label: 'Table', command: 'table' },
        ],
      },
      {
        open: '@',
        label: 'People',
        items: async (query, { signal }) => (await fetch(`/people?q=${encodeURIComponent(query)}`, { signal })).json(),
      },
    ],
  }),
];
```

- `items` is a list, which is searched as people type, or a function that returns what it finds.
- An item writes its `insert` text, or its `label` if it has none. With `command`, it runs that command instead.
- `note` adds a second line, `icon` a sign or an emoji, and `group` a heading over the items.
- The arrow keys move, Enter or Tab chooses, and Escape closes the menu.

To refuse a choice, cancel `beforesuggest`.

## Keep the formatting of a paste

```js
import { richPaste } from '@vera-components/markdown-editor/paste';

editor.plugins = [richPaste()];
```

Text from a web page, Word or Google Docs becomes Markdown, with its headings, lists, tables and links. Colors and fonts are left out. Ctrl+Shift+V still pastes plain text.

## Type proper quotes and dashes

```js
import { typography } from '@vera-components/markdown-editor/typography';

editor.plugins = [typography()];
```

- `"quotes"` become the quotes of the text's language. `--` becomes –, `---` becomes —, and `...` becomes …
- The language is the `lang` around the editor or on the textarea. Without one, the quotes are English.
- Backspace right after a change gives back what was typed.
- Code, addresses, HTML and Markdown's own signs stay as they are. So does pasted text.

Add signs of your own, or turn a rule off with `false`:

```js
editor.plugins = [typography({ replace: { '->': '→', '(c)': '©' }, dashes: false })];
```

## Load a plugin with the editor

`uploads`, `pictures`, `suggest` and `typography` bring CodeMirror with them, so an import at the top of your file loads it with the page. To load a plugin only when the editor loads, import it inside `extensions`.

```js
editor.plugins = [
  { name: 'pictures', extensions: async () => (await import('@vera-components/markdown-editor/pictures')).pictures().extensions() },
];
```

## Run a command from your code

Wait for `await editor.ready()`. It is false if the plain textarea stayed. Then call `format('bold')` or `insert('text')`.

For a menu of your own, `editor.commands()` lists every command. Each has its `name`, its `keys`, and `on`, which says whether the cursor is in that format.

## Add find and replace

The browser's own search finds only the lines on the screen. Install `@codemirror/search`, and add this plugin.

```js
editor.plugins = [
  { name: 'search', extensions: async () => (await import('@vera-components/markdown-editor/search')).search() },
];
```

Ctrl+F opens it, or Command+F on a Mac. F3 goes to the next match, and Escape closes it. A phone has no such keys, so add a button that calls `openSearch(editor)` from the same import.

## Mark words with a note

Use this for comments, spelling, or what a checker found. Add the plugin, and give the marks once the editor is ready.

```js
editor.plugins = [
  { name: 'marks', extensions: async () => (await import('@vera-components/markdown-editor/marks')).marks() },
];

await editor.ready();
const { setMarks } = await import('@vera-components/markdown-editor/marks');
setMarks(editor, 'comments', [
  { id: '7', from: 0, to: 5, kind: 'comment', note: 'Is this right?', actions: [{ name: 'resolve', label: 'Resolve' }] },
]);
```

- A new call replaces the marks of that source, here `comments`, and leaves those of others.
- A mark stays on its words while people type, and is never in the textarea's value. `marksOf(editor, source)` says where the marks are.
- The note opens at a press or under the pointer. F8 goes to the next mark.
- `kind` sets the look. `spelling` has a wavy line, and any other a straight one.

`markaction` comes when someone presses a button in a note, with the mark in `detail.mark` and the button's `name` in `detail.action`. `markschange` comes when the marked words are deleted, or brought back by undo.

## Suggest changes

Show what a colleague or an assistant would change, and let people accept or refuse each part.

```js
editor.plugins = [
  { name: 'suggestions', extensions: async () => (await import('@vera-components/markdown-editor/suggestions')).suggestions() },
];

await editor.ready();
const { propose } = await import('@vera-components/markdown-editor/suggestions');
const before = textarea.value;
propose(editor, await yourAssistant(before), { from: before, by: 'Assistant' });
```

- What would go is struck through, and what would come is underlined. The textarea's value changes only when a suggestion is accepted.
- Each one has a note with an Accept and a Refuse button. F7 goes to the next one.
- `from` is the text that the new one was made from. A line that someone changed since then is left as it is.
- `acceptSuggestion(editor)` and `refuseSuggestion(editor)`, from the same import, answer all of them. Give an `id` as well for only one.

`suggestionschange` comes after each answer, with the number that is left in `detail.left`. To refuse an answer, cancel `beforesuggestion`. To give your own list of places in place of a whole text, use `setSuggestions`.

`suggestions({ words: { accept: 'Annehmen', refuse: 'Ablehnen' } })` changes the words.

## Change the text from your code

You can set the textarea's `value`. The editor shows it at the next letter that is typed, when the focus comes or goes, when a command runs, or when the form is sent. To show it at once, call `receive`.

```js
const before = textarea.value;
const answer = await editor.receive(await yourAssistant(before), { from: before });
if (!answer.taken) console.log(answer.clashes);
```

- `from` is the text that the new one was made from. What people typed since then stays.
- If someone changed the same line, nothing is written. `taken` is then false, and `clashes` has the places of those lines.
- It is one step for undo, and it sends no `input`.

## Go to a place in the text

`editor.select(from, to)` selects and scrolls there. `editor.reveal(at)` only scrolls. `editor.selection` is what is selected, as `{ from, to }`. Places count characters in the textarea's value.

Wait for `await editor.ready()` first. None of these moves the focus.

## Know what it can't do

It has no preview of the finished page. Draw one with your own Markdown renderer, and clean its HTML.
