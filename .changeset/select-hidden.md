---
'@vera-components/select': patch
---

`<vera-select hidden>` is hidden. The host's `display` came from an author-origin rule in both modes (`:host` in the shadow root, a scoped rule in light DOM), which outranks the browser's own `[hidden] { display: none }`, so a hidden select stayed on the page. The root rule is now keyed so that a hidden host has no author `display` at all and the browser's rule hides it, whether `hidden` is set before or after the first render; `hidden="until-found"` keeps its block box, as the browser intends.
