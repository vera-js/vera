---
'@vera-components/markdown-editor': patch
---

**More signs turn when they are finished, with `symbols="never"`**, each in a step of its own that one undo takes back: `> `, `+ `, `3. ` and any number of one or two digits, `- [ ] ` and `- [x] `, `***` alone in its line, `__bold__`, `***both***`, code between two or more backticks, `[words](address)` and `![words](address)`, three backticks or `~~~` with Enter, and a table with its line of dashes, whose next rows may be written by hand under it. They stayed letters since 0.2.3. `2*3*4`, `2024. A year`, `#1`, `-5` and `<b>` stay as typed, as before.

**`__init__` by itself turns bold now**, as nothing tells it from `__bold__`; one undo brings it back. `my__init__x` and `a.__init__` stay.

A sign that stays a letter is written so that every reader takes it for one: `\<!-- note -->` and not `<!-\- note -->`, and every backtick of a run gets its `\`.
