---
'@vera-components/rich-text-editor': patch
'@vera-components/markdown-editor': patch
'@vera-components/scheduler': patch
---

Words of a form were left out where a field had certain names, with nothing said: a form gives a field named `nextSibling` or `childNodes` in place of its own property. The rich text editor holds such a form whole, as your HTML, beside a plugin that reads forms too; a field called `name` or `title` changes nothing. A paste in either editor keeps its words whatever the page's fields and pictures are called: in Firefox and WebKit a picture named `body` had left the paste out. The scheduler reads an event's own words the same way.
