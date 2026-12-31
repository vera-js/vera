---
'@vera-components/alert': patch
---

By the `./kit` file, an alert that came with the page is no longer read out by a screen reader as the page loads: only one added later is, as with the tag. An alert that the importing script adds at once, with no `await` before it, counts as one that came with the page: give it `announce="polite"` to have it said. A copy of the file has it by the update of the package.
