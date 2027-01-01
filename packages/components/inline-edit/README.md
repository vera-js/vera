# @vera-components/inline-edit

Your own text field, by a mark on it: drawn as text until it is hovered or focused, saved on Enter or as it is left, and put back with Escape. There is no read view to swap for it, so focus
is never lost, the caret lands where it was pressed, and with no script it is a field in a form. The tag, `<vera-inline-edit>`, does the same around it.

<!-- recipe -->
```js
import '@vera-components/inline-edit/plain';

document.body.innerHTML = '<input name="title" aria-label="Title" value="Quarterly report" required data-vera-inline-edit>';

document.addEventListener('inlineeditsave', (event) => {
  event.detail.waitUntil(Promise.resolve(event.detail.value)); // your request
});
```

## On your own field

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/inline-edit/dist/vera-inline-edit.css" />`, or import `@vera-components/inline-edit/inline-edit.css` with a
bundler. It needs no script. The import saves, with no core, and a field has nothing written on it until somebody is in it, so a table of them costs little.

| `<vera-inline-edit>` | On your own field |
| --- | --- |
| `save-on-blur="false"` | `data-vera-save-on-blur="false"` |
| `saving-label`, `saved-label`, `failed-label` | `data-vera-saving-label`, `data-vera-saved-label`, `data-vera-failed-label` |
| a button with `data-vera-part="save"` or `"cancel"` inside | the same, anywhere on the page, with the field's id: `<button type="button" data-vera-part="save" aria-controls="title">Save</button>` |
| anything else inside, as a button that inserts a date | the same, anywhere, with `aria-controls` and the field's id, on it or on a toolbar around it: focus going to it does not save, and leaving it for the rest of the page does. A button that changes the text gives the focus back (`field.focus()`): Safari puts it on no pressed button, and a field that nothing of has the focus is left, and saves. A menu that one of these opens belongs to the field if it names the field too |
| `inlineeditsave` from the element | from the field |
| `data-vera-saving` and `data-vera-failed` on the element | on the field |
| `data-vera-look="none"` | the same |
| works in any shadow root | link `inline-edit.css` in it, and call `adopt(root)` from the same import, once for each root |

## How it works, for both

- **The field** is an `<input>` of a text type (text, search, url, tel, email, number) or a `<textarea>`. Of the tag, the first inside, not
  one inside another custom element.
- **Saving:** Enter in an input, Ctrl or Cmd and Enter in a textarea, a press on your `data-vera-part="save"` button, or
  leaving it. `data-vera-save-on-blur="false"`, `save-on-blur` on the tag, turns the last one off. Only a value the user changed is saved, and only when
  the field is valid: otherwise it stays as typed and its `invalid` event fires, which `<vera-field>` shows.
- **`inlineeditsave`** bubbles, with `detail.value` and `detail.previous`. Cancel it to refuse: the text stays, and Escape
  still puts the old value back. Call `detail.waitUntil(promise)` in the listener, before any `await`, to save to a server:
  the field is read-only and `aria-busy` until it settles. If it rejects, the text stays and can be saved again, and it (or the tag)
  carries `data-vera-failed` for your look until the next save or Escape.
- **Escape**, or your `data-vera-part="cancel"` button, puts the last saved value back through the browser's own editing
  where the engine allows it, so undo still works. With nothing changed, Escape is left to the dialog or popover around it.
- **Give your save and cancel buttons `type="button"`** inside a form, or a press submits it too.
- **A form** submits the field as always. Enter saves instead of submitting. A reset makes the reset value the saved one.
- **Said to a screen reader:** "Saving", "Saved" and "Not saved". `data-vera-saving-label`, `-saved-label` and `-failed-label` give
  your own words; on the tag, the same without `data-vera-`.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element or the field drops the look.
- **The tag with no look of ours.** `import '@vera-components/inline-edit/structure'` in place of `@vera-components/inline-edit` registers the same element with saving, Escape, the busy state, the words and the value of the form, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/inline-edit/inline-edit.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the field: it is your own `<input>` or `<textarea>` and shows as the browser's until you style it. For text that turns into a field, take its edge and background away and keep a mark that it can be edited at rest, at the pointer and at the focus. `[aria-busy="true"]` is on it while it saves. `field-sizing: content` makes it as wide as its text, with a `min-inline-size` for an empty one.

## The tag, `<vera-inline-edit>`

```js
import '@vera-components/inline-edit';

document.body.innerHTML = `
  <vera-inline-edit>
    <input name="title" aria-label="Title" value="Quarterly report" required>
  </vera-inline-edit>`;
```

**Before the script runs**, and with none, the field has its look where the mark is in the HTML and the sheet is on the page (`inline-edit.css`, or the one the kit file carries). `@verajs/ssr`
writes the mark. In HTML that nothing renders, write `data-vera-inline-edit` on the field yourself and leave it there: the element keeps one it finds.

## As one file you can edit

`@vera-components/inline-edit/kit` is `<vera-inline-edit>` as one readable file, `kit/vera-inline-edit.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/inline-edit/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/inline-edit/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-inline-edit>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/inline-edit/behavior` and `@vera-components/inline-edit/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/inline-edit` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
