---
title: Code
entry-id: veracode01
entry-type: component
status: published
summary: A look for code in a sentence or in a block.
package: code
---
## Write it

Add `data-vera-code` to your own `<code>`, `<samp>` or `<pre>`.

```html
<code data-vera-code>npm install</code>
```

Code in a sentence gets a light background. A long name wraps, so it never makes the page wider.

## Style a whole article

Put `data-vera-code` on the box around your text. Every `<code>`, `<samp>` and `<pre>` inside takes the look.

```html
<article data-vera-code>
  <p>Call <code>wire([renderer])</code> once, then press <kbd>Enter</kbd>.</p>
  <pre><code>import { wire } from '@verajs/core';
wire([renderer]);</code></pre>
</article>
```

A `<kbd>` is a key, not code, so its look is left alone.

## Show a long block

A `<pre>` keeps its spaces and scrolls sideways. Give a long one `tabindex="0"` and a name, such as an `aria-label`, so that people can reach it with Tab and scroll it with the arrow keys.

## Use your own font

It uses the system's font for code. Set `font-family` on the element for another one.

## Know what it can't do

It doesn't color the words of a language. To give people a way to copy the code, put a [copy button](/docs/components/copy-button) beside it.

## Style it before the script runs

On a page that your server sends, load the package's `code.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
