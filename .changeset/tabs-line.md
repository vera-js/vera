---
'@vera-components/tabs': patch
---

The line under the selected tab moves to the next one in every engine. In Firefox it went straight there. It is the selected tab's own `::after` now, no longer the list's: a page that styles it writes `[role="tab"][aria-selected="true"]::after` for `[slot="tabs"]::after`, and one with an `::after` of its own on its tabs takes the line's place with it.
