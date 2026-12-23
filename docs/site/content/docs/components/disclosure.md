---
title: Disclosure
entry-id: verbdisclo
entry-type: component
status: published
summary: A heading that opens to show more, alone or as an accordion.
package: disclosure
---
## Write it

Add `data-vera-disclosure` to your own `<details>`. There is no element to wrap around it.

```html
<details data-vera-disclosure>
  <summary>When does it ship?</summary>
  <p>The next working day.</p>
</details>
```

- The browser opens and closes it, from the keyboard too, and tells a screen reader which it is. It works before any script runs.
- Write `open` on the `<details>` to start with it open.
- `data-vera-disclosure="box"` draws an edge around it.

## Make an accordion

Put `data-vera-accordion` on the element around several `<details>`. They must be its direct children, and need no mark of their own.

```html
<div data-vera-accordion>
  <details name="faq" open><summary>When does it ship?</summary><p>The next working day.</p></details>
  <details name="faq"><summary>Can I send it back?</summary><p>For 30 days.</p></details>
</div>
```

Give them the same `name`, and opening one closes the others. Without a `name`, any number can be open.

Tab goes from one summary to the next. The arrow keys do nothing here.

## Know when it opens

Listen for the browser's own `toggle` event on the `<details>`. To open one from your code, set `open`.

```js
details.addEventListener('toggle', () => {
  console.log(details.open);
});
```

## Add a heading

A heading can go inside the summary. It takes the size of the row.

```html
<summary><h3>Shipping</h3></summary>
```

## Know what it can't do

- A `<details>` can't be disabled. If something can't open, write it as plain text.
- It opens with a movement only in browsers that can animate it. In others it opens at once.
- In a shadow root, call `adopt(root)` from the package, or the look is missing.

To switch between panels in one place, use [tabs](/docs/components/tabs).
