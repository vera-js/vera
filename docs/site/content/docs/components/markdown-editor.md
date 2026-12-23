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

A button's `value` is the heading's level, or how many columns a table has. With `aria-pressed`, a button shows whether its format is on.

## Keep the Markdown signs in sight

The signs, such as `**`, show only where the caret is. `symbols` shows them all the time.

```html
<vera-markdown-editor symbols load="eager">…</vera-markdown-editor>
```

## Know the keys

- Ctrl+B is bold, Ctrl+I is italic, Ctrl+K is a link and Ctrl+Shift+X is strikethrough. Use Command on a Mac.
- Enter in a list starts the next item. On an empty item it ends the list.
- Pasting an address over selected words makes them a link.
- Tab leaves the editor. With `tab-indents` it indents a list instead, and Escape then Tab leaves.

## Take files

Pasted files send `beforefiles` with the files in `detail.files`. Add `accepts-files` to take dropped ones too. Call `preventDefault()`, upload the files yourself, and then call `insert(text, at)` with the Markdown to add. `detail.at` is the place.

## Run a command from your code

Wait for `await editor.ready()`. It is false if the plain textarea stayed. Then call `format('bold')` or `insert('text')`.

For a menu of your own, `editor.commands()` lists every command. Each has its `name`, its `keys`, and `on`, which says whether the caret is in that format.

## Add find and replace

The browser's own search finds only the lines on the screen. Install `@codemirror/search`, and add this plugin. If you use several plugins, put them all in one list.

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
