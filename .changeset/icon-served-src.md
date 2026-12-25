---
'@vera-components/icon': patch
---

A server-rendered `<vera-icon src>` draws a later change of `src`, and development no longer says that it has two sources. It took the `<svg>` the server drew for one of the page's own. As with every element, a page that serves icons wires `hydration` (`@verajs/renderer/hydration`): without it the icon now stands there twice, where before the served one stood alone and never changed.
