---
'@vera-components/table': patch
---

A row can open to show its details: write `<button type="button" data-vera-part="expand">` in the row, and the `<tr data-vera-part="detail">` right after it is shown and hidden by a press. `beforetableexpand` can stop it, `tableexpand` follows it, and `expand(row, open)` does it from a script. A page that links `table.css` shows a closed row where scripting is off.
