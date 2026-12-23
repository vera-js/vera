---
title: Input
entry-id: verainput1
entry-type: component
status: published
summary: A text field with room for a clear button, a password switch and your own text around it.
package: input
---
## Write it

Put your own `<input>` inside `<vera-input>`, and a `<label>` around both.

```html
<label>Search <vera-input clearable><input type="search" name="q"></vera-input></label>
```

- The input stays your form's field, so autofill, validation and reset work as usual.
- `<vera-input>` adds no label. Use a `<label>` around it, or a `<label for>` that points at the input.
- `clearable` shows a clear button while there is something to clear. Undo brings the text back.

The clear button is not a Tab stop. From the keyboard, Escape clears a `type="search"` input.

## Put text before or after

Mark your own content as `prefix` or `suffix`.

```html
<label>Amount
  <vera-input>
    <span data-vera-part="prefix">$</span>
    <input name="amount" inputmode="decimal" value="12">
    <span data-vera-part="suffix">.00</span>
  </vera-input>
</label>
```

## Let people see their password

`reveal` adds a button that shows and hides the password. `caps-lock-hint` says when Caps Lock is on.

```html
<label>Password
  <vera-input reveal caps-lock-hint><input type="password" name="p"></vera-input>
</label>
```

The password is hidden again when the form is sent. If your code sends the form, call `form.requestSubmit()`. `form.submit()` skips that step.

It doesn't say how strong a new password is. If you have a check for that, show its result in a line of text and a [meter](/docs/components/meter).

## Go to the field with a key

`shortcut` names a key that moves the focus to the input, such as `/` or `Mod+K`. `Mod` is Command on Apple devices and Ctrl on others.

```html
<label>Search
  <vera-input shortcut="/">
    <input type="search" name="q">
    <kbd data-vera-part="shortcut" hidden>/</kbd>
  </vera-input>
</label>
```

- Write the hint yourself, and write it `hidden`. It shows when the key works. For `Mod+K`, use a [`<vera-kbd>`](/docs/components/kbd) as the hint.
- The key does nothing while someone types in a field, or when the input can't take the focus.
- Speech input can press a single key by accident. Let people turn such a key off, by removing the attribute. A key with `Mod` doesn't need that.

## Read or set the text from your code

Use the element's `value`, as on a plain input.

```js
const search = document.querySelector('vera-input');
search.value = 'garden';
```

This sends no event, and the clear button follows it.

## Show that it is loading

```html
<label>Email <vera-input loading><input type="email" name="e"></vera-input></label>
```

Remove `loading` when you are done. A screen reader is told that the field is busy, but nothing is read aloud.

## Add buttons to a number field

A number field keeps the browser's own arrows. For larger minus and plus buttons, wire the stepper when your app starts, before the fields are on the page.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/input';
import { stepper } from '@vera-components/input/stepper';

wire([renderer, stepper]);
```

```html
<label>Quantity <vera-input><input type="number" value="3" min="0" max="10"></vera-input></label>
```

Hold a button to keep stepping. With Shift, each step is ten steps. The arrow keys work too.

## Let it write the input

With no `<input>` inside, the element makes one from its own `name`, `type`, `placeholder` and `autocomplete`, and follows them when they change.

```html
<label>Email <vera-input type="email" name="email" value="ada@example.com"></vera-input></label>
```

The `value` attribute is the text it starts with, and what a form reset brings back. An input that you write yourself takes none of these from the element.

## Change the size

`scale` is `sm`, `md` or `lg`. Don't use `size`: on an `<input>` that means a width in characters.
