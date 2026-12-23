---
'@verajs/ssr': patch
---

A selector the server knows and cannot answer (`:hover`, `:focus-within`, `:is(.a, .b)`) is refused when there is an element to ask. On a fragment or an element that holds none, `querySelector` is `null` and `querySelectorAll` is empty, as in a browser, so a motion's `when: '.card:hover *'` is taken on the server as it is in the page.
