---
title: Gradient editor
entry-id: verbgradie
entry-type: component
status: published
summary: A text field for a CSS gradient, with a bar and a list to edit its colors.
package: gradient-editor
---
## Write it

Put your own text field inside `<vera-gradient-editor>`, with its label.

```html
<form>
  <vera-gradient-editor>
    <label>Background <input name="bg" value="linear-gradient(90deg, #ff0000, #0000ff 80%)"></label>
  </vera-gradient-editor>
</form>
```

- The field is what your form sends: a CSS gradient as text. It works with no script too.
- An empty field is fine. "Add a stop" starts a gradient in it.
- It is free text, so check it on your server.

## Know how people edit it

A stop is a color and its place. The list has a color, an opacity, a place and a remove button for each one, and works from the keyboard.

The bar is for a mouse or a finger. A press adds a stop, a drag moves it, and letting go far above or below removes it. Escape in a drag puts the old text back.

The last two stops can't be removed.

## Know what changed

Listen to the field. `input` comes while something moves, and `change` when it is done.

```js
editor.addEventListener('change', (event) => {
  preview.style.background = event.target.value;
});
```

If your code sets the field's `value`, send an `input` event on the field afterwards.

## Change the words

Every label has an attribute. `{n}` is the number of the stop.

```html
<vera-gradient-editor color-text="Tint {n}" add-text="One more" undo-text="Bring back">…</vera-gradient-editor>
```

## Know what would surprise you

- Only the part someone edits is written again. The rest of the text stays as it was typed.
- If the text has several gradients, the first one is edited.
- A stop placed with a length, such as `20px`, has no handle on the bar. It is in the list.
- With a `url()` or a `var()` in the text, the preview and the bar stay empty. The list still works.
- There are no ready gradients. Your own buttons can write the field and send `input`.
