---
'@vera-components/resizer': patch
---

An arrow's step sizes are `data-vera-step-sizes="16 64"`. `data-vera-steps` is the mark of a list of steps, so a bar inside such a list took the mark for its sizes and said they were wrong, and a wrapper with sizes got the list's look. The old name is still read where it has a value, until the next minor version, and development names the new one.
