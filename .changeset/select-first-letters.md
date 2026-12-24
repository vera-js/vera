---
'@vera-components/select': patch
---

Letters typed right after a searchable `<vera-select>` opens all reach its search line. The search gets the focus a frame after the open, and until then a letter moved the highlight and was lost to the search, so on a slow frame "lis" searched for "is". Backspace and Delete in that moment no longer take a value away.
