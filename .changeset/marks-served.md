---
'@vera-components/avatar': patch
'@vera-components/button': patch
'@vera-components/checkbox': patch
'@vera-components/inline-edit': patch
'@vera-components/switch': patch
---

A server writes the mark on your own element inside the tag, so it has its look before the script comes and with none: `data-vera-avatar` on the image, `data-vera-button` and the variant, appearance, scale and shape on the control, `data-vera-checkbox`, `data-vera-inline-edit`, and `data-vera-switch` with `role="switch"`. In HTML that nothing renders, write the same marks yourself; each README says which. On a button, a mark that says what the tag says follows the tag from then on. Any other mark that was in the HTML is yours: an input moved out of its tag keeps it, and a switch keeps its `role="switch"`.
