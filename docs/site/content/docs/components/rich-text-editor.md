---
title: Rich text editor
entry-id: verarichte
entry-type: component
status: published
summary: An editor for text with headings, lists, links and pictures, saved as HTML.
package: rich-text-editor
---
## Write it

Put a `<textarea>` inside `<vera-rich-text-editor>`, with buttons for the commands you want.

```html
<form>
  <label for="body">Text</label>
  <vera-rich-text-editor>
    <div role="toolbar" aria-label="Formatting">
      <button type="button" data-format="bold" aria-pressed="false">Bold</button>
      <button type="button" data-format="heading" value="2" aria-pressed="false">Heading</button>
      <button type="button" data-format="bullets" aria-pressed="false">List</button>
    </div>
    <textarea id="body" name="body" rows="8"><p>Hello</p></textarea>
  </vera-rich-text-editor>
</form>
```

- The textarea is your form's field, and its value is HTML. Read it, and listen to its `input`, as usual. Clean the HTML on your server before you show it to others.
- The editor uses ProseMirror, which npm installs with it. It loads when the textarea comes into view, or at once with `load="eager"`.
- With no script, people get the plain textarea.

## Choose the buttons

`data-format` is the command. The common ones are `bold`, `italic`, `strike`, `code`, `link`, `heading`, `paragraph`, `quote`, `bullets`, `numbers`, `code-block`, `divider`, `undo` and `redo`. A button's `value` is the heading's level, or the link's address.

With `aria-pressed`, a button shows whether its format is on. To run a command from your code, call `format(name, value)`. Wait for `ready()` first.

## Show the buttons only when text is selected

```html
<vera-rich-text-editor toolbar="floating">…</vera-rich-text-editor>
```

## Take pictures

Set `upload` to a function that sends the file and returns the picture's address. It runs when someone pastes or drops an image.

```js
editor.upload = async (file) => {
  const body = new FormData();
  body.append('picture', file);
  const response = await fetch('/pictures', { method: 'POST', body });
  return (await response.json()).address;
};
```

## Format while typing

With this plugin, `# ` makes a heading, `- ` a list and `**bold**` bold text. Set `plugins` before the editor loads.

```js
import { typing } from '@vera-components/rich-text-editor/typing';

editor.plugins = [typing()];
```

## Know the keys

- Typing `/` on an empty line opens a list of blocks to add.
- Ctrl+B, Ctrl+I and Ctrl+Z work as in other editors. Use Command on a Mac.
- Alt with Up or Down moves a block. Alt+F10 goes to the buttons, and Escape goes back to the text.

## Know when the plain field stays

If the editor would lose part of the text, such as a video, it leaves the HTML in the textarea and hides the buttons. `data-vera-state` on the element is then `kept`. It is `live` when the editor is running, and `failed` when it could not load. Add `lossy` to open such a text all the same, without the part it can't hold.

The same happens if your code later sets the textarea's value to such a text.

## Change the text from your code

Set the textarea's `value`. The editor shows it at the next letter that is typed, when the focus comes or goes, when a command runs, or when the form is sent. What people typed meanwhile is kept.
