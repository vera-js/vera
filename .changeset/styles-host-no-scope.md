---
'@verajs/styles': patch
---

Fixed: on an engine with no `@scope` (Safari before 17.4, Firefox before 128), a light component's `:host` rules styled the page's own root: a `:host { padding: 1em }` put the padding around the whole page. `:host` is the component's tag there.
