---
'@verajs/motion': patch
---

`./stagger`: a list whose items are put in one by one and then given their attribute starts at once. Each item was started twice and took two places in its group, so the whole list waited for as long as it is. An item whose value is written again, or that is taken out and put back under the same parent, keeps its place too.
