---
'@vera-components/time-picker': patch
---

A mark on your own box around an `<input type="time">`, `<div data-vera-time-picker>`, does what `<vera-time-picker>` does: `@vera-components/time-picker/plain` and `time-picker.css`, with no core. Its options are `data-vera-interval`, `data-vera-hour-cycle`, `data-vera-now-label`, `data-vera-clear-label` and `data-vera-trigger-label`. The mark on a part that the element writes was `data-vera-time-picker="popup"` and is now `data-vera-time-picker-part="popup"`; style the parts by `data-vera-part`, as before. `<vera-time-picker>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
