---
'@verajs/ssr': patch
---

A style method takes the CSS name as written, as a browser does: `setProperty`, `getPropertyValue`,
`getPropertyPriority` and `removeProperty` lower-case a name in ASCII and keep a custom property's name verbatim, where
a property access (`style.backgroundColor`) stays camel-cased. The server set `background-color` for
`setProperty('backgroundColor', …)`, which a browser ignores, and `-c-o-l-o-r` for `setProperty('COLOR', …)`, which a
browser sets as `color`.
