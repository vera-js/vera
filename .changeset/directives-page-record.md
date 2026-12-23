---
'@verajs/directives': patch
---

`data-vd-scroll-lock` and `data-vd-doc-class` count their holders on the document, so two copies of the pack on one page share the count:
the last to let go used to leave the page locked. A popped-out window has a count of its own, and an overflow the page writes while it is
locked stays. A `data-vd-focus-trap` inside another keeps the focus: one Tab moved it twice, past an item or out of the inner trap. A
trap inside a shadow root goes round its own items, and Tab from the trap element itself goes to the first item.
