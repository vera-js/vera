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

## Know when it is ready

`await editor.ready()` loads the editor now. It is false if the plain textarea stayed.
