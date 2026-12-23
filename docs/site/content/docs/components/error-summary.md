---
title: Error summary
entry-id: verberrsum
entry-type: component
status: published
summary: A list at the top of a form that links to each field with a mistake.
package: error-summary
---
## Write it

Put a hidden box in your form, marked `data-vera-error-summary`, with a heading and an empty list.

```html
<form>
  <section data-vera-error-summary hidden tabindex="-1" aria-labelledby="problem">
    <h2 id="problem">There is a problem</h2>
    <ul></ul>
  </section>
  <label>Email <input type="email" name="email" required></label>
  <button>Send</button>
</form>
```

When someone presses Send and a field is wrong, the form isn't sent. The box shows, fills with a link to each wrong field, and takes the focus. A press on a link goes to its field.

- `aria-labelledby` names the box, so a screen reader says what it is.
- The browser's own message bubbles don't show.
- The list stays as it is until the next try.
- If the box is outside the form, give it the form's `id`: `data-vera-error-summary="checkout"`.

## Write the messages

Put each field in a [field](/docs/components/field) with its own error text. The list then repeats that text.

Without one, the list uses your `setCustomValidity` text, or the browser's message after the field's label. Show the message beside the field as well. The list doesn't replace it.

## Check the form yourself

A form with `novalidate`, or one your script sends, isn't checked for you. Call `summarize`. It shows the list and tells you whether the form is valid.

```js
import { summarize } from '@vera-components/error-summary';

form.addEventListener('submit', (event) => {
  if (!summarize(form)) event.preventDefault();
});
```

## Show errors from your server

Leave out `hidden`, write the links yourself, and add `autofocus` to the box.

```html
<li><a href="#email">Enter your email</a></li>
```

## Know what would surprise you

- The items are replaced at each try, so don't let a framework draw them.
- A wrong field that people can't see still stops the form. Disable a field while it is hidden.
