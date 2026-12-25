---
title: Popover
entry-id: verapopovr
entry-type: component
status: published
summary: A small box that opens beside the button that was pressed.
package: popover
---
## Write it

Use the browser's own `popover`, and add `data-vera-popover` for its place and look.

```html
<button type="button" popovertarget="filters">Filters</button>
<div id="filters" popover data-vera-popover aria-label="Filters">
  …
  <button type="button" popovertarget="filters" popovertargetaction="hide">Done</button>
</div>
```

- `popovertarget` on the button is the `id` of the box.
- Always name the box with `aria-label` or `aria-labelledby`. A heading inside does not name it.
- The browser opens and closes it, so it works before any script runs.
- Escape or a press outside closes it.

## Choose where it opens

It opens below the button, lined up with the button's start. `data-vera-placement` picks another side:

- `block-start`: above
- `inline-start`: before the button, which is left on an English page
- `inline-end`: after the button

It moves to the other side when there is no room, and scrolls when it is taller than the window. In a browser with no anchor positioning, it opens in the middle of the window.

## Stop people from leaving it

A popover can't refuse to close. When people must answer first, use a [dialog](/docs/components/dialog).

## Style it before the script runs

On a page that your server sends, load the package's `popover.css` in the page's head.

## Use it in a shadow root

Importing the package styles the document. A shadow root needs one call. The button and the box must be in the same root.

```js
import { adopt } from '@vera-components/popover';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
```
