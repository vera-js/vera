---
title: Badge
entry-id: verabadge1
entry-type: component
status: published
summary: A small label beside other text, for a state or a count.
package: badge
---
## Write it

Add `data-vera-badge` to your own `<span>`.

```html
<h2>Releases <span data-vera-badge="accent">New</span></h2>
<p>Inbox <span data-vera-badge>12</span></p>
```

The badge takes its size from the text around it.

## Choose a color

The value is `accent`, `success`, `warning` or `danger`. Without one, the badge is gray.

`data-vera-badge-variant` changes how strong it is. It is a soft tint without a value, or `solid`, or `outline`.

```html
<p>Build <span data-vera-badge="success" data-vera-badge-variant="solid">Passed</span>
   Tests <span data-vera-badge="danger" data-vera-badge-variant="outline">3 failed</span></p>
```

For a color of your own, set `--vera-badge-color` on the badge. Check that a solid one is still easy to read.

## Make a count clear to everyone

A badge is only text. A screen reader reads "Inbox 12" and doesn't say what the 12 means. Put an `aria-label` on the link or button around it, such as "Inbox, 12 unread".

A count that changes while the page is open is not announced. If people need to hear it, say it in a live region of your own.

## Style it before the script runs

On a page that your server sends, load the package's `badge.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
