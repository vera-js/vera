# @vera-components/markdown-editor

`<vera-markdown-editor>`: a Markdown editor over the `<textarea>` you write. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/markdown-editor';

wire([renderer]);
document.body.innerHTML = `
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
  </form>`;
```

- **The textarea is the editor.** Its text is plain Markdown, and the form, the label, validation, reset and restore are its own. With no
  script it is a textarea, and the buttons do nothing.
- **Commands,** by a button's `data-format` anywhere in the element: `bold`, `italic`, `strike`, `code`, `link`, `heading` (`value` is the
  level, 1 to 6, or 0 for plain text; 2 without one), `bullets`, `numbers`, `tasks`, `quote`, `divider`, `indent` and `outdent`. A second press takes
  a format off, and what was selected stays selected. `<vera-toolbar>` around the buttons gives them the arrow keys.
- **`aria-pressed`** on a button that has it follows the caret's line. Bold over two lines is not seen. In a code block only `code` is on, and only
  `code`, `indent` and `outdent` do something.
- **Keys:** Ctrl+B, Ctrl+I, Ctrl+K for a link and Ctrl+Shift+X for strikethrough; the Command key on Apple platforms.
- **Enter** in a list, a task or a quote starts the next one. On an empty one it goes out one level, or ends the list. Shift+Enter is a line break. The numbers of the items
  after it are not changed: Markdown counts from the first.
- **Tab leaves the textarea.** With `tab-indents` it indents in a list or a code block, and Escape lets the next Tab leave.
- **Paste:** a web or mail address pasted over words is their link. Ctrl+Shift+V pastes as text.
- **Focus:** a pointer press on a button leaves focus in the textarea, or moves it there. A press by key moves it there too.
- **Undo** takes each command back in one step. A command that would go over `maxlength` does nothing.
- **Files:** pasted files fire `beforefiles`, and with `accepts-files` dropped ones too. Cancel it to take them, then `insert()` what you want in the
  text, at `detail.at`. With `accepts-files` a dropped file nobody takes does nothing.
- **Events:** `beforeformat`, cancelable, with `{ name, value, change }`. For the text itself listen to the textarea's `input`.
- **`format(name, value)` and `insert(text, at)`** do the same from a script.
- **Plugins:** `editor.plugins = [{ name: 'mark', commands: { mark: (state) => change }, keys: { 'Mod-Shift-h': 'mark' }, paste: (data, state) => change }]`.
  `state` is `{ text, from, to }`; a change is `{ from, to, insert, select: [from, to] }`, or null for nothing.
- **Not in this version:** a preview (your own renderer and sanitizer, in a tab of `<vera-tabs>`), text styled while it is written, rich text pasted
  as Markdown. Not tried by hand yet: Enter on a phone's keyboard, a dropped file, a screen reader on `aria-pressed`.
