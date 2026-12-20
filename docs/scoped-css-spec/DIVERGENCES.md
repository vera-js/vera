# Divergence register

Recorded, principled differences. Anything not listed here is expected to behave identically.

## Where the CSS lands
**Vera** delivers into the tree the element renders in: the document, or the shadow root that holds it, so a
`@keyframes` reaches a shadow-rooted element (keyframes resolve per tree). **Omni** hoists to the document head.

## When a rule is removed
**Vera** counts the elements using each hash in each tree and removes a rule a frame after its last user leaves, if it
is still unused then: a page that lives for hours and swaps content would otherwise keep one rule for every text it has
ever seen, and the frame's wait keeps a keyed reorder (leave and return in one task) from removing and re-inserting it.
**Omni** renders whole pages and never removes one.

## Who writes the attribute
**Vera**: authored markup only; a content value is never written into `data-vd-css`. **Omni**: capability-gated block
attribute. Both run the strip-list regardless.

## Query tokens
**Omni** reads its site's breakpoint and container tokens. **Vera** takes none unless configured. The step is the same
when tokens are given.

## Reserved `@property` namespaces
Which registrations are renamed is engine configuration, not grammar: the prefix's own namespace always, plus a list
the engine passes. **Omni** passes the namespaces its pages' frameworks type (Tailwind's, WordPress's). **Vera** passes
none by default (`scopeCss(raw, prefix, tokens, reserved)`), so only `--vd-*` is renamed. Each list has its own fixture.
