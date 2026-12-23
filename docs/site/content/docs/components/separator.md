---
title: Separator
entry-id: vercsepara
entry-type: component
status: published
summary: A thin line between two things, across the page, up a row, or with a word in it.
package: separator
---
## Write it

Add `data-vera-separator` to your own `<hr>`, or to another element.

```html
<p>Signed in as Ada</p>
<hr data-vera-separator>
<p>Docs <span data-vera-separator="vertical" role="none"></span> Blog</p>
<div data-vera-separator role="separator">or</div>
```

Nothing here can be pressed, and there are no events. It is a look for your own markup.

## Draw a line across

Use an `<hr>`. A screen reader already knows it as a separator, so there is nothing to add. It has a space of 1em above and below.

## Draw a line up a row

Write `data-vera-separator="vertical"` on a `<span>` between the things it parts. The line is at least as tall as a line of text. In a flex row it is as tall as the row.

It needs a role, and you choose which.

- If it divides one group from another, write `role="separator" aria-orientation="vertical"`.
- If it is only there to look at, write `role="none"`.

## Put a word in the line

Write the word inside an element that isn't an `<hr>`. The line runs on both sides of it. Give it `role="separator"` when it divides the content, as "or" does between two ways to sign in. When the word is only a heading, such as "Today", leave the role out.

## Change the look

The line takes its color from `--vera-border`. In a document a rule of your own outside a layer wins over this look, so you can set the margins in your CSS as usual.

To take the look off one line, add `data-vera-look="none"` to it.

## Style it before the script runs

On a page that your server sends, load the package's `separator.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
