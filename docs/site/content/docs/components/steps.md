---
title: Steps
entry-id: vercsteps1
entry-type: component
status: published
summary: A numbered row that shows where people are in a task, such as a checkout.
package: steps
---
## Write it

Add `data-vera-steps` to your own `<ol>`, with one `<li>` for each step.

```html
<ol data-vera-steps role="list" aria-label="Checkout">
  <li data-vera-status="complete"><a href="#cart">Cart</a> <span data-vera-part="note">Done</span></li>
  <li aria-current="step">Address</li>
  <li>Payment</li>
</ol>
```

- The numbers are drawn for you, and stay right when you add a step.
- `aria-label` says what the steps are for.
- Keep `role="list"`. Safari may not announce a list that is drawn without its own numbers.

## Show where people are

You write the state, and change it when they go on. Nothing here moves between the steps, and there are no events.

- `aria-current="step"` marks the step people are on.
- `data-vera-status="complete"` draws a check.
- `data-vera-status="error"` draws an exclamation mark in the danger color.

A screen reader hears which step is the current one. It doesn't hear that a step is complete or has an error, so write that in words too, as "Done" does above. To leave the look as it is, mark the word as `said`. It is read and not shown:

```html
<li data-vera-status="complete">Cart <span data-vera-part="said">done</span></li>
```

## Add a line under a step

Mark a `<span>` in the step as `note`. Use it for "Optional", or for what went wrong.

```html
<li data-vera-status="error">Payment <span data-vera-part="note">Card declined</span></li>
```

## Let people go back

Put a link or a button in each step that they can return to. Leave the others as plain text.

## Stack the steps

Write `data-vera-orientation="vertical"` on the `<ol>`. This suits long names and small screens.

## Style it before the script runs

On a page that your server sends, load the package's `steps.css` in the page's head. For a shadow root, call `adopt(root)` from the package.

For events with dates, use a [timeline](/docs/components/timeline).
