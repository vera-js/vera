---
title: Copy button
entry-id: veracopybt
entry-type: component
status: published
summary: A button that copies text and says that it did.
package: copy-button
---
## Write it

Add `data-vera-copy-button` to your own `<button>`, and put the text in `data-vera-copy`.

```html
<button type="button" data-vera-copy-button data-vera-copy="npm i @verajs/core">Copy</button>
```

- The button shows a mark for two seconds, and a screen reader says "Copied".
- Its width and its name stay the same.
- Write `type="button"`, or it sends the form it is in.

## Copy what is already on the page

`data-vera-copy-from` is the `id` of an element. A field gives its value, and anything else gives its text.

```html
<code id="key">abc-123</code>
<button type="button" data-vera-copy-button data-vera-copy-from="key" aria-label="Copy the key">⧉</button>
```

A button with only a symbol needs an `aria-label`. Hidden parts of the element are not copied.

## Change the text first

The button sends `copying` before it copies. Change `event.detail.text` to copy something else, for example without the `$` of a command. Call `preventDefault()` to copy nothing.

## Know how it went

After it, you get `copydone` with `detail.text`, or `copyfail` with `detail.error`. When a browser refuses to copy, the text from `data-vera-copy-from` is left selected, so people can copy it with their own keys. The text of a field is not selected.

## Use your own words

`data-vera-copied-label` and `data-vera-failed-label` on the button are what a screen reader says.

## Turn it off

Set `aria-disabled="true"`. The button can still be reached, and a press does nothing.

## Style it before the script runs

On a page that your server sends, load the package's `copy-button.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
