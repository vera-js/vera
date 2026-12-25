---
'@vera-components/rich-text-editor': patch
---

The types `RichTextEditor` and `Live` are interfaces now. A `Live` no longer passes for a `Record<string, unknown>`: hand over a copy, `{ ...it }`, where one is asked for. The members of both are the same.
