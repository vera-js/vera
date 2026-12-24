---
title: OTP input
entry-id: vercotpinp
entry-type: component
status: published
summary: A field for a one-time code, drawn with a box for each character.
package: otp-input
---
## Write it

Put one `<input>` of your own inside `<vera-otp-input>`, with a `<label>` around both.

```html
<form>
  <label>Code from the text message
    <vera-otp-input>
      <input name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required>
    </vera-otp-input>
  </label>
</form>
```

- `maxlength` is the number of boxes. Without it, no boxes are drawn.
- `autocomplete="one-time-code"` lets a phone offer the code from the message.
- `inputmode="numeric"` brings up the number keys. Don't use `type="number"`, which drops a zero at the start.
- `pattern` says what the code must be.

It is one field, so typing, the arrow keys, undo and the label work as in any input.

## Know when the code is complete

`otpcomplete` comes when the last box is filled, with the code in `detail.value`.

```js
element.addEventListener('otpcomplete', (event) => verify(event.detail.value));
```

It comes again when someone deletes a character and fills the field again, or pastes another code. A `value` that your code writes sends no event.

## Send the form by itself

Add `autosubmit`, and the form is sent as soon as the code is complete.

```html
<form>
  <label>Code <vera-otp-input autosubmit><input name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}"></vera-otp-input></label>
</form>
```

- The form is checked first, and its `submit` event comes as usual.
- To stop it, cancel `otpcomplete`.
- While you wait for the server, set `aria-busy="true"` on the form, so that it isn't sent twice.

A page that moves on by itself can surprise people, so this is off unless you ask for it.

## Hide the code

`masked` shows a dot for each character. Add a button marked `reveal`, so that people can check what they typed.

```html
<label for="code">Code</label>
<vera-otp-input masked>
  <input id="code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6">
  <button type="button" data-vera-part="reveal" hidden>Show code</button>
</vera-otp-input>
```

- Use `<label for>` here. A `<label>` around everything would take in the button's words.
- The button's words stay the same. `aria-pressed` on it is `true` while the code shows.
- This only stops someone who looks at the screen. The code can still be copied, and a screen reader can read it out.

Most one-time codes don't need it, and a code that people can see is easier to check.

## Let people paste

A pasted "123-456" becomes "123456". With `inputmode="numeric"` only digits are kept, and otherwise letters and digits. What people type is not changed.

## Keep the digits in their boxes

Don't set the input's padding, font or letter spacing in your CSS. They move the digits off the boxes. To use a look of your own, add `data-vera-look="none"`.
