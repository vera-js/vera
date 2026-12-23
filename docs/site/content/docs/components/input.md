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

## Change the size

`scale` is `sm`, `md` or `lg`. Don't use `size`: on an `<input>` that means a width in characters.
