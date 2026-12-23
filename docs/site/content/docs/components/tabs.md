---
title: Tabs
entry-id: veratabs01
entry-type: component
status: published
summary: Several panels in one place, shown one at a time.
package: tabs
---
## Write it

Put the buttons in a box marked `slot="tabs"`. The other children are the panels.

```html
<vera-tabs>
  <div slot="tabs">
    <button type="button" value="overview">Overview</button>
    <button type="button" value="specs">Specs</button>
  </div>
  <section data-value="overview">The overview.</section>
  <section data-value="specs" hidden>The specs.</section>
</vera-tabs>
```

- A button's `value` and its panel's `data-value` are the same word. With neither, tabs and panels pair up in order.
- `hidden` keeps the other panels out of sight before the script runs.
- The arrow keys, Home and End move between tabs, and the panel changes with them. Tab goes on into the panel.

## Choose the tab that shows

Set `value` on `<vera-tabs>`. Without it, the first tab shows.

```html
<vera-tabs value="specs">…</vera-tabs>
```

Change `value` later to change the tab. That sends no event.

## Know when the tab changes

Listen for `tabchange` on `<vera-tabs>`. `event.detail.value` is the new tab. To stop a change, for example while a form has unsaved text, call `preventDefault()` on `beforetabchange`.

## Wait for Enter

With `activation="manual"`, the arrow keys only move, and Enter or Space opens the tab. Use it when a panel is slow to load.

```html
<vera-tabs activation="manual">…</vera-tabs>
```

## Stack the tabs

`orientation="vertical"` puts the tabs in a column. Up and Down then move between them.

## Turn a tab off

A tab with `disabled` is skipped by the arrow keys. One with `aria-disabled="true"` can be reached but not opened.

If you remove the tab that shows, or set `disabled` on it, the first tab that can be opened takes its place. `tabchange` then has `disabled` as its `reason`.

## Hide panels from the browser's search

Find in page looks inside every panel, and opens the one with the match, in browsers that support it. To keep hidden panels out of it, add `findable="false"`.
