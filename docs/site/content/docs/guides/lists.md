---
title: Lists
entry-id: veralists1
status: published
position: 3
summary: Draw one template for each item, and keep each row's own state when the order changes.
---
Turn each item into a template with `map`, and give each one a key.

```js
import { html } from '@verajs/core';
import { renderInto } from '@verajs/renderer';
import { keyed } from '@verajs/renderer/keyed';

renderInto(html`<ul>${rows.map((row) => keyed(row.id, html`<li>${row.label}</li>`))}</ul>`, host);
```

Here `rows` is your array, and `host` is the element to draw into. Inside a component, return the same template from your setup:

```js
return () => html`<ul>${rows.map((r) => keyed(r.id, html`<li>${r.label}</li>`))}</ul>`;
```

`keyed` needs no `wire`. Import it and use it.

## Know when you need keys

Without keys, rows are matched by position. That is right for a list whose order never changes.

With keys, a row that moves takes its element with it, so typed text and scroll position stay with the right item. Focus doesn't: the browser takes focus from an element that moves.

## Choose a key

- Use an id that belongs to the item, not its place in the list.
- Give each item its own key. If two share one, the console says `keyed-duplicate-key`.
- Key every item in a list, or none.

## Change the list

Write to the store, and the list draws again.

```js
state.rows = state.rows.filter((r) => !r.done);
```

`push`, `splice` and `sort` on a store's array work too, and each one draws once.

## Show a message when it is empty

Keep both parts in the page and hide one.

```js
html`<section>
  <ul ?hidden=${!items.length}>${rows}</ul>
  <p ?hidden=${items.length > 0}>empty</p>
</section>`;
```

## Leave some items out

Filter before you map: `rows.filter((r) => r.ok).map(…)`. If a row's function returns `false`, the page shows the word "false".

## Draw a long list

A store follows every row and every field, which costs time when there are a thousand or more. If you replace rows rather than change them, hold the array in a [signal](/docs/guides/state) instead.

To draw only the rows in view, use `virtual-range` from [the hooks](/docs/guides/hooks).

## Draw it on a server

`keyed` works only in the browser. In a template that a [server](/docs/guides/server-rendering) also draws, use `map` alone.

## The lists module

`@verajs/renderer/keyed` also exports `lists`, which keys rows for you by each item's `id`. It is experimental and may change, so use `keyed` in anything you ship.

You may see it named in a `lists-unwired` message. It means a list has no keys. Add them with `keyed`. If you want rows matched by position, map a copy: `[...state.rows].map(…)`.
