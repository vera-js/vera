---
'@vera-components/date-picker': patch
---

A mark on your own box around an `<input type="date">`, or around a range's two, `<div data-vera-date-picker>`, does what `<vera-date-picker>` does: `@vera-components/date-picker/plain` and `date-picker.css`. The calendar it opens is `<vera-calendar>` as before. Its words are `data-vera-trigger-label` and `data-vera-clear-label`. In both, a button or a popover of your own that comes into the page after the input is used; until now ours stayed. A listener on the element itself hears `input` and `change` once for a chosen day; it heard the calendar's own too. The mark on a part that the element writes was `data-vera-date-picker="popup"` and is now `data-vera-date-picker-part="popup"`; style the parts by `data-vera-part`, as before. `<vera-date-picker>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
