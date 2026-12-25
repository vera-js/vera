# @vera-components/copy-button

`[data-vera-copy-button]`: a button you write that copies text, with no element of its own and nothing per button.

<!-- recipe -->
```js
import '@vera-components/copy-button';

document.body.innerHTML = `
  <button type="button" data-vera-copy-button data-vera-copy="npm i @verajs/core">Copy</button>
  <code id="key">abc-123</code>
  <button type="button" data-vera-copy-button data-vera-copy-from="key" aria-label="Copy the key">⧉</button>`;
```

- **What is copied:** `data-vera-copy-from` names an element by id (a field's value, a password field's
  included, else the element's text as it is seen: a `<br>` is a line break, and what is not rendered, as a `hidden` line
  number, is left out); without it, the text in `data-vera-copy`. Text that is only made unseen by a class is still copied.
- **Feedback:** for two seconds the button carries `data-copied="true"` (or `"false"`) and shows a mark over its label,
  whose width does not change. "Copied" is said once, and the button keeps its name. `data-vera-copied-label` and
  `data-vera-failed-label` change the words.
- **Where the clipboard is missing or refused** the older copy command is tried. If that fails too, the text of the
  `data-vera-copy-from` element (not a field) is left selected for the user's own copy key; from a field,
  selecting is left to the user. Focus does not move.
- **Events** on the button, bubbling: `copying` first, cancelable, whose `detail.text` your code may change (take a shell
  prompt off, add a credit) or cancel to copy nothing; then `copydone` (`detail.text`) or `copyfail` (`detail.error`). Give it `type="button"` inside a form. To keep it from copying,
  cancel the click, or set `aria-disabled="true"`.
- **In a shadow root**, call `adopt(root)` once for the look (and, in a closed one, for the click). A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look.

**The look as a file.** `@vera-components/copy-button/copy-button.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.
