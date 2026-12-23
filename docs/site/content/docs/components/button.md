---
title: Button
entry-id: verabutton
entry-type: component
status: published
summary: A look and a waiting state for your own button or link.
package: button
---
## Write it

Put your own `<button>` inside `<vera-button>`.

```html
<vera-button><button type="button">Cancel</button></vera-button>
```

`<vera-button>` draws no button of its own. Yours works before the script runs, and a submit button still submits its form.

## Show which action matters

`variant` says what the button means: `neutral`, `brand` or `danger`. `appearance` says how strongly it is drawn: `outlined`, `filled` or `plain`.

```html
<vera-button appearance="filled"><button type="button">Continue</button></vera-button>
<vera-button variant="brand" appearance="filled"><button type="button">Save</button></vera-button>
<vera-button variant="danger" appearance="filled"><button type="button">Delete</button></vera-button>
```

Without them you get `neutral` and `outlined`.

## Show that work is under way

Add `pending` while the work runs, and remove it when the work ends.

```html
<vera-button variant="brand" appearance="filled" pending pending-label="Saving" done-label="Saved">
  <button type="button">Save changes</button>
</vera-button>
```

- The button keeps its focus, its width and its name. A turning mark covers the label.
- A second press does nothing, and the button can't submit its form.
- A screen reader hears `pending-label` once if the wait lasts, then `done-label` when it ends. Without `pending-label` it hears "Loading".

## Make a link look like a button

Use an `<a>` inside. The `href` goes on the `<a>`, not on `<vera-button>`.

```html
<vera-button appearance="plain"><a href="#next">Next page</a></vera-button>
```

## Make an icon button

`shape` is `square` or `circle`. An icon has no words, so give the button a name with `aria-label`.

```html
<vera-button shape="square">
  <button type="button" aria-label="Add">
    <svg aria-hidden="true" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v10M3 8h10"/></svg>
  </button>
</vera-button>
```

## Change the size

`scale` is `sm`, `md` or `lg`. Without it, the button follows the text around it.
