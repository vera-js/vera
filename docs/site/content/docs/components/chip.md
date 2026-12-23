---
title: Chip
entry-id: verbchip01
entry-type: component
status: published
summary: A small rounded label that people can select or remove.
package: chip
---
## Write it

Add `data-vera-chip` to your own `<label>`, with a checkbox directly inside. This is a filter that people turn on and off.

```html
<fieldset>
  <legend>Size</legend>
  <label data-vera-chip><input type="checkbox" name="size" value="s"> Small</label>
  <label data-vera-chip><input type="checkbox" name="size" value="m" checked> Medium</label>
</fieldset>
```

- The checkbox is your form's field, so the keyboard, the form and `change` work as usual.
- The `<legend>` says what the chips are for.
- If only one can be chosen, use `type="radio"` with one `name`.

## Let people remove one

Put a button in a `<span data-vera-chip>`. Name it for what goes, such as "Remove Design".

```html
<span data-vera-chip>Design <button type="button" aria-label="Remove Design"></button></span>
```

An empty button gets a drawn ×. It must be truly empty: a space or a line break inside it leaves the × out.

Nothing is removed for you. Remove the chip yourself, and then move the focus, or it falls back to the start of the page.

```js
list.addEventListener('click', (event) => {
  const chip = event.target.closest('button')?.closest('[data-vera-chip]');
  if (chip === null || chip === undefined) return;
  chip.remove();
  (list.querySelector('[data-vera-chip] > button') ?? input).focus();
});
```

Here `list` holds the chips, and `input` is the field that adds them. For a row of chips, use a [chip group](/docs/components/chip-group). It moves the focus to the next chip for you.

## Add a picture or a sign

Mark it `start`. It stands before the text.

```html
<span data-vera-chip><span data-vera-part="start" aria-hidden="true">★</span> Favorite</span>
```

## Use it in a shadow root

Call `adopt(root)` from the package once. The look is missing without it.
