---
'@vera-components/avatar-group': patch
'@vera-components/badge': patch
'@vera-components/breadcrumb': patch
'@vera-components/card': patch
'@vera-components/code': patch
'@vera-components/color-swatch': patch
'@vera-components/disclosure': patch
'@vera-components/empty-state': patch
'@vera-components/icon': patch
'@vera-components/meter': patch
'@vera-components/nav': patch
'@vera-components/pagination': patch
'@vera-components/separator': patch
'@vera-components/skeleton': patch
'@vera-components/spinner': patch
'@vera-components/stat': patch
'@vera-components/steps': patch
'@vera-components/textarea': patch
'@vera-components/timeline': patch
---

The kit file's `static dependencies` now says what the file needs whenever it runs, and a new line beside it, `static hydrationOptional = true`, says that a tag a server drew needs no script at all: not this file, not the renderer, not `@verajs/renderer/hydration`. Until now an empty list said the second thing and left the first unsaid, so a `<vera-spinner>` or a `<vera-icon>` with `src` that a script made on a page without the renderer drew nothing. Those two lists gain `@verajs/renderer`; the others name what the file imports. Read both as the class's own fields. `hydrationOptional` is never `false`: where it is absent, nothing is known.
