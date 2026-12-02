---
'@verajs/core': patch
'@verajs/renderer': patch
'@verajs/lite': patch
'@verajs/static': patch
---

Development only: two warnings name the fix that works today. `lists-unwired` says to key each row (`keyed(key, row)`, or `key={id}` in JSX) or to map a plain copy, and names automatic lists as experimental. `srcdoc-attribute` also names the JSX and TSX spellings of the property binding. Production bundles are unchanged.
