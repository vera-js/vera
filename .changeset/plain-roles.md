---
'@vera-components/radio-group': patch
'@vera-components/chip-group': patch
'@vera-components/sortable-list': patch
---

The README has you write the role on your own element (`role="radiogroup"` on the fieldset, `toolbar` around chips, `list` on a sortable `<ul>`), so a screen reader has it before the script has run. Nothing changes where you leave it out: the import writes it, a frame after the element is added.
