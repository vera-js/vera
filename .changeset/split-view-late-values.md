---
'@vera-components/split-view': patch
---

The dividers between panes that come into `<vera-split-view>` later have their `aria-valuenow`, `aria-valuemin` and `aria-valuemax` from the start, as those drawn with it. They had none until they were focused or moved.
