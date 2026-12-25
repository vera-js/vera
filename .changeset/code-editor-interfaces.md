---
'@vera-components/code-editor': patch
---

The types `CodeEditor`, `Live` and `SuggestionsChangeDetail` are interfaces now. A `Live` or a `SuggestionsChangeDetail` no longer passes for a `Record<string, unknown>`: hand over a copy, `{ ...it }`, where one is asked for. The members of all three are the same.
