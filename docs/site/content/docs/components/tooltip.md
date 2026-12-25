---
title: Tooltip
entry-id: veratoolti
entry-type: component
status: published
summary: A few words that explain a control when someone points at it or reaches it with Tab.
package: tooltip
---
## Write it

Write the tooltip as a `<span>` with an `id`, and point the button at it with `aria-describedby`.

```html
<button aria-describedby="save-tip">Save</button>
<span id="save-tip" data-vera-tooltip popover="manual">Saves a draft</span>
```

- There is nothing else to connect. Buttons you add later work too.
- `popover="manual"` hides the tooltip until it is needed, even before the script runs.
- Tab opens it at once. A pointer opens it after half a second.
- Escape closes it, and leaves a dialog around it open. If only the mouse opened it and there is no dialog or popover around it, your page gets the key too.

## Name an icon button

When the button has no words, use `aria-labelledby` instead. The tooltip is then the button's name.

```html
<button aria-labelledby="add-tip">+</button>
<span id="add-tip" data-vera-tooltip popover="manual">Add a row</span>
```

## Know what it can't do

- A touch opens nothing. Don't put anything there that people on a phone must read.
- It holds text only. For links or buttons, use a [popover](/docs/components/popover).

## Change the wait

`data-vera-delay` on the tooltip is how long a pointer waits, in milliseconds. Just after one tooltip closes, the next opens at once.

## Choose where it opens

It opens above, and moves to the other side when there is no room. `data-vera-placement` picks another side: `block-end` is below, `inline-start` is before and `inline-end` is after.

## Use it in a shadow root

Call `adopt` once for each shadow root.

```js
import { adopt } from '@vera-components/tooltip';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = '<button aria-describedby="t">Save</button><span id="t" data-vera-tooltip popover="manual">Saves a draft</span>';
```
