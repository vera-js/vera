---
'@vera-components/select': patch
---

Letters typed right after a searchable `<vera-select>` opens all reach its search line. The search gets the focus a frame after the open, and until then a letter moved the highlight and was lost to the search, so on a slow frame "lis" searched for "is". Backspace and Delete in that moment no longer take a value away, and Tab leaves the select, where it went to the search of the list it had just closed.

A letter typed on a closed `<vera-select>` with a search line opens it and is the first letter of the search's text. It moved the highlight and was not in the search, so "lis" searched for "is". Without a search line nothing changes.
