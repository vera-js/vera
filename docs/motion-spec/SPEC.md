# The shared motion surface — vera ↔ omni

The unified grammar and observable behavior of `data-vd-motion` (vera) and `data-omni-motion`
(omni). **The contract is the attribute grammar and what a page observably does — never the
implementation.** Engines stay free behind it; conformance is pinned by the fixtures beside this
file, run by both repos.

Vera is the primary product and the guide; omni follows unless a divergence is recorded in
`DIVERGENCES.md`. Spec changes are negotiated between the two sessions and ratified by the owner
before landing — this file only ever contains ratified state.

## What "aligned" means

Two engines are aligned when they accept the **same authored attributes** and produce the **same
observable behavior**, proven by the shared corpus plus the behavior fixtures. Byte-identical
output is required only for what decides **whether two elements share an animation** — rule naming
and content coverage — because that is where a difference changes what a page does rather than how
it is spelled. Prefixes and selector spelling are each engine's own.

Ratified by the owner on 2026-12-12 (it was provisional from 2026-09-15); omni carries it word for word in its
`memory/unified-motion-architecture.md` (omni f3e2aa0cd).

## The attribute — three forms

```
"fade-up"                                a preset name (a wired preset pack resolves it)
"{ preset: 'fade-up', scroll: '60%' }"   a preset, tuned — explicit keys always win
"{ keyframes: { … }, …settings }"        the full object
```

## The object — two halves

Animated properties live inside `keyframes:`; settings live outside it. **Inside `keyframes`, `%`
is progress along the animation. Outside, `%` is a position on the screen** (0% top, 100% bottom,
like CSS `top:`). A key in the wrong half is refused by name with the move spelled out.

Progress runs 0–100 like CSS keyframes. The ±300% extrapolation range lives on `scroll`, where
"begin before the element is anywhere near the screen" is a real capability.

## Keyframes

- Value grammar: `'<progress%> <value>'` pairs, comma-separated; a lone value is the end value.
- Width bands merge over the base: `'…; [phone]: …'` (registered name) or `'…; [0-560]: …'`.
- Per-property easing: the nested form `{ frames: '…', ease: '…' }`.
- The property table is **generated data**, never prose: `packages/motion/motion-vocabulary.json`
  in the vera repo (regenerate: `node scripts/sync-diagnostics.mjs`; drift-pinned by its `--check`).

## Settings

| key | value | behavior (observable) |
| --- | --- | --- |
| `scroll` | `'a'` or `'a, b'` | **where it begins and ends** — one token = leading edge at that screen %; long form `'<edge> <screen %>'`; comma required (a space pair is a single alignment). Scrub spreads progress across the span; play runs at each end |
| `play` | **bare number, SECONDS** (ratified 2026-09-09; `'600ms'` is refused) | crossing the first `scroll` line runs the keyframes over that time, to the painted end (progress 1, or a last frame past it); a second line is the EXIT (reverse); one line reverses crossing back, to the painted start (progress 0, or a first frame before it), whatever the authored frames; per-segment easing applies during the run |
| `when` | host-native condition — **selector in vera, expression in omni** (see DIVERGENCES) | **gates**: animates while true, rests at its start otherwise; a gate is a STATE (ruled 2026-12-12): one matched when the page loads shows its end state without animating, a change after load waits until the element has first been seen, and once seen a change plays where it is and scrolling never replays it (cases: `fixtures/when-gate-behavior.json`); `when` + `play` = a UI transition; RESERVED: a value beginning `.` `#` `[` `:` (or containing a combinator) is always a selector; a bare identifier/expression is reserved for a future state-expression gate and MUST NOT be given selector meaning — bare tag-name selectors are deliberately sacrificed (nobody gates motion on `div`). Ratified 2026-09-09 |
| `run-once` | boolean | first forward play latches at the end, forever — survives gates closing and attribute edits. The end is progress 1, the painted end (or a last frame past it), even when the last frame sits before it: a scrub latches there and a play runs there (`'50% 0'` paints 1 → 0 → 1, latches at 1 and plays to 1). A ramped play completes when its ramp ARRIVES, so a scroll back mid-ramp still reverses it; the transition lane completes when its state marker latches (the transition may still be running) |
| `anchor` | `'self'` (default) \| `'root'` (`'document'`/`'window'` synonyms — the scroller itself) \| `'closest(<selector>)'` — nearest matching ancestor **including the element itself** (platform `Element.closest` semantics, ratified 2026-09-09) \| `'<selector>'` — first match in the element's own root | whose box `scroll` measures. Implementation order is inverted across engines: vera ships bare selectors today, keywords + `closest()` post-stage-5; omni ships keywords + `closest()` today, bare selectors next |
| `ease` | CSS timing function, verbatim | per-SEGMENT curve (the CSS model on both sides); COMPOSES with `play` (lift executed both engines 2026-09-10) — the play clock is linear and the easing reshapes each segment as the ramp sweeps it |
| `inertia` | seconds | smoothing toward the scrub target; refused beside `play` (they contend for the same write) |
| `progress` | `'--name'` → custom property; bare `name` → state key | **exposes the number**; destination by name shape |
| `stagger` | offset, on the PARENT | offsets siblings — scroll-space under scrub; per-sibling time delay under play, scaled by the play duration, mirrored on the way back: the last in leaves first, and every sibling rests at its start (shipped; it replaced the `motion-stagger-with-play` refusal; `fixtures/stagger-reverse.json`) |
| `preset` | name | expands FIRST wherever written; explicit keys always win; preset tables merge, explicit pack over shipped |
| `function` | bare identifier — a registered function's NAME, never code | the third destination: the element's number handed to registered JS (`wireFunctions` in vera), for what CSS cannot express; may be the whole animation (no `keyframes`); a throwing function is disabled per element and reported. Registry semantics: first registration wins, collisions reported. vera: shipped; omni: grammar reserved (see DIVERGENCES) |
| `hold` | `'start'` \| `'end'` \| a progress `0`–`1` (number or its string spelling) | **where the element rests under reduced motion** (below). It reaches a rule's name only where it changes a rule's text: a transition held at its start (its reduce rule writes the base), and a scrub's declared rest. A unit, a number outside 0–1 or another word is refused by name (`motion-setting-hold`) and the element keeps its default rest; a progress strictly between 0 and 1 on a played transition is refused by name (`motion-hold-transition-number`: no keyframes to stop between), and it rests at its end |

