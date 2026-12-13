---
'@verajs/directives': patch
---

`watch` no longer stops a legitimate watch after ten changes from outside. Its cap counts only its own cascade: each
write a watch makes is tagged with its cascade, a firing counts when every key it fires on still holds what one
cascade's write put there, and any other change starts a fresh cascade (a watch fed by another watch's write on every
keystroke starts each keystroke at one); ten firings in one cascade run, the eleventh is refused with `watch-loop`. Before,
a body that read nothing, `{ q: { page: 1 } }`, was refused from the eleventh change on.

`persist` takes a comma list, `data-vd-persist="theme, cart.items"`: a repeated entry counts once, a dotted entry
restores through its root, and an entry overlapping another in the same list is refused as `persist-overlap` while the
rest wire. An entry is stored only once the visitor changes it from its declared default, so a site that changes its
default still reaches a visitor who never chose; before, the first visit stored the default. Directives gain
`ctx.wrote(key)` and a tag on `ctx.run(assignments, tag)`: a tagged write is noted, and `wrote` answers its tag while
the store still holds what it wrote.
