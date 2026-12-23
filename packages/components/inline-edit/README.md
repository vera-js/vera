# @vera-components/inline-edit

`<vera-inline-edit>`: your own text field, drawn as text until it is hovered or focused. There is no read view to swap for
it, so focus is never lost, the caret lands where it was pressed, and with no script it is a field in a form.

<!-- recipe -->
```js
import '@vera-components/inline-edit';

document.body.innerHTML = `
  <vera-inline-edit>
    <input name="title" aria-label="Title" value="Quarterly report" required>
  </vera-inline-edit>`;

document.querySelector('vera-inline-edit').addEventListener('inlineeditsave', (event) => {
  event.detail.waitUntil(Promise.resolve(event.detail.value)); // your request
});
```

- **The field** is the first `<input>` of a text type (text, search, url, tel, email, number) or `<textarea>` inside, not
  one inside another custom element.
- **Saving:** Enter in an input, Ctrl or Cmd and Enter in a textarea, a press on your `data-vera-part="save"` button, or
  leaving the element. `save-on-blur="false"` turns the last one off. Only a value the user changed is saved, and only when
  the field is valid: otherwise it stays as typed and its `invalid` event fires, which `<vera-field>` shows.
- **`inlineeditsave`** bubbles, with `detail.value` and `detail.previous`. Cancel it to refuse: the text stays, and Escape
  still puts the old value back. Call `detail.waitUntil(promise)` in the listener, before any `await`, to save to a server:
  the field is read-only and `aria-busy` until it settles. If it rejects, the text stays and can be saved again, and the element
  carries `data-vera-failed` for your look until the next save or Escape.
- **Escape**, or your `data-vera-part="cancel"` button, puts the last saved value back through the browser's own editing
  where the engine allows it, so undo still works. With nothing changed, Escape is left to the dialog or popover around it.
- **Give your save and cancel buttons `type="button"`** inside a form, or a press submits it too.
- **A form** submits the field as always. Enter saves instead of submitting. A reset makes the reset value the saved one.
- **Said to a screen reader:** "Saving", "Saved" and "Not saved". `saving-label`, `saved-label` and `failed-label` give
  your own words.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the field drops the look.
