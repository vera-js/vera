---
title: Table of contents
entry-id: veratoc001
entry-type: component
status: published
summary: A list of links to a page's headings that marks the section being read.
package: toc
---
## Write it

Put your own list of links inside `<vera-toc>`. Each link points at a heading's `id`.

```html
<vera-toc>
  <nav aria-label="On this page">
    <ol><li><a href="#one">One</a></li><li><a href="#two">Two</a></li></ol>
  </nav>
</vera-toc>
<h2 id="one">One</h2><p>Text</p>
<h2 id="two">Two</h2><p>Text</p>
```

- As people scroll, one link is marked with `aria-current="true"`.
- The links work before the script runs.
- It doesn't write the list for you. Make it where you make the page.

## Show smaller sections

Put a list inside an item.

```html
<vera-toc>
  <nav aria-label="On this page">
    <ol>
      <li><a href="#toc-a">One</a><ol><li><a href="#toc-b">One, a part</a></li></ol></li>
      <li><a href="#toc-c">Two</a></li>
    </ol>
  </nav>
</vera-toc>
```

## Make room for a fixed header

If a header covers the top of the page, set `scroll-padding-top` on what scrolls, or `scroll-margin-top` on the headings. Links then stop in the right place, and the right one is marked.

## Know which link is marked

- It is the last heading that has reached the top. Above the first heading, it is the first link.
- A link that someone pressed stays marked until they scroll.
- Near the end of the page, short last sections each get their turn.
- A list that scrolls in its own box keeps the marked link in view.

## Keep your own look

Add `data-vera-look="none"` to `<vera-toc>`, and style `a[aria-current="true"]` yourself.
