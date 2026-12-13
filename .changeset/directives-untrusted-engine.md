---
'@verajs/directives': patch
---

`data-vd-untrusted` now holds in `@verajs/directives` as it did in `@verajs/directives/core`: nothing on or under the marker activates, server-renders or runs a delegated handler, including across shadow hosts, and a marker added to a live region tears it down. In `@verajs/directives/core`, a link (`<a>`, `<area>`) at the top of a shadow root under a marked host is refused too; before, its URL's `host` stopped the climb to the marker.
