---
'@vera-components/radio-group': patch
---

A mark on your own fieldset, `<fieldset data-vera-radio-group>`, does what `<vera-radio-group>` does around it: `radio-group.css` has the looks with no script (`data-vera-appearance`, `data-vera-orientation`), and `@vera-components/radio-group/plain`, with no core, the arrows on every engine, the states, `data-vera-readonly` and `data-vera-deselect`. `<vera-radio-group>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
