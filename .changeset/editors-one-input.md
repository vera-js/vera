---
'@vera-components/rich-text-editor': patch
'@vera-components/markdown-editor': patch
'@vera-components/code-editor': patch
---

A form around the editor hears one `input` for a change, from the textarea. The browser's own event for the editable area came to it as well, with no value to read: in every browser for the rich text editor, in Firefox and Safari for the other two.
