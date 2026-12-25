---
'@vera-components/copy-button': patch
'@vera-components/listbox': patch
'@vera-components/input': patch
'@vera-components/menu': patch
'@vera-components/select': patch
'@vera-components/steps': patch
'@vera-components/table': patch
'@vera-components/timeline': patch
---

The check, the sort triangles, the reveal button's dot and the table's minus are shapes, no longer characters, and the select's buttons say `×`, which every font has. A page font that lacks a sign makes the browser look through the computer's fonts for it, which held up the first drawing. A page that gives its own check with `content` also takes the shape away: `border: 0; rotate: none; inline-size: auto; block-size: auto` (for the table's triangles, `clip-path: none; background: none`).
