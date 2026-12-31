---
'@vera-components/button-group': patch
'@vera-components/copy-button': patch
'@vera-components/error-summary': patch
'@vera-components/hover-card': patch
'@vera-components/image': patch
'@vera-components/popover': patch
'@vera-components/resizer': patch
'@vera-components/tooltip': patch
---

New: `./kit`, the same as a component, such as `<vera-popover>` or `<vera-copy-button>`: one readable file with its CSS in `static styles`; and `./behavior`, what this package does with no look. They need `@verajs/core` and `@verajs/styles`, which are optional peers: the import and the stylesheet of before need neither.
