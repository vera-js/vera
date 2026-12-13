---
'@verajs/directives': patch
---

`data-vd-untrusted` can now hold in `@verajs/directives` as it does in `@verajs/directives/core`: wire the new `untrusted` pack (`import { untrusted } from '@verajs/directives/untrusted'`; `wireDirectives([untrusted, …])`) and nothing on or under the marker activates, server-renders or runs a delegated handler, including across shadow hosts, and a marker added to a live region tears it down. The pack is opt-in so a page that marks nothing pays nothing; development warns (`untrusted-not-wired`) when a marker is met with the pack not wired. In `@verajs/directives/core`, a link (`<a>`, `<area>`) at the top of a shadow root under a marked host is refused too; before, its URL's `host` stopped the climb to the marker.
