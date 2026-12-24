---
'@vera-components/button': patch
---

`@vera-components/button/plain` gives your own `<button data-vera-button>` or `<a data-vera-button>` what `<vera-button>` does, with no element around it and no core: `data-vera-wait="Saving"` refuses every press and submit, keeps focus and width, turns a mark over the label and is said to a screen reader, and `data-vera-done` is said when it ends. `<vera-button>` now says a `done-label` written in the same step that takes `pending` off.
