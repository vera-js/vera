---
'@vera-components/rich-text-editor': patch
---

The editor gives your HTML back with what it has no name for: every attribute, `<b>`, `<i>` and `<del>`, an item's words with no `<p>`, a one-line text with no tag around it, any `rel` word and `target`, and the comments and white space between blocks. It shows few of the attributes itself, so no directive starts in it. An attribute that runs (`onclick`, `srcdoc`, a script's address) now keeps the text in the textarea, where it was dropped before, and so does a `<style>` or a `<meta>` that begins the text. A paste brings none of this. A picture written in its own address (`data:image/…`) opens. `keeps` in a plugin's spec names the other tags and the inner elements it keeps.

A `<span>`, a `<small>` and their like around words, and a `<div>`, a `<section>` and their like around blocks, no longer keep the text in the textarea: they come back as they were. A list item that begins with a heading or a list keeps it, where it was put outside the list.

A mark inside another is written once: of two that begin together, the one that goes on longest is the outer one, where the schema's order split it into several. The value is written in a document no window shows, so writing it loads no picture and makes no custom element.
