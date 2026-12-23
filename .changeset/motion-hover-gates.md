---
'@verajs/motion': patch
---

A `when` gate takes hover, press and focus: `when: '.card:hover *'`, `':active'`, `':focus-visible'` play in CSS, forward on entering
the state and back on leaving it. They were refused by name. Where nothing hovers, `:hover` reads as never true, so a tap leaves nothing
stuck.
