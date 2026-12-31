---
'@vera-components/date-picker': patch
'@vera-components/menu': patch
'@vera-components/notification-center': patch
'@vera-components/time-picker': patch
---

In the `./kit` file, a popup that fits on neither side of its button slides into the window, as the tag's own does. The rule for it stood behind a selector, where a browser drops it. In a copy of the file, take `:host` or `:where(:host)` out of the line that says `@position-try --vera-slide {`.
