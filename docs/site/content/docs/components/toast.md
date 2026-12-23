---
title: Toast
entry-id: veratoast1
entry-type: component
status: published
summary: A short message that appears at the edge of the screen and then goes away.
package: toast
demo: toast
---
## Write it

Put one `<vera-toast>` on the page. It is the place where the messages show.

```html
<vera-toast label="Notifications"></vera-toast>
```

Then call `toast()` whenever you have something to say.

```js
import { toast } from '@vera-components/toast';

toast('Draft saved');
```

A screen reader says each message once. Text is shown as text, so HTML in it does nothing.

## Offer an action

```js
toast('Message deleted', { action: 'Undo', onAction: () => {} });
```

A toast with an action stays until someone answers it. F8 moves focus to it, and Escape closes it.

## Say how it went

`variant` is `success`, `warning` or `danger`. `toast()` returns an object with `update` and `close`, so one message can follow a task.

```js
const upload = toast('Uploading…', { duration: Infinity });
upload.update('Uploaded', { variant: 'success' });
```

Or hand it a promise.

```js
toast('Saving…', { until: save(), done: 'Saved', failed: (error) => `Not saved: ${error.message}` });
```

## Change how long it stays

A plain message stays for at least 5 seconds, and longer when it has more text. Time stops while someone points at it. Set `duration` in milliseconds on one toast, or on `<vera-toast>` for all plain ones. `duration="none"` keeps them. A toast that your server wrote takes its own time from `data-duration`.

Three show at once, and the rest wait. `max` changes that. If people must not miss something, put it on the page as well.

## Choose the corner

`placement` on `<vera-toast>` is `top-start`, `top`, `top-end`, `bottom-start`, `bottom` or `bottom-end`. The last one is the default.

## Send one with the page

Your server can write a message inside the element. It shows when the page loads.

```html
<vera-toast><div data-variant="success">Order placed</div></vera-toast>
```

## Show one over a dialog

Put another `<vera-toast>` inside the `<dialog>`. `toast()` uses it while that dialog is open. Without it, people can read the message but can't press it.

## Know what your own scripts find

While it shows a message, the region is an open popover. A script that looks for an open menu with `:popover-open` finds it too. Write `:popover-open:not([data-vera-toast])` instead.
