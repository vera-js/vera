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

`data-format` is the command: `bold`, `italic`, `strike`, `code`, `link`, `heading`, `bullets`, `numbers`, `tasks`, `quote`, `divider`, `table`, `indent` or `outdent`. A second press takes a format off.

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

## Know what it can't do

It has no preview of the finished page. Draw one with your own Markdown renderer, and clean its HTML.
