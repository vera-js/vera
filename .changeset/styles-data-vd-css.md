---
'@verajs/styles': patch
'@verajs/directives': patch
---

`data-vd-css`: scoped CSS written in markup. `@verajs/styles/css` takes an element's `data-vd-css` text, scopes it to that element with `@scope`, sanitizes and hashes it, and delivers it once per tree as an adopted sheet; `@verajs/styles/css-served` takes rules a server, build step or editor already scoped (a `<style data-vera-css="<hash>">` and the hash in the attribute) and only delivers them, with no pipeline. Both entries share one record per tree, run the pipeline once per distinct text, remove the rules a frame after their last element leaves, and restyle an element moved into another tree there. In the directives engine, a directive's own write-back of its attribute no longer restarts it, at no extra read or lookup.
