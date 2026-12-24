---
'@vera-components/otp-input': patch
---

Marks on your own `<input>` do what `<vera-otp-input>` does around it: `data-vera-otp-input` with `otp-input.css` draws the boxes from its `maxlength` with no script, and `@vera-components/otp-input/plain`, with no core, cleans a pasted code, tells `otpcomplete` at the input, lights the box the caret is in, and serves `data-vera-autosubmit`, `data-vera-masked` and a reveal button that names the input in `aria-controls`. `<vera-otp-input>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
