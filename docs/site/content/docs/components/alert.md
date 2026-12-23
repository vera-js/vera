---
title: Alert
entry-id: veraalert1
entry-type: component
status: published
summary: A message that stays in the page until it is dealt with.
package: alert
---
## Write it

Put your own heading and text inside `<vera-alert>`.

```html
<vera-alert variant="warning">
  <h3>Storage almost full</h3>
  <p>2% left. <a href="/plans">See plans</a></p>
  <button type="button" data-vera-part="close" aria-label="Dismiss">×</button>
</vera-alert>
```

The heading names the alert. For a message that goes away by itself, use a [toast](/docs/components/toast).

## Say how serious it is

`variant` is `info`, `success`, `warning` or `danger`. It sets the color, and a word that a screen reader says before the title, such as "Warning:". Without it, the alert is neutral.

To use your own word, or another language, set `variant-label`.

```html
<vera-alert variant="danger" variant-label="Payment failed">
  <strong data-vera-part="title">Card declined</strong>
  <p>Use another card.</p>
</vera-alert>
```

`data-vera-part="title"` marks the title when it is not a heading.

## Let people dismiss it

Add a button marked `data-vera-part="close"`, as in the first example. The alert is hidden, not removed. When it is gone it sends `alertclose`, and you can remove it there.

To keep it open, call `preventDefault()` on `beforealertclose`.

## Decide when it is read aloud

An alert that comes with the page is not announced. A screen reader meets it in its place. One that you add later, or show again, is said once.

`announce` changes that:

- `none` never says it.
- `polite` says it when the screen reader is free.
- `assertive` interrupts.

If a framework draws your whole first page, set `announce="none"` on alerts that were there from the start.

## Turn off the motion

Add `data-vera-motion="none"` to the alert, or to `<body>` for all of them. People who ask their system for less motion get none already.
