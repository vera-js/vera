---
title: Spinner
entry-id: veraspinne
entry-type: component
status: published
summary: A turning mark that says something is loading.
package: spinner
---
## Write it

```html
<vera-spinner label="Loading results" done-label="Results loaded"></vera-spinner>
```

Add it when the work starts, and remove it when the work ends.

- A screen reader says `label` once, and `done-label` when the spinner goes away.
- A very quick load says nothing.
- If you know how far along the work is, use [progress](/docs/components/progress).

## Show the words too

`show-label` puts the label beside the mark.

```html
<vera-spinner label="Loading results" show-label></vera-spinner>
```

## Put it in a button

Set `aria-busy="true"` on the button. The spinner then stays silent, because the button's own words say it.

```html
<button type="button" aria-busy="true"><vera-spinner></vera-spinner> Saving</button>
```

A [Vera button](/docs/components/button) has this built in as `pending`.

## Use many at once

Spinners with the same `label` count as one load. Twenty rows that load together say "Loading" once. Give two loads different labels if people should hear both.

## Change the size and color

It is as big as the text around it, in the same color. Set these to change it:

```html
<vera-spinner label="Loading" style="--vera-spinner-size:2.5em;--vera-spinner-width:.2em"></vera-spinner>
<vera-spinner label="Saving" style="--vera-spinner-color:#00a862;--vera-spinner-track:#cfeee0"></vera-spinner>
```

`--vera-spinner-width` is how thick the line is, and `--vera-spinner-track` is the color of the rest of the ring. For people who ask for less motion, it fades in and out instead of turning.
