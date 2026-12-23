---
title: Stat
entry-id: vercstat01
entry-type: component
status: published
summary: Large figures with a label, and how much each one changed.
package: stat
---
## Write it

Add `data-vera-stat` to your own `<dl>`. Each figure is a `<div>` with a `<dt>` for the label and a `<dd>` for the number.

```html
<dl data-vera-stat>
  <div><dt>Revenue</dt><dd>$48,200</dd><dd data-vera-part="change" data-vera-trend="up">+4.1% from May</dd></div>
  <div><dt>Refunds</dt><dd>$1,310</dd><dd data-vera-part="change" data-vera-trend="up" data-vera-sense="inverse">+12% from May</dd></div>
  <div><dt>Active users</dt><dd>3,204</dd><dd data-vera-part="change" data-vera-trend="flat">No change</dd></div>
</dl>
```

- A screen reader reads each label with its number.
- The figures stand in a row, and wrap when there is no room.
- Keep the `<div>` elements directly inside the `<dl>`, or the look doesn't reach them.

There are no events. When a number changes, write the new text in the page.

## Show a change

Add a second `<dd>` marked `data-vera-part="change"`. `data-vera-trend` is `up`, `down` or `flat`, and draws an arrow or a bar beside your text.

A screen reader doesn't read the arrow. Say the direction in the text itself, as in "+4.1%", "down 3" or "No change".

## Say when up is bad

Up is drawn in the success color, and down in the danger color. For a cost or an error rate it is the other way around. Write `data-vera-sense="inverse"` on that change, or on the `<dl>` for all of them.

The colors come from `--vera-success` and `--vera-danger`.

## Put it in a card

Put the `<dl>` inside a [card](/docs/components/card). It has no space of its own around it, so it takes the card's.

## Style it before the script runs

On a page that your server sends, load the package's `stat.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
