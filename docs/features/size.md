# Size

## The claim

**A working VeraJS app is about <!--size:app.kb-->13.3 KB<!--/size:app.kb--> gzipped (<!--size:app.bytes-->13 643 B<!--/size:app.bytes-->) — <!--size:app.rank-->7th<!--/size:app.rank--> of
<!--size:app.count-->10<!--/size:app.count--> frameworks measured: above Lit and Preact + signals, level with petite-vue, and about 8x smaller than React.**

## The evidence

A minimal but *working* reactive counter, bundled with esbuild, minified, `NODE_ENV=production`,
tree-shaken, gzipped:

<!--size:table.evidence-->
| Framework | gzip | vs smallest |
| --- | ---: | ---: |
| Van.js | 1 219 B | 1.0x |
| Solid *(needs a compiler)* | 4 642 B | 3.8x |
| Lit | 5 871 B | 4.8x |
| Preact + signals | 6 031 B | 4.9x |
| petite-vue | 7 258 B | 6.0x |
| **VeraJS + lit-html** | **10 108 B** | 8.3x |
| **VeraJS + own renderer** | **13 643 B** | 11.2x |
| Alpine.js | 19 438 B | 15.9x |
| Vue | 26 618 B | 21.8x |
| React | 60 356 B | 49.5x |
<!--/size:table.evidence-->

## Why measured this way

Gzipping a `dist` file would be dishonest in both directions: it ignores tree-shaking, and it hides
that several libraries need **two packages** to render anything (react + react-dom, preact +
signals, solid-js + solid-js/web). Every figure above comes from an app that actually puts reactive
state on screen.

This is also why the number is *lower* than the standalone bundles it replaces: `vera.min.js` plus
`vera-renderer.min.js` is <!--size:stack.bytes-->15 254 B<!--/size:stack.bytes--> gzipped against the app's <!--size:app.bytes-->13 643 B<!--/size:app.bytes-->, because a bundler
drops the core exports an app does not use.

## Measured on a list, not only a counter

A counter is the shape that flatters a directive-first design: everything a list needs sits behind
an import a counter never makes, so quoting only a counter reports the comparison at its least
representative point. The same measurement on a **keyed list** — the thing every real app does, and
the thing reconciliation exists for:

| | gzipped |
| --- | ---: |
| VeraJS + `@verajs/renderer` + `/keyed` | **<!--size:list.bytes-->14 237 B<!--/size:list.bytes-->** |
| Lit + `directives/repeat` | <!--size:list.lit.bytes-->6 826 B<!--/size:list.lit.bytes--> |

Lit minus VeraJS: <!--size:list.vs-lit.bytes-->-7 411 B<!--/size:list.vs-lit.bytes--> (negative means VeraJS is the larger). Both numbers are real and both are
published: which one is representative depends entirely on whether the app renders a list.

Sizes are gzipped with `zlib.gzipSync`, and **KB means 1024 bytes**. The `gzip` command-line tool is
not equivalent — it writes the original filename and mtime into the header, inflating every figure
by 20-30 bytes.

## A page, rather than an application

The number above measures the **full** entry: a reactive counter, with the store and the proxy behind
it. That is the honest headline, because reactivity is what most people come here for.

It is not what every page loads. `createProxy` is **37% of core's minified bytes**, and a bundler
drops it for a component that never creates a store — a marketing page, a server-rendered article,
anything progressively enhanced rather than driven by state. Measured the same way, tree-shaken:

**<!--size:app.static.kb-->13.3 KB<!--/size:app.static.kb--> gzipped
(<!--size:app.static.bytes-->13 647 B<!--/size:app.static.bytes-->) —
Lit minus VeraJS: <!--size:app.static.underlit-->-7 776 B<!--/size:app.static.underlit--> (negative means VeraJS is the larger).**

Two things this is not. It is **not the same app** as the rows in the table above — it renders once
and updates nothing, where every one of those renders reactive state, so it is a page against their
applications and is kept out of that comparison for exactly that reason. And it is **not a separate
build or a flag**: no import, no configuration, nothing asked of the author. It is what a bundler
already produces from the same package when the code does not reach for a store.

## The honest framing

