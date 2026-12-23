# Features

Source material for how VeraJS gets described publicly.

**Every claim here is measured and reproducible.** Each page states the claim, shows the evidence,
gives the command that regenerates it, and names the honest caveat. Anything published will meet
readers who check — a claim that does not survive checking costs more than not making it.

Numbers were taken on 2026-08-21 against VeraJS 0.1.2, Vue 3.5.41, Solid 1.9.15, Preact 10.29.8 +
signals-core 1.14.4, Lit 3.3.3, Van.js 1.6.1, petite-vue 0.4.1, Alpine.js 3.16.2, React 19.2.8.
Regenerate with `node bench/size.mjs` and `node bench/reactivity.mjs`.

---

## The differentiators

| | Claim | Strength |
| --- | --- | --- |
| [Size](size.md) | <!--size:app.kb-->13.2 KB<!--/size:app.kb--> for a working app — above Lit and Preact + signals, about 8x under React | **Strong** — measured |
| [Zero dependencies](zero-dependencies.md) | No third-party runtime deps in any published package but three editors, each naming its own | **Strong** — measured, but shared |
| [Buildless](buildless.md) | Works in CodePen with no toolchain at all | **Strong** — architectural |
| [Both effect models](effect-models.md) | Batched *and* per-change effects, plus change metadata | **Strongest** — nobody else has all three |
| [No base class](no-base-class.md) | Attaches to a plain `HTMLElement`; retrofittable | **Strong** — structural, Lit cannot match |
| [Reactivity](reactivity.md) | Automatic tracking; no dep arrays, no property declarations | **Strong** — Solid-class DX without a compiler |
| [Light-DOM slots](light-dom-slots.md) | One component works in shadow OR light DOM, with the platform's own `<slot>` semantics | **Strong** — measured against native, but Stencil's scoped mode does this too |
| [Module system](module-system.md) | Genuinely independent modules; 4 extension points | **Medium** — real, but needs explaining |
| [Static builds](static-builds.md) | A static site builds about 7× faster than `astro build` at 100 pages and about 3× faster at 1000 (about 1.3× per page) | **Strong** — measured with an A/A control, one machine, no client JS |
| [Performance](performance.md) | Cross-framework table withdrawn 2026-10-18 (weakened competitors, headless Chromium, fastest-run statistic); being re-measured. Wins row creation, loses some updates | **Being re-measured** |

## The one-line pitch

> A <!--size:app.kb-->13.2 KB<!--/size:app.kb--> reactive framework on native web components. No build step, no base class, no
> dependencies, no dependency arrays — and the only one that gives you batched *and* per-change
> effects.

## What NOT to claim

Being wrong once in public costs more than every correct claim gains.

- **Not "replaces React".** Nobody migrates off React for bundle size; they stay for the ecosystem
  and the hiring pool. The claim invites judgment on the one axis you cannot win.
- **Not "fastest".** Solid compiles to direct DOM updates; VeraJS re-runs templates and diffs. Its
  update ceiling is Vue/React-class. See [performance.md](performance.md).
- **Not core's standalone size.** Core ships no renderer, so `@verajs/core` on its own cannot put
  anything on screen. The only honest app number is core **plus** a renderer:
  <!--size:app.kb-->13.2 KB<!--/size:app.kb-->.
- **Not "production ready".** One maintainer and pre-1.0. Say "early" plainly. The testing is not
  the reason: the jsdom suite, the browser layer on Chromium, Firefox and WebKit, and CI are all
  real and all run on every commit. Being early is about the number of people who have used this,
  not about the evidence.
- **Not "the only zero-dependency framework".** Van.js, petite-vue and Preact + signals ship zero
  too, and React ships one. State zero as a property, not a distinction — what is uncommon is
  holding it across a router, an SSR renderer and a JSX compiler rather than a micro-library.
- **Not "smallest".** <!--size:app.smaller.count-->5<!--/size:app.smaller.count--> of the measured tools are smaller:
  <!--size:app.smaller.names-->Van.js, Solid, Lit, Preact + signals and petite-vue<!--/size:app.smaller.names--> (Solid if you
  accept its compiler). VeraJS is **<!--size:app.over.lit.kb-->7.4 KB<!--/size:app.over.lit.kb--> above Lit** and
  <!--size:app.over.preact.kb-->7.3 KB<!--/size:app.over.preact.kb--> above Preact + signals, and about
  <!--size:app.react.ratio-->4.5<!--/size:app.react.ratio-->x under React. Say *that*, name the smaller ones yourself, and
  quote the measured figure rather than a remembered one; this claim has been wrong in both directions, which is why
  every figure in this sentence is now generated from the measured table.

## Where the positioning should aim

Not at React's territory. The strongest market is **design systems** — the one place
framework-agnostic components are a hard requirement rather than a preference, and where Lit is the
incumbent VeraJS actually competes with. Then **embeddable widgets** and **Astro islands**.

**Not WordPress.** It looks like a fit on paper and is not one: custom tags cannot be used in post
content without breaking Gutenberg.
