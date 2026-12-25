---
'@vera-components/table': patch
---

The options have `data-vera-` before their name: `data-vera-zebra`, `-density`, `-borders`, `-sticky`, `-stacked`, `-sort` and `-moved-message` on the table, `-numeric` and `-movable` on a header, `-numeric` and `-sort-value` on a cell, `-value-text` on a resize handle. A stacked cell's column name is `data-vera-cell-label` (before: `data-label`). The name before is still read, until the next minor version, and development names the new one.
