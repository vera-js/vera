---
"@vera-components/combobox": patch
---

`strict`: a choice from the list makes the field valid while its `input` event runs, no longer just after it. In Firefox the message of a refused submit could stay up over the list and take the presses under it.
