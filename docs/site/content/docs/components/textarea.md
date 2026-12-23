---
title: Textarea
entry-id: veratextar
entry-type: component
status: published
summary: A look for your own text area, which can grow as people type.
package: textarea
---
## Write it

Add `data-vera-textarea` to your own `<textarea>`. There is no element to wrap around it.

```html
<label for="notes">Notes</label>
<textarea id="notes" name="notes" rows="4" data-vera-textarea data-vera-autosize style="width: 100%"></textarea>
```

It stays your form's field, so validation, reset and autofill work as usual.

## Let it grow with the text

`data-vera-autosize` makes the box as tall as its text.

- `rows` is the smallest height, from 1 to 10 lines. Without it, that is 2 lines.
- The width follows the text too, from 20 letters up to the room there is. If you set a `width`, as above, only the height grows.
- For a taller start, set `min-block-size: 12lh` in your CSS.
- To stop the growth, set `max-block-size: 8lh`. After eight lines it scrolls.
- The box can't be resized by hand while it grows by itself.

This uses CSS alone and needs Chrome 123, Firefox 152 or Safari 26.2. An older browser keeps the height that `rows` gives.

## Show that something is wrong

Set `aria-invalid="true"` on the textarea. The edge turns red. This also happens by itself when someone leaves the field with a value the browser refuses.

Put the message in your own markup, or use `<vera-field>` to connect a label, a hint, an error and a character count.

## Change the size

Write `data-vera-textarea="sm"` or `data-vera-textarea="lg"`. Any other value is the normal size.

## Style it before the script runs

On a page that your server sends, load the package's `textarea.css` in the page's head. Without it, a growing textarea is drawn at its plain height first, and then jumps.

## Use it in a shadow root

Importing the package styles the document. A shadow root needs one call.

```js
import { adopt } from '@vera-components/textarea';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = '<textarea aria-label="Notes" data-vera-textarea data-vera-autosize></textarea>';
```