## Reduced motion (shared, ruled 2026-12-14)

Under `prefers-reduced-motion: reduce` nothing animates: every element **rests** at one point of its animation.

- **Plays and transitions** rest at their END (progress 1). `hold: 'start'` rests at the start instead.
- **A `when` gate still decides its state:** an unmatched gate rests at its START; a matched one rests as above.
- **Scrubs** rest where they would be with the element **centered in the viewport**, read from the element's own range at
  activation and again on every re-measure:

      y_c  = elementTop + elementSize / 2 − viewportSize / 2
      rest = clamp((y_c − rangeStart) / rangeSize, 0, 1)        (a zero-size range: 1 once y_c ≥ rangeStart, else 0)

  A `hold` overrides it. The default range rests at ½; a reveal that ends before the element is centered rests at 1, an
  exit that begins after it at 0.
- **With no geometry** (a server's first paint, a page without scripting) a scrub rests at the value its centered rest
  takes for **every** geometry, when there is one, else at 1. Writing each range end `e p` as `T + e·S − p·V` and
  t = S/V, a = ½ − e₁, b = ½ − p₁, c = e₂ − e₁, d = p₂ − p₁: the rest is clamp((a·t − b)/(c·t − d)), monotone in t over
  the interval where the range runs forward, so it is constant iff its clamped values at that interval's two ends agree
  (an end where the range size reaches 0 reads 1 or 0 by the sign of the numerator there). A range measured on another
  element (`anchor` other than `self`) is never constant. Stated limit: an exit fade whose rest is not constant rests
  faded out until scripts run. That rest is **declared in the element's own rule** (`--vm-rest: <rest>`, rounded to 4
  decimals, nothing when it is 1), so it is part of the rule's text and therefore of its name, and no element is
  written one by one; the client's measured rest, written on the element while it rests, overrides it.
- **A transition held at its start** gets its own name, whose reduce rule writes its base: no element is marked.
- **Precedence:** an explicit disable (`disableMotion()`) > resting > running. Touch-disable yields to reduced motion: a
  touch device whose visitor asked for less motion rests, as a desktop does.

Cases, every value derived from the arithmetic above (not an engine's output): `fixtures/motion-reduced-rest.json`.

## The engine sentence (shared, ratified)

> One number per element — how far through its `scroll` range it is — aimed at generated CSS.
> Scroll drives it (scrub), or play drives it. WAAPI-free on both sides. **Play is not a single
> mechanism:** where a transition can express the value — the common from→to shapes — it compiles to
> CSS TRANSITIONS and the compositor owns the clock; everything else (multi-stop pulses,
> `progress`/`tick` riders, width bands, mixed-shape composites) keeps the linear ramp. The
> dispatch is compile-time.

Load-bearing measurements behind that sentence (all in vera's browser suites, independently
confirmed on omni's harness where noted):

- `@keyframes` names resolve per tree scope, engines DISAGREE on document fallback → rules are
  delivered into the tree that uses them. `@property` registration reaches shadow trees in all
  three engines → registered once. (`tests/browser/keyframes-tree-scope.test.js`)
- A transition on the registered variable does NOT retime `animation-delay: calc(var(--p) * -1s)` —
  the delay resolves to the transition's target immediately, unanimously (3/3 engines, both
  harnesses; beware the parent-inheritance phantom recorded in the test). Hence the ramp, for the
  shapes a transition cannot express.
  (`tests/browser/motion-registry.test.js`)
- An unregistered custom property flips at the transition midpoint instead of interpolating —
  registration is a requirement, not decoration.

## Fixtures

`fixtures/` holds the shared corpus both repos run. Contribution flow: either side adds cases here;
the other vendors. Current contents are indexed in `fixtures/README.md`.
