---
title: Inline edit
entry-id: verbinline
entry-type: component
status: published
summary: Text that people can change where it stands, saved when they leave it.
package: inline-edit
---
## Write it

Put your own text field inside `<vera-inline-edit>`. It looks like text until someone points at it or moves into it.

```html
<vera-inline-edit>
  <input name="title" aria-label="Title" value="Quarterly report" required>
</vera-inline-edit>
```

- The field needs a name: an `aria-label`, or a `<label>` around it.
- Enter saves, and so does leaving the field. In a `<textarea>`, it is Ctrl+Enter, or Command+Enter on a Mac.
- Escape puts the last saved text back.

## Save it

`inlineeditsave` comes when the text has changed and is valid. Hand your request to `waitUntil`.

```js
edit.addEventListener('inlineeditsave', (event) => {
  event.detail.waitUntil(saveTitle(event.detail.value));
});
```

Here `saveTitle` is your own function, and it returns a promise. If the promise fails, the text stays, and the element has `data-vera-failed` until the next save or Escape. A `fetch` doesn't fail when the server answers with an error, so throw one yourself.

Call `waitUntil` at once, before any `await`. To refuse a text, call `preventDefault()`.

## Save with a button

`save-on-blur="false"` stops saving when people leave the field. Enter still saves.

```html
<vera-inline-edit save-on-blur="false">
  <input aria-label="File name" value="report.pdf">
  <button type="button" data-vera-part="save">Save</button>
  <button type="button" data-vera-part="cancel">Cancel</button>
</vera-inline-edit>
```

Keep `type="button"`, or a press also sends the form around it.

## Change the words

A screen reader hears "Saving", "Saved" or "Not saved". Change them with `saving-label`, `saved-label` and `failed-label`.

## Know what it can't do

- It works with text, search, URL, phone, email and number fields, and with a `<textarea>`. A date, a checkbox or a select isn't served.
- It doesn't find a field inside another component, such as `<vera-input>`.
- In a form, Enter saves the text and doesn't send the form.
