---
title: Field
entry-id: verbfield1
entry-type: component
status: published
summary: Joins a form control to its label, its hint, its errors and a character count.
package: field
---
## Write it

Put a label, your control and your messages inside `<vera-field>`. It connects them for you, so you write no `for` or `id`.

```html
<form>
  <vera-field>
    <label>Email</label>
    <input type="email" name="email" required>
    <small data-vera-part="hint">Your work address.</small>
    <small data-vera-part="error" data-when="valueMissing">Enter your email.</small>
    <small data-vera-part="error" data-when="typeMismatch">That is not an email address.</small>
  </vera-field>
  <button>Send</button>
</form>
```

- The `hint` is read with the control.
- An `error` shows only after someone has tried: they changed the field and left it, or sent the form.
- Without the script the errors would all show. Write `hidden` on them to avoid that.
- When a form can't be sent, the first wrong field gets the focus.

## Write the errors

`data-when` is the name of the browser's own check, such as `valueMissing`, `typeMismatch`, `tooShort` or `patternMismatch`. An error without `data-when` shows for all the others. If you leave that one empty, it shows the browser's message.

```html
<small data-vera-part="error"></small>
```

For an error that your server found, write `data-when="server"`. It shows at once, and stays until the first edit. You can add and remove it as you render. Keep it directly inside the field, or next to the control.

## Count the characters

Add a `count` part to a control with a `maxlength`.

```html
<vera-field limit-message="That's the limit">
  <label>Bio</label>
  <textarea maxlength="80"></textarea>
  <small data-vera-part="count"></small>
</vera-field>
```

A screen reader hears how many are left near the limit, and again at it. `count-message="{left} characters left"` changes those words.

## Choose the control

The field takes the first control it finds. If a button comes before yours, mark yours with `data-vera-part="control"`.

## Show all errors at the top

Add an [error summary](/docs/components/error-summary) to the form. It uses the same messages.

## Keep the browser's bubble

The field hides the browser's own message bubble. `native-messages` leaves it in place.
