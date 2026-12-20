# Scoped CSS in markup — vera ↔ omni

The shared grammar and output of `data-vd-css` (vera) and `data-omni-css` (omni): CSS written for one element, in its
markup, that styles that element and its subtree and nothing else. **The contract is the authored text and the CSS each
engine delivers for it.** Engines stay free behind it; conformance is pinned by the cases in `fixtures/`, run by both
repos. Spec changes are negotiated between the two engines and ratified by the owner before landing.

**Status: DRAFT** (2026-12-17). Nothing here is ratified until the owner says so; this line changes when he does.

## What "aligned" means

Two engines are aligned when, for the same authored CSS, they compute the **same hash** and deliver the **same CSS** once
each engine's prefix is substituted (`{prefix}` in the fixtures: `vd` for vera, `omni` for omni). The hash is
prefix-free, so the same text has the same hash in both. Where the CSS lands (a document, a shadow root, a served
`<style>`) and when a rule is removed are each engine's own, recorded in `DIVERGENCES.md`.

## The author writes

```html
<article data-vd-css=":scope { padding: 1rem } h2 { margin: 0 }">…</article>
```

`:scope` is the element itself; every other selector matches inside it. The engine replaces the value with the text's
hash (`data-vd-css="3f9c…"`), so the delivered rules match this element and its subtree. A value that is exactly 16
lowercase hexadecimal digits is a hash, never CSS.

## The pipeline, in order

1. **Sanitize.** A short strip-list, run until nothing more is removed (a removal can never splice a refused token back
   together: `@imp@importort` leaves nothing behind). Removed outside strings and comments: `</style`, `@import`,
   `expression(`, the legacy `behavior:` and `-moz-binding` properties (matched as whole names, so `scroll-behavior`
   survives), and `javascript:`. This is defense in depth against breaking out of the style element and against fetches;
   who may write the attribute is the real control. Before it, a lone surrogate (half of a pair, which only a script
   can write) becomes U+FFFD, so every engine hashes the same bytes.
2. **Hash.** FNV-1a 64 over the sanitized text's **UTF-8 bytes**, written as 16 lowercase hex digits. Author CSS is not
   ASCII (`content: "→"`), so the bytes are encoded first. An empty or all-stripped text delivers nothing and gets no
   attribute.
3. **Query tokens** (an engine option; none by default). Inside a `@media` or `@container` prelude only, outside strings
   and comments, `var(--name)` (a fallback allowed, nested calls included) whose name is a configured token becomes the token's value, since a
   query condition cannot read a custom property. Declarations are never touched; an unknown name stays as written. Read
   before the hash, so the hash covers the values.
4. **Namespace what the text registers globally.** Registration ignores `@scope`, so:
   - every `@keyframes name` the text **defines** becomes `{prefix}-<hash>-name`, and its `animation` and
     `animation-name` references with it, in declarations only (`.animation:is(.spin)` is a selector). Every form of
     the name counts: quoted (`"fade"`), dash-leading (`-slide`) and escaped (`gr\6f w` is `grow`); the new name is
     written as an identifier, a character outside a name's own set escaped by its code point. A name that is a
     keyword written as an identifier, in any case, is namespaced like any other, and so are its uses in `animation`,
     which changes what they mean: a CSS-wide one (`none`, `default`, `initial`, `inherit`, `unset`, `revert`,
     `revert-layer`) names a block the engine ignores, which namespacing brings to life, and `animation: none` then
     runs it; one the `animation` shorthand reads as itself (`ease`, `ease-in`, `ease-out`, `ease-in-out`, `linear`,
     `step-start`, `step-end`, `infinite`, `alternate`, `alternate-reverse`, `normal`, `reverse`, `forwards`,
     `backwards`, `both`, `running`, `paused`) loses that reading (`animation: 1s ease` names the block, not the timing
     function). An engine says so to the author in development, a warning and not a refusal; the output is the same.
     Quoted (`"ease"`) it is a plain name;
   - a `@property --name` in a **reserved namespace** becomes `--{prefix}-<hash>-name`, with every `--name` token
     rewritten; other registrations keep their names (a plain one is page-wide on purpose).
   Only names the text defines change: `var(--page-accent)` and a keyframes name the page defines elsewhere pass
   through. Reaching out is allowed; registering globally under a shared name is not.
5. **The parent (`:wrapper`).** A top-level rule whose selector names `:wrapper` styles the element's **direct parent, and
   only a parent that offers itself** with `data-{prefix}-part`. It leaves the scope (which cannot reach above its root)
   as two rules keyed by the hash:
   - part form: `[data-{prefix}-part]<state>:has(> [data-{prefix}-css="<hash>"])`; after the wrapper, a selector is
     anchored back to the element, so it reaches only this element's subtree;
   - pattern form, for an element with no such parent: `[data-{prefix}-css="<hash>"]<state>:not([data-{prefix}-part] > *)`,
     the element itself, with `display: contents` dropped (it would erase the element's own box).
   `:wrapper(.a)`, `:wrapper:hover` and `:wrapper.a` are the parent's own state. Refused, dropped and **reported**
   (the result's `refused` list): `:wrapper ~ x` and `:wrapper + x` (a neighbor the element does not own), a compound
   before it (`.x:wrapper`), a `:wrapper` inside any parentheses (`:is(:wrapper) .a`, `:where(.x, :wrapper)`,
   `:not(:wrapper)`, spaced or not: the rest would be anchored at the wrong compound), and a character right after it (or after its parentheses) that is neither CSS whitespace, a
   combinator, a comma, nor the start of a simple selector (`:wrapper<U+00A0>.x`). A grandparent, an unmarked parent or
   a sibling is never styled. A rule's prelude is read with its comments removed, so `/* c */ @media` is an at-rule. An
   at-rule the lift leaves empty (`@media`, `@container`, `@supports`, `@layer`, `@scope`, `@starting-style`) is
   dropped.
6. **Hoist** top-level `@property` rules out of the scope (only the top level is promised to register).
   `@keyframes` stay where they are written, so one inside `@media` stays conditional.
7. **Wrap**: `@scope ([data-{prefix}-css="<hash>"]) {\n<body>\n}`, after the hoisted registrations and the lifted parent
   rules. **The output, exactly:** the hoisted `@property` blocks, then the lifted rules, then the scope block, each
   present part joined to the next by one line break (`\n`), the hoisted blocks to each other too; the scope block only
   when its body is not empty. Trimming removes CSS whitespace only (space, tab, line feed, carriage return, form feed),
   never a no-break space. Nothing left and nothing refused: no result (nothing delivered, no attribute). Nothing left
   but a refusal: an empty `css` with the `refused` list, so the refusal can still be reported.

## Delivery

Once per hash per tree (a document or a shadow root), deduplicated by hash with the text kept, so a second text with the
same hash is a detected collision (the first stays). An engine without `@scope` delivers nothing: unstyled, never styled
page-wide. The rules are unlayered: they are the author's own, and beat a component's layered defaults.

## Conformance

`fixtures/scoped-css-cases.json`: authored text in, `{ hash, css }` out with `{prefix}` (and `refused` when something was), written for this spec (no case is
copied from either engine's own tests). Each engine runs every case and must match byte for byte. A case either engine
finds while porting is added here, for both.
