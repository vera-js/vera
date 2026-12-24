---
'@vera-components/tooltip': patch
'@vera-components/popover': patch
'@vera-components/hover-card': patch
'@vera-components/menu': patch
'@vera-components/date-picker': patch
'@vera-components/time-picker': patch
'@vera-components/notification-center': patch
'@vera-components/select': patch
---

A closed popup no longer makes the page slower to read. In Chromium, one closed tooltip, popover or menu was enough: after some changes of the page, a script that read a computed style made the browser lay the whole page out for that read. Now a popup asks for its place only from just before it opens until it has closed and faded out.

While it is placed it has the attribute `data-vera-placed`. A `position-area` of your own still wins.
