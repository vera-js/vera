---
title: Hover card
entry-id: verbhoverc
entry-type: component
status: published
summary: A preview of where a link goes, shown when someone rests on it.
package: hover-card
---
## Write it

Give your link `data-vera-hover-card` with the `id` of the card. Mark the card with the same attribute and no value.

```html
<a href="/docs/components/popover" data-vera-hover-card="about-popover">Popover</a>
<div id="about-popover" popover="manual" data-vera-hover-card>A small box that opens beside the button that was pressed.</div>
```

- There is nothing else to connect. Links you add later work too.
- `popover="manual"` hides the card until it is needed, even before the script runs.
- The card can hold links and pictures. The pointer can move into it, and it stays open.

## Use it for links only

A touch opens nothing: it follows the link. So everything in the card must also be on the page the link goes to.

For a button, use a [popover](/docs/components/popover). For a few words about a control, use a [tooltip](/docs/components/tooltip).

## Know when it opens

- A pointer that rests on the link opens it after 600 milliseconds.
- Reaching the link with Tab opens it after the same wait.
- It closes a moment after the pointer leaves, or when the focus leaves both the link and the card.
- Escape closes it. If only the pointer opened it, over the page itself, your page gets the key too.
- One card is open at a time.

`data-vera-delay` on the card changes the wait, in milliseconds.

## Choose where it opens

It opens below the link. `data-vera-placement` on the card is `block-start` for above, or `inline-start` or `inline-end` for the sides. If there is no room, it opens on the other side.

To write your own look, put `data-vera-look="none"` on the card. It still opens in the same place.

## Know what it can't do

- A screen reader isn't told that a link has a card. Don't put anything there that people must know.
- The link and its card must be in the same document or the same shadow root.
- In a shadow root, call `adopt(root)` from the package once. The card has no look and no place without it.
