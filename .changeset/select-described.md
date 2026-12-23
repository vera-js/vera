---
'@vera-components/select': patch
---

`<vera-select>` says its description and its error: `aria-describedby` and `aria-invalid` on the element reach its trigger, where the focus is. They stayed on the element, so a hint or an error tied to it was shown and never read out. The description needs an engine with element references (Chrome and Edge 135, Firefox 136, Safari 16.4).