**There is no smaller honest number than <!--size:app.kb-->13.3 KB<!--/size:app.kb-->.** Core ships no
renderer — a component with none registered warns and paints nothing — so "core alone" is not a tier
anyone can ship. Quoting core's standalone <!--size:core.gzip-->8.22 KB<!--/size:core.gzip--> as an
app size would be a bait-and-switch.

*(Until 0.2.0 core carried a small default renderer, and this page quoted it as a 2.3 KB tier. It
rendered text but silently dropped `@event`/`.prop`/`?bool` into the markup as literal attributes,
so the README's own counter did not work. It was removed rather than repaired.)*

**Name Van.js and Solid.** Both are smaller, and volunteering that buys more credibility than any
claim to be smallest. Both are fair trades to explain: Van.js has no keyed reconciliation, so any
list change rebuilds the list; Solid needs its compiler.

**The Solid comparison, stated precisely:** Solid is <!--size:app.solid.bytes-->4 642 B<!--/size:app.solid.bytes--> and requires its compiler;
VeraJS + own renderer is <!--size:app.bytes-->13 643 B<!--/size:app.bytes--> and requires nothing. That is the price of needing no
toolchain — say it exactly that way, because a reader who checks will find the numbers.

**VeraJS is above Lit — say it precisely.** VeraJS + own renderer
(<!--size:app.bytes-->13 643 B<!--/size:app.bytes-->) is above Lit
(<!--size:app.lit.bytes-->5 871 B<!--/size:app.lit.bytes-->) and Preact + signals
(<!--size:app.preact-signals.bytes-->6 031 B<!--/size:app.preact-signals.bytes-->); the lit-html pairing
(<!--size:app.verajs-lit-html.bytes-->10 108 B<!--/size:app.verajs-lit-html.bytes-->) is a different trade, not a smaller VeraJS — read it in the table. This paragraph said "level with Lit" long after
the figures stopped supporting it, which is exactly the drift quoting the measured number exists to
prevent.

It has moved twice: `static styles` leaving core recovered 300 B and put VeraJS under Lit at 0.2.0,
and the work since — correctness fixes, contextual namespaces, the slots seam — has put it back above, by
<!--size:app.over.lit.kb-->7.6 KB<!--/size:app.over.lit.kb--> today, after the per-key reactivity engine, automatic lists,
deferred teardown and `computed` in core. Each step was deliberate.
Quote the measured figure rather than a remembered one — this line has been wrong in both
directions.

The renderer still earns its place on speed rather than bytes; see
[performance.md](performance.md). An app that uses `static styles` adds `@verajs/styles`
(<!--size:styles.gzip-->1.53 KB<!--/size:styles.gzip--> gzipped) back, so the win belongs to apps that do not.

*(Size grew as the renderer was rebuilt for template identity and keying, and again when reactive
Map/Set moved into core and `@verajs/map-support` was retired. Both were deliberate trades. Whether
the second is still worth 1.1 KB is an open question, tracked internally — it is separate from
describing the bytes honestly.)*

## Per-module

<!--size:table.permodule-->
| Module | gzip | |
| --- | ---: | --- |
| `@verajs/core` | 8 413 B | state (incl. Map and Set), hooks, lifecycle, render |
| `@verajs/lite` | 4 309 B | the lite tier: `define`, `signal`, `html`, a renderer that patches in place |
| `@verajs/static` | 1 863 B | the static tier: `define` and `html` rendered once into markup, values never code |
| `@verajs/renderer` | 6 841 B | keyed template renderer, refs, `hold` |
| `@verajs/router` | 4 900 B | nested routes, params, wildcards, redirects, scroll memory |
| `@verajs/autoloader` | 1 911 B | lazy component discovery |
| `@verajs/styles` | 1 570 B | `static styles` adoption, shadow and light DOM |
| `@verajs/styles/css` | 4 094 B | `data-vd-css`: scoped CSS written in markup, sanitized, hashed and delivered once per tree |
| `@verajs/styles/css-served` | 916 B | `data-vd-css` for rules a server wrote: counted and removed after the last user |
| `@verajs/renderer/spread` | 1 823 B | `${spread(props)}` — runtime-named bindings |
| `@verajs/renderer/tag` | 2 774 B | `<${tag}>` — runtime tag names, in templates and JSX |
| `@verajs/store` | 925 B | the standalone store — subscriptions without components |
| `@verajs/jsx` | 6 281 B | the JSX transform + Vite plugin — build-time, never shipped to a page |
| `@verajs/jsx/standalone` | 2 138 B | JSX in the browser with no build — the CodePen path |
| `@verajs/store/collections` | 672 B | reactive `Map` and `Set` in a store |
| `@verajs/store/resource` | 396 B | async data as a reactive cell |
| `@verajs/renderer/keyed` | 2 757 B | `keyed()` — keyed list reconciliation |
| `@verajs/renderer/native-elements` | 626 B | `nativeElements` — `init` on a built-in host (a div, a section…) with a custom element's lifecycle, and the components of a window that goes away retired |
| `@verajs/renderer/multi-window` | 425 B | `multiWindow` — components left in a pop-out or an iframe are released when that window closes |
| `@verajs/renderer/until` | 311 B | `until(promise, fallback)` — a promise at a child position: the fallback, then its value |
| `@verajs/renderer/allow-refresh` | 670 B | `allowRefresh(rule)` — lets a page bind its own `<meta http-equiv="refresh">` |
| `@verajs/renderer/slots` | 6 387 B | `<slot>` distribution in a LIGHT-DOM component, and `slotted()` |
| `@verajs/renderer/namespaces` | 672 B | an `html` template parsed in the namespace of the position it lands in — SVG children of components |
| `@verajs/renderer/elements` | 800 B | behavior attached to claimed elements in templates, mounted and unmounted with their instances |
| `@verajs/renderer/portal` | 699 B | drawing into another element from a component, in a range of its own |
| `@verajs/renderer/hydration` | 3 740 B | adopting server-rendered markup — wired BESIDE the renderer (`wire([renderer, hydration])`) |
| `@verajs/renderer/hydrate-slots` | 1 675 B | hydrating light-DOM slots — the server's light-slot format, read only where both are used (`wire([renderer, hydration, slots, hydrateSlots])`) |
| `@verajs/inserts` | 363 B | the extension point |
| `@verajs/directives/reactivity` | 8 184 B | the engine — registry, activation, context, delegation (core external) |
| `@verajs/directives/standalone` | 14 195 B | the engine with its own store, for a page running no vera |
| `@verajs/directives/core` | 2 364 B | the kernel alone: find, wire, watch, rebuild, tear down |
| `@verajs/directives/untrusted` | 418 B | data-vd-untrusted refuses (opt-in) |
| `@verajs/directives/allow-refresh` | 672 B | `allowRefresh(rule)` for `interactions({ allowRefresh })` |
| `@verajs/directives/expressions` | 2 594 B | the expression tier — arithmetic, comparisons, calls |
| `@verajs/directives/interactions` | 5 486 B | the interaction pack — events, reflections, state |
| `@verajs/directives/poll` | 982 B | `poll` for `remote({ poll })`: a fetch that asks again on a rhythm |
| `@verajs/directives/compile` | 2 708 B | for tools: the expression compiler with a `call`, and which directives an element refuses |
| `@verajs/directives/each` | 2 042 B | `data-vd-each`: an element for every item of a list |
| `@verajs/directives/query` | 3 325 B | the query pack — route, query, list |
| `@verajs/directives/sensors` | 3 254 B | the sensors pack — environment to state |
| `@verajs/directives/remote` | 4 611 B | the remote pack — server-driven interactions |
| `@verajs/motion/ssr` | 18 783 B | renderMotion — mark a server document, emit its sheet |
| `@verajs/motion` | 7 735 B | the whole motion bundle — the lean host, play-once, scroll and pointer drivers and presets, wired by motion; no kernel |
| `@verajs/motion/host` | 3 787 B | the lean host — data-vd-motion compiled into content-named rules, on the kernel |
| `@verajs/motion/intersection` | 1 177 B | the play-once driver — the trigger and the transition rules |
| `@verajs/motion/kinetics` | 25 966 B | the scrub driver — native view() where it can, one scroll variable where it cannot |
| `@verajs/motion/pointer` | 1 937 B | the pointer scrub as CSS — a paused animation per property seeked by a registered --vm-p |
| `@verajs/motion/tilt` | 911 B | the device tilt as pointer sources |
| `@verajs/motion/scroll` | 2 170 B | the native-only scrub driver — view() through @keyframes, the finished state where an engine has none |
| `@verajs/motion/paint` | 452 B | the paint vocabulary for scroll elements — rows handed to the scroll driver |
| `@verajs/motion/path` | 777 B | motion along a path for scroll elements — rows handed to the scroll driver |
| `@verajs/motion/sequence` | 4 682 B | an image sequence drawn by scroll — rows and its drawer handed to the scroll driver |
| `@verajs/motion/split` | 4 277 B | split an element's text into chars, words or lines, each piece animated |
| `@verajs/motion/host-ssr` | 6 427 B | the lean host on a server — play elements served, scroll elements handed to renderMotion |
| `@verajs/motion/presets` | 490 B | named motions for the lean host |
| `@verajs/motion/springs` | 389 B | spring easings for the lean host |
| `@verajs/motion/starter` | 9 751 B | the reveal page in one file: the kernel and the whole motion bundle |
| `@verajs/motion/starter-lite` | 7 073 B | the reveal page at its smallest: the kernel, the lean host, play-once and presets |
| `@verajs/motion/stagger` | 785 B | staggered children for the lean host |
| `@verajs/motion/keyframes` | 6 637 B | multi-step plays and loops for the lean host |
| `@verajs/motion/tween` | 1 082 B | a number over time |
| `@verajs/motion/playback` | 909 B | an element's motion from script |
| `@vera-components/select` | 11 892 B | `<vera-select>` — a styled, accessible, form-associated select; its own file, which imports core, three renderer modules and @verajs/hooks/selectable |
| `@vera-components/select/elements` | 11 829 B | the select class without registering it — for a page that defines its own tag; its own file, which imports what select's does |
| `@vera-components/select/fonts` | 1 216 B | a select of fonts: each option previewed in its own font, loaded once in sight; its own file, which imports nothing |
| `@vera-components/select/window` | 2 837 B | a long select's rows, only those in view: select loads it itself once its options pass 200; its own file, which imports core and the keyed renderer module |
| `@verajs/hooks/anchor` | 2 944 B | a layer placed on its target while open, headless |
| `@verajs/hooks/announce` | 1 794 B | what a screen reader hears, through one live region per document |
| `@verajs/hooks/focus-handoff` | 1 136 B | the focus goes on to the next row when its own leaves the list |
| `@verajs/hooks/labeled` | 1 284 B | a control wired to its label, hint, count and errors by id references |
| `@verajs/hooks/light-dismiss` | 514 B | outside-press and Escape dismissal, headless |
| `@verajs/hooks/selectable` | 1 712 B | the select behavior, headless and with no trigger; its own file, which imports core and @verajs/hooks/light-dismiss |
| `@verajs/hooks/roving-focus` | 1 286 B | one tab stop for a group, moved by the arrow keys, Home and End |
| `@verajs/hooks/sortable` | 5 027 B | items of one list or several put in order by drag, keys or buttons, headless |
| `@verajs/hooks/typeahead` | 340 B | type to jump, pure: a buffer, the caller's clock and rows |
| `@verajs/hooks/virtual-range` | 681 B | which rows of a long list to render, as arithmetic over their sizes |
<!--/size:table.permodule-->

A component's own file leaves core and the renderer out, since a page with ten components loads them once: a page with one component loads all three. The plain form of a component
(`./plain`, a mark on your own element) needs neither, so its file is all there is. A few plain forms, the editors and the elements that write a time or a number among them, are larger than
their tag's file for that reason, and the page that uses one is much smaller than the page with the tag.

You only ship what you use — the modules are independent. See [module-system.md](module-system.md).

## Reproduce

```bash
cd bench && npm install && cd ..     # the competing frameworks, installed on demand
npm run build && node bench/size.mjs
```

The claims on this page are generated. After a build that moves bytes:

```bash
node bench/size.mjs --snapshot        # refresh the cross-framework table (needs bench/ installed)
node scripts/sync-size-claims.mjs     # rewrite every claim from the measurements
```

CI runs `node scripts/sync-size-claims.mjs --check` and fails if any of them has drifted.
