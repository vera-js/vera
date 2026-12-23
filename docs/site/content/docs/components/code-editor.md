---
title: Code editor
entry-id: verbcodeed
entry-type: component
status: published
summary: A text field for code, with line numbers, colors and marked problems.
package: code-editor
---
## Write it

Put a `<textarea>` inside `<vera-code-editor>`, with a `<label>` that points at it.

```html
<form>
  <label for="styles">Styles</label>
  <vera-code-editor>
    <textarea id="styles" name="styles" rows="10"></textarea>
  </vera-code-editor>
</form>
```

- The textarea is your form's field. Read its value, and listen to its `input` and `change`, as usual.
- The editor uses CodeMirror, which npm installs with it. It loads when the textarea comes into view, or at once with `load="eager"`.
- With no script, or if the editor can't load, people get the plain textarea.

## Add a language

A language is a plugin, so a page loads only the one it uses. Install its CodeMirror package, and set `plugins` before the editor loads.

```js
const editor = document.querySelector('vera-code-editor');
editor.plugins = [
  { name: 'css', extensions: async () => (await import('@codemirror/lang-css')).css() },
];
```

To change the language later, call `editor.setPlugins(list)`. Any other CodeMirror extension goes in the same way.

## Choose what shows

- `no-line-numbers` leaves the line numbers out.
- `wrap` breaks long lines. Without it, the editor scrolls sideways.
- `folding` lets people fold parts of the code.

## Let Tab indent

Tab leaves the editor, so nobody is stuck in it. With `tab-indents`, Tab indents instead, and Escape then Tab leaves. Say so beside the editor, and point the textarea's `aria-describedby` at that text.

## Mark problems

The editor checks nothing itself. Give it what your own checker found.

```js
editor.setProblems([{ from: 0, to: 5, severity: 'error', message: 'Unknown selector' }]);
```

`from` and `to` count characters in the textarea's value. `severity` is `error`, `warning`, `info` or `hint`. F8 goes to the next problem. An empty list clears them.

## Add find and replace

The browser's own search finds only the lines on the screen. Install `@codemirror/search`, and add this plugin. If you use several plugins, put them all in one list.

```js
editor.plugins = [
  { name: 'search', extensions: async () => (await import('@vera-components/code-editor/search')).search() },
];
```

Ctrl+F opens it, or Command+F on a Mac. F3 goes to the next match, and Escape closes it. A phone has no such keys, so add a button that calls `openSearch(editor)` from the same import.

## Mark words with a note

Use this for comments, spelling, or what a checker found. Add the plugin, and give the marks once the editor is ready.

```js
editor.plugins = [
  { name: 'marks', extensions: async () => (await import('@vera-components/code-editor/marks')).marks() },
];

await editor.ready();
const { setMarks } = await import('@vera-components/code-editor/marks');
setMarks(editor, 'comments', [
  { id: '7', from: 0, to: 5, kind: 'comment', note: 'Is this right?', actions: [{ name: 'resolve', label: 'Resolve' }] },
]);
```

- A new call replaces the marks of that source, here `comments`, and leaves those of others.
- A mark stays on its words while people type, and is never in the textarea's value. `marksOf(editor, source)` says where the marks are.
- The note opens at a press or under the pointer. F8 goes to the next mark. If you also mark problems, F8 goes to those.
- `kind` sets the look. `spelling` has a wavy line, and any other a straight one.

`markaction` comes when someone presses a button in a note, with the mark in `detail.mark` and the button's `name` in `detail.action`. `markschange` comes when the marked words are deleted, or brought back by undo.

## Suggest changes

Show what a colleague or an assistant would change, and let people accept or refuse each part.

```js
editor.plugins = [
  { name: 'suggestions', extensions: async () => (await import('@vera-components/code-editor/suggestions')).suggestions() },
];

await editor.ready();
const { propose } = await import('@vera-components/code-editor/suggestions');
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

You can set the textarea's `value`. The editor shows it at the next letter that is typed, when the focus comes or goes, or when the form is sent. To show it at once, call `receive`.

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

## Know when it is ready

`await editor.ready()` loads the editor now. It is false if the plain textarea stayed.
