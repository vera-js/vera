---
'@vera-components/input': patch
---

Marks on your own `<input>` do what `<vera-input>` does around it: `<input data-vera-input>` with `input.css` has the look and needs no script; the clear and reveal buttons, the caps-lock hint and the busy mark are yours to write beside it in an element with `data-vera-input-box`, and `data-vera-shortcut` is a key that goes to the field. `@vera-components/input/plain` works them, with no core; `@vera-components/input/plain-stepper` works a stepper of yours beside a number input. `<vera-input>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
