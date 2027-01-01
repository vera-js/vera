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

## The tag, `<vera-copy-button>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-copy-button>` goes around your `<button>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/copy-button/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-copy-button>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/copy-button/behavior` and `@vera-components/copy-button/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-copy-button text="npm i @verajs/core">
  <button type="button">Copy the command</button>
</vera-copy-button>
```

`text` is what it copies, or `from` the id of the element to copy; `copied-label` and `failed-label` are what is said.

What it does comes from `@vera-components/copy-button/behavior`: this package without the look, and the tag's setup. That entry can change in a minor version while this
package is below 1.0. The tag needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look with
no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
