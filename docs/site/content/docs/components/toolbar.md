---
title: Toolbar
entry-id: verctoolba
entry-type: component
status: published
summary: A row of buttons and fields that is one stop for the Tab key.
package: toolbar
---
## Write it

Put your own buttons, links and fields inside `<vera-toolbar>`, and name it with `aria-label`.

```html
<vera-toolbar aria-label="Files">
  <button type="button">New</button>
  <button type="button">Open</button>
  <button type="button" disabled>Save</button>
  <hr>
  <input type="search" aria-label="Search files" placeholder="Search">
</vera-toolbar>
```

- An `<hr>` draws a line between groups.
- Listen for `click` on each button, as usual.
- Use a toolbar for three controls or more. With fewer, plain buttons are easier.

## Know the keys

- Tab goes in, to the control used last. The next Tab leaves.
- Left and Right move between the controls. Home and End go to the first and the last.
- In a text field, those keys move the cursor. Left and Right leave the field only at its ends.
- A control with `disabled` is skipped. One with `aria-disabled="true"` can still be reached.

## Add buttons that stay pressed

Add `toggles`, and the toolbar changes `aria-pressed` and `aria-checked` for you.

```html
<vera-toolbar aria-label="Formatting" toggles>
  <button type="button" aria-pressed="false">Bold</button>
  <button type="button" aria-pressed="false">Italic</button>
  <hr>
  <span role="radiogroup" aria-label="Alignment">
    <button type="button" role="radio" aria-checked="true">Left</button>
    <button type="button" role="radio" aria-checked="false">Center</button>
  </span>
</vera-toolbar>
```

In a `radiogroup`, checking one clears the others. The arrow keys only move, so people check one with Space or Enter.

`toolbartoggle` comes after each change. `detail` has the `item` and `on`. Read the state there, since your own `click` listener runs before the change. Cancel `beforetoolbartoggle` to refuse it.

Leave `toggles` out if your framework writes these attributes itself.

## Keep it on one row

When there is no room, the row wraps. To keep it on one row, add a button marked `more` at the end. The controls that don't fit go behind it.

```html
<vera-toolbar aria-label="Formatting">
  <button type="button">Bold</button>
  <button type="button">Italic</button>
  <hr>
  <button type="button">Undo</button>
  <button type="button" data-vera-part="more" hidden>More</button>
</vera-toolbar>
```

- Write the button `hidden`. It shows only while something doesn't fit.
- A press shows every control, on as many rows as they need. Another press or Escape goes back to one row.
- The controls stay where you wrote them. While they are out of sight, Tab and the arrow keys skip them.
- A `radiogroup` is never cut in two.

A toolbar that stands upright doesn't use the button.

## Stand it upright

`orientation="vertical"` makes it a column. Up and Down then move between the controls.
