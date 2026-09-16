# Divergence register

Recorded, principled differences. Anything not listed here is expected to behave identically.

## `when` — condition language is host-native
Same key, same gating role. **Vera takes a CSS selector** (`when: '.open'`) — its host is a
component framework where state reaches the DOM as classes. **Omni takes a state expression**
(`when: 'open'`, `when: '@cart > 0'`) — its whole grammar conditions on expressions. Neither side
accepts both languages in one attribute; a leading-character sniff was considered and rejected as
two condition systems in one key.

## `function` — the registered-JS door
Vera ships it (stage 6, 2026-09-10): the attribute NAMES a function registered from page code
(`wireFunctions({ name: fn })`, or `{ run, setup }` for consumers holding per-element resources) and
never contains one. Vera's `sequence` is its first consumer — `function: 'sequence'` + `frame-*`
settings; the `frame` keyframes key is retired. Omni REFUSES the name rather than reserving it: with no function door wired, `function: '…'`
is unknown at parse and reports `motion-function-unknown` — which is what the shared corpus pins for
omni's branch, and what its re-vendored vocabulary emits. (`tick` is the name omni reserves; this
entry said `function` was reserved, which it never was.) Implementation is deferred until its WP-side
registration surface is designed — a sequencing posture, not a security one (a registry-named
function is the enqueued-script trust boundary, not content JS; an earlier stored-XSS framing of
this divergence was wrong and is corrected here).

## expression-`when` — an omni extension, structurally reserved
The `when` reservation above the selector sniff (SPEC: bare identifiers/expressions never mean a
selector) exists FOR this: omni's expression engine already gates its other directives, and its
motion `when` is intended to accept expressions there too. Not yet shipped in omni's motion driver
either — its step 5 shipped selector-`when` only. Lands as `omni: shipped, vera: pending` if
vera's state destination materializes; otherwise it stays a recorded omni extension. Either way the
grammar space is held open on both sides, which is what the reservation buys. (The `progress`
destination below took the first of those two paths on 2026-09-15.)

## `progress` page-scoped key (`@name`) — `omni: shipped, vera: pending`
**Not an omni extension, and recording it as one would have been wrong.** Vera's own `SPEC.md`
already specifies the `progress` destination — `'--name'` writes a custom property, a bare `name`
writes a state key — so omni built what vera had specified and vera has not built it yet. The
page-scoped `@name` form follows from the same row.

Vera's branch in the corpus keeps its current refusal, because that is what vera does today; omni's
branch holds its accepted result. This is a build gap, not a design difference, and it closes when
M6's state layer lands — at which point the row leaves this register rather than being reworded.

Vera's shape is RULED (Brian, 2026-09-15) and recorded in the portal's M6 plan: bare `name` is the
nearest carrier, `@name` is the page, the destination lives in the layer that owns state rather than
in motion core, it is refused BY NAME when that layer is not wired, forbidden names are refused, and
it writes at most once per frame and only on a quantized change. Omni's shipped semantics are the
twin reference.

## Inline scroll axis (`left` / `right`) — TEMPORARY, rectification REQUIRED
Vera takes the scroll axis from the REGION — `data-vd-motion-group`'s `axis`, default vertical — so
`left` and `right` are **axis-neutral aliases** it accepts and normalises. Omni has no region
concept to carry an axis, so it refuses the inline-axis keywords in a scroll half from 2026-09-15.

**This is not a settled divergence and must not be read as one.** Brian ruled the refusal an interim
state that MUST be rectified: horizontal returns when omni adopts vera's region concept
(`axis: 'horizontal' | 'vertical'`, default vertical). Until then omni has no horizontal scroll
timeline at all. The row exists so the corpus has a pointer to that obligation, not to license the
difference.

## Forbidden state-key names — same guarantee, different mechanism
Neither engine will let a `progress` destination shadow an inherited member of `Object.prototype`.
**How each one guarantees that differs, and the difference is structural rather than a matter of
taste.** Ruled 2026-09-16.

**Vera relies on the CARRIER.** Its state carrier is created with `Object.create(null)`
(`engine.ts:935`), so a key named `toString` is ordinary DATA on it — there is no inherited member to
shadow. A name screen is defence in depth, not the mechanism. This is the stronger form, because a
blocklist has to be complete and `Object.prototype` gains members over time.

**Omni relies on the LIST**, extended to the whole `Object.getOwnPropertyNames(Object.prototype)`
family rather than a hand-picked subset — a subset is how `toString` came to be missing from it. The
carrier route is **closed to omni**, and measurably so rather than by preference: its page state is
WP core's store, and core's `shouldProxy` ends `supported.has(candidate.constructor)` with
`supported` holding `Object` and `Array`. `Object.create(null).constructor` is `undefined`, so a
null-prototype state object is not proxied at all and would silently stop being reactive — a worse
failure than the shadowing, and an invisible one.

**What this means for a reader:** the guarantee is the same on both sides and should be relied on the
same way. Where they differ is what happens if the guarantee is ever wrong — vera's failure mode is a
key that is merely data, omni's is a name its list did not enumerate. That is why omni's list is
derived from the engine rather than written out by hand.

The corpus pins both answers for `@toString` once omni's extended list ships; until then that shape
is deliberately unpinned rather than recorded at a value the ruling has already superseded.

## Rule-name hash — same function, different encoding
Both engines name generated rules by **FNV-1a 64-bit** content hash. The function no longer
diverges: vera moved from 32 to 64 bits on 2026-09-13 and its `fnv1a64` now matches omni's column
in `fixtures/hash-vectors.json` exactly.

What remains is the ENCODING, and it is deliberate on both sides. omni spells the 64 bits as 16 hex
characters; vera spells them as **two 7-character base36 halves** (14 characters). Still not a
defect, for the original reason: the spec's determinism requirement is intra-implementation — a
server and client of the *same* engine must agree on a name, and omni pages and vera pages never
share generated rules.

**Vera tried a denser encoding first and reversed it on measurement**, which is worth recording
because the reasoning looks right and is wrong. A CSS identifier accepts all 64 symbols of
`[A-Za-z0-9_-]`, so packing six bits per character reaches 11 characters where hex needs 16 — and
that is true. But it costs a 64-character alphabet literal that gzip cannot compress plus a
hand-rolled packing loop, measured at **105 B gzipped per bundle**, to save three characters in a
marker that repeats on every element and in every selector — i.e. in exactly the position gzip
erases. `toString(36)` is free and built in. The lesson generalizes: a denser ENCODING pays per
occurrence, its TABLE pays once per bundle, and repeated occurrences are nearly free after
compression.

**Vera's earlier 32-bit reasoning is withdrawn, and why is worth carrying.** It rested on "a
collision's cost is a wrong animation on one page, not corruption" — but a wrong animation IS the
defect, since `acquire` discards the `cssText` it is handed on a hash hit. A searched-for pair
(`r7wzx` / `ra6cd`) demonstrated it. Width was also nearly free once the alphabet was counted
properly, and against a TARGETED second preimage — the attack model that matters, since a rule's
hash is public in its own selector — 64 bits is a 2^32 improvement rather than a rounding error.

**Separately, and more important than width: a name must cover its own content.** Vera's marker was
hashed from a curated summary of the parse while one emitted declaration (`animation-range`) was
built from a setting (`scroll`) that summary did not include — so two elements differing only in
scroll range shared a name and the second's rule was silently discarded. Vera now hashes the emitted
rules themselves, with the marker held out of its own selector. Any implementation whose marker is a
hash of *inputs* rather than of *output* is exposed to this independently of width; it is recorded
here because the naming rule is shared surface even though the defect was vera's alone.
