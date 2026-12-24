# VeraJS

A tiny, modular reactive framework built on native web components — intended to replace React and
heavier libraries on most builds.

No virtual DOM. No framework runtime shipped to the client. No third-party runtime dependencies.

<!--size:table.modules-->
| Module | Standalone | gzipped |
| --- | ---: | ---: |
| `@verajs/core` | 21.39 KB | **8.22 KB** |
| `@verajs/lite` | 9.63 KB | 4.21 KB |
| `@verajs/static` | 3.69 KB | 1.82 KB |
| `@verajs/renderer` | 16.13 KB | 6.68 KB |
| `@verajs/router` | 11.54 KB | 4.79 KB |
| `@verajs/autoloader` | 4.29 KB | 1.87 KB |
| `@verajs/styles` | 3.20 KB | 1.53 KB |
| `@verajs/styles/css` | 9.02 KB | 3.97 KB |
| `@verajs/styles/css-served` | 1.60 KB | 887 B |
| `@verajs/renderer/spread` | 3.68 KB | 1.78 KB |
| `@verajs/renderer/tag` | 5.62 KB | 2.71 KB |
| `@verajs/store` | 1.80 KB | 925 B |
| `@verajs/jsx` | 15.74 KB | 6.05 KB |
| `@verajs/jsx/standalone` | 4.46 KB | 2.09 KB |
| `@verajs/store/collections` | 1.26 KB | 672 B |
| `@verajs/store/resource` | 634 B | 396 B |
| `@verajs/renderer/keyed` | 6.58 KB | 2.69 KB |
| `@verajs/renderer/native-elements` | 1.05 KB | 626 B |
| `@verajs/renderer/multi-window` | 670 B | 425 B |
| `@verajs/renderer/until` | 452 B | 311 B |
| `@verajs/renderer/allow-refresh` | 1.10 KB | 670 B |
| `@verajs/renderer/slots` | 17.41 KB | 6.24 KB |
| `@verajs/renderer/namespaces` | 1.09 KB | 672 B |
| `@verajs/renderer/elements` | 1.51 KB | 800 B |
| `@verajs/renderer/portal` | 1.24 KB | 699 B |
| `@verajs/renderer/hydration` | 8.71 KB | 3.65 KB |
| `@verajs/renderer/hydrate-slots` | 3.53 KB | 1.64 KB |
| `@verajs/inserts` | 496 B | 363 B |
| `@verajs/directives/reactivity` | 20.29 KB | 7.78 KB |
| `@verajs/directives/standalone` | 37.13 KB | 13.66 KB |
| `@verajs/directives/core` | 4.54 KB | 2.05 KB |
| `@verajs/directives/untrusted` | 370 B | 274 B |
| `@verajs/directives/allow-refresh` | 1.10 KB | 672 B |
| `@verajs/directives/expressions` | 5.98 KB | 2.51 KB |
| `@verajs/directives/interactions` | 14.09 KB | 5.36 KB |
| `@verajs/directives/poll` | 1.67 KB | 982 B |
| `@verajs/directives/compile` | 5.35 KB | 2.34 KB |
| `@verajs/directives/each` | 3.71 KB | 1.82 KB |
| `@verajs/directives/query` | 7.73 KB | 3.25 KB |
| `@verajs/directives/sensors` | 8.00 KB | 3.18 KB |
| `@verajs/directives/remote` | 11.14 KB | 4.50 KB |
| `@verajs/motion/ssr` | 53.53 KB | 17.94 KB |
| `@verajs/motion` | 19.47 KB | 7.55 KB |
| `@verajs/motion/host` | 8.10 KB | 3.70 KB |
| `@verajs/motion/intersection` | 2.33 KB | 1.15 KB |
| `@verajs/motion/kinetics` | 76.12 KB | 25.36 KB |
| `@verajs/motion/pointer` | 3.79 KB | 1.89 KB |
| `@verajs/motion/tilt` | 1.72 KB | 911 B |
| `@verajs/motion/scroll` | 4.50 KB | 2.12 KB |
| `@verajs/motion/paint` | 668 B | 452 B |
| `@verajs/motion/path` | 1.44 KB | 777 B |
| `@verajs/motion/sequence` | 12.42 KB | 4.57 KB |
| `@verajs/motion/split` | 11.46 KB | 4.18 KB |
| `@verajs/motion/host-ssr` | 15.50 KB | 5.69 KB |
| `@verajs/motion/presets` | 1.32 KB | 490 B |
| `@verajs/motion/springs` | 523 B | 389 B |
| `@verajs/motion/starter` | 23.97 KB | 9.24 KB |
| `@verajs/motion/starter-lite` | 16.21 KB | 6.64 KB |
| `@verajs/motion/stagger` | 1.56 KB | 785 B |
| `@verajs/motion/keyframes` | 15.54 KB | 6.48 KB |
| `@verajs/motion/tween` | 1.88 KB | 1.06 KB |
| `@verajs/motion/playback` | 1.81 KB | 909 B |
| `@vera-components/select` | 35.20 KB | 11.12 KB |
| `@vera-components/select/elements` | 35.00 KB | 11.06 KB |
| `@vera-components/select/fonts` | 2.15 KB | 1.19 KB |
| `@vera-components/select/window` | 6.34 KB | 2.77 KB |
| `@verajs/hooks/anchor` | 7.16 KB | 2.88 KB |
| `@verajs/hooks/announce` | 3.94 KB | 1.75 KB |
| `@verajs/hooks/labeled` | 2.61 KB | 1.25 KB |
| `@verajs/hooks/light-dismiss` | 991 B | 514 B |
| `@verajs/hooks/selectable` | 3.67 KB | 1.67 KB |
| `@verajs/hooks/roving-focus` | 2.57 KB | 1.26 KB |
| `@verajs/hooks/sortable` | 12.48 KB | 4.91 KB |
| `@verajs/hooks/typeahead` | 469 B | 340 B |
| `@verajs/hooks/virtual-range` | 1.15 KB | 681 B |
<!--/size:table.modules-->

Some rows are one file that imports others, and what it imports is not counted: `@verajs/store`, `@verajs/store/resource`, `@verajs/renderer/portal`, `@verajs/directives/reactivity`, `@vera-components/select`, `@vera-components/select/elements`, `@vera-components/select/window` and `@verajs/hooks/selectable`.

A typical app — core plus a renderer, bundled and tree-shaken — is **about <!--size:app.kb-->13.3 KB<!--/size:app.kb--> gzipped**. For
comparison, `react` + `react-dom` is roughly <!--size:react.kb-->59 KB<!--/size:react.kb--> gzipped.

`@verajs/core` ships **no renderer of its own** — a component without one warns (in every build) and
displays nothing. A renderer is the one module every app needs, which is why
<!--size:app.kb-->13.3 KB<!--/size:app.kb--> is quoted for core *plus* a renderer rather than for core alone.
Reproduce it with `cd bench && npm install`, then `npm run build && node bench/size.mjs` from the
repository root.

> **Status: early, pre-1.0.** Published to npm since 2026-08-21 — `core`, `renderer`, `router`,
> `autoloader`, `inserts`, `styles`, `store`, `jsx`, `ssr`, `lite`, `static`, `directives`, `hooks` and
> `motion` are live. The 85 components are on npm too, each its own package, `@vera-components/<name>`; select's
> hooks were published as `@vera-hooks/listbox` and `@vera-hooks/light-dismiss`, which `@verajs/hooks` replaces since
> select 0.2.0. The first versions were published by hand and have no provenance attestation; the rest come from CI,
> each with one.
> Versions are per-package and move independently; npm is the source of truth for current numbers.
> The structure and tooling are still being reworked, after which the project gets an honest
> viability evaluation.

---

## The idea

`@verajs/core` covers most of what people actually need. Everything else is an opt-in module, and the
module system is open — use the prebuilt ones or write your own.

**At minimum you need a renderer.** Everything else is your choice.

```
@verajs/core          reactive state, hooks, lifecycle, rendering
@verajs/renderer      keyed template renderer; beats lit-html across the board  (or bring your own)
@verajs/router        tiny router with nested routes, wildcards, params
@verajs/autoloader    lazy-loads custom elements on discovery
@verajs/styles        adopts `static styles` — shadow sheets, @scope for light DOM
@verajs/renderer/slots  `<slot>` in LIGHT DOM, with the platform's own semantics
@verajs/store    computed values; reactive Map/Set for stores
@verajs/jsx           JSX/TSX as a build plugin; compiles away, zero client runtime
@verajs/ssr           server-side rendering (Node or a Web Worker)
```

Two more ship as `devDependencies` rather than runtime modules — nothing imports them, and neither
adds a byte to your bundle:

```
@verajs/eslint-config  catches the two VeraJS mistakes that produce no error at all
@verajs/tsconfig       TypeScript base config; turns off useDefineForClassFields
```

And one is CSS alone, for our components with no look of ours (`./structure`): a size to press, a focus ring and an edge in forced colors.

```
@vera-components/base  one file, base.css
```

The modules are **genuinely independent** — the router and autoloader do not require core, and can be
used on their own or with another framework entirely.

---

## `<slot>` without a shadow root

Slots are the best part of web components and they arrive welded to a shadow root — so taking them
means taking style encapsulation, `::slotted()`'s limits and a boundary your page CSS cannot cross.
`@verajs/renderer/slots` unwelds them:

```html
<my-card>
  <h2 slot="title">Hello</h2>
  Body text, distributed to the default slot.
</my-card>
```

```js
import { slots } from '@verajs/renderer/slots';
wire([renderer, slots]);            // the whole setup
```

**The same component template works in either mode** — the only difference is whether it attaches a
shadow root — so one component can offer both and let its user pick (`<vera-select light>` in
`examples/select/` is the worked example). And in light mode the distributed nodes stay
ordinary page nodes: your stylesheet reaches them, `querySelector` finds them, devtools shows them
where you expect.

That includes reaching *inside* slotted content, which shadow DOM cannot express at all —
`::slotted()` matches only the top-level assigned node, so `::slotted(*) em` selects nothing, while
`[slot='title'] em` simply works.

**The semantics are the platform's, not an approximation.** Distribution, fallback content,
`slotchange` (including *not* firing when an assignment is unchanged), re-slotting, removal,
ordering of late insertions, `assignedNodes()`-equivalent reads, SSR and hydration are each verified
against a real shadow root given the identical input — the suite renders one component both ways and
asserts they agree, rather than asserting a table of expected strings. It is
<!--size:module.renderer-slots.kb-->6.24 KB<!--/size:module.renderer-slots.kb--> gzipped and entirely
opt-in: an app that never wires it pays nothing, and the renderer treats a `<slot>` it cannot
distribute as inert markup with a development warning.

Full claim, evidence and caveats: [`docs/features/light-dom-slots.md`](docs/features/light-dom-slots.md).
Runnable: [`examples/light-slots/`](examples/light-slots/) — `npm run dev:slots`.

---

## Quick start

### CDN — no build step

```html
<script type="importmap">
  {
    "imports": {
      "@verajs/core": "https://cdn.jsdelivr.net/npm/@verajs/core/dist/vera.min.js",
      "@verajs/renderer": "https://cdn.jsdelivr.net/npm/@verajs/renderer/dist/vera-renderer.min.js"
    }
  }
</script>

<script type="module">
  import { init, createStore, wire, html, effect } from '@verajs/core';
  import { renderer } from '@verajs/renderer';

  /** Core ships no renderer. Wire one once, here, and nothing else needs to know. */
  wire([renderer]);

  customElements.define(
    'click-counter',
    class extends HTMLElement {
      connectedCallback() {
        init({ host: this, shadow: 'open' }, () => {
          const state = createStore({ count: 0 });

          return () => html`
          <button @click=${() => state.count++}>Clicked ${state.count} times</button>
        `;
        });
      }
    }
  );
</script>

<click-counter></click-counter>
```

`html` comes from core and `@verajs/renderer` accepts the shape it produces, so those two lines are
the whole setup.

### npm + TypeScript

```bash
npm install @verajs/core @verajs/renderer
```

```ts
import { init, createStore, wire, html, effect } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);

class ClickCounter extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      const state = createStore({ count: 0 });

      effect(() => {
        console.log('count is now', state.count);
      });

      return () => html`
      <button @click=${() => state.count++}>Clicked ${state.count} times</button>
    `;
    });
  }
}

customElements.define('click-counter', ClickCounter);
```

Reactivity is transparent — read `state.count` inside the render or an `effect` and that one
re-runs when it changes. There is no dependency array to maintain.

### Passing data to a child component

A parent binds **properties**; the child reads them off `this`. Nothing is declared on either side —
no `static properties`, no props argument, no base class — and what arrives is the value itself, so
an array, a `Date` or a store stays what it is and stays live:

```ts
// parent, in its render
html`<order-row .item=${row}></order-row>`

// child — no declaration anywhere
class OrderRow extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => () => html`<p>${this.item.label}</p>`);   // reading this.item tracks it
  }
}
```

Reading a bound property inside the render subscribes to it, so the parent's next render updates the
child. It works the same when the child's module loads late, and `@verajs/ssr` delivers the same
values to the child's server render.

### TSX

`@verajs/jsx` compiles JSX and TSX into these same templates at build time — zero runtime. Two
tsconfig settings are required, and the second is the one people miss:

```jsonc
{ "compilerOptions": { "jsx": "preserve", "types": ["@verajs/jsx"] } }
```

Without `"types"`, every element errors with `TS7026`: the JSX namespace ships with the plugin's
declarations, and a TSX app configures the plugin in `vite.config.js` without ever importing it.
On a dash-named tag a bare prop is a **prop** — `<order-row item={row} />` binds the property, as
React would. Event handlers on built-in elements are typed, so under `strict`
`onInput={(e) => e.currentTarget.value}` infers an `InputEvent` on an `HTMLInputElement`; every other
prop stays permissive. Full rules: [`packages/jsx/README.md`](packages/jsx/README.md).

---

## Using more than one module from a CDN

Standalone bundles inline their dependencies, so a module that carried its own registry would get a
second one. None of them do: each takes the registry it writes to, and `wire` hands it over.

```js
import { wire, effect } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { router } from '@verajs/router';
import { autoloader } from '@verajs/autoloader';

wire([renderer, router, autoloader(import.meta.url, 'components')]);
```

Identical under a bundler, where everything already resolves to one instance. This replaced
`connectInserts`, a reconciliation step that was load-bearing on a CDN page and ceremonial
everywhere else.

---

## Repo layout

```
packages/          the framework modules; each independently versioned
examples/          hand-run playgrounds, one per consumption mode
tests/             self-running tests
bench/             performance harness
docs/              feature docs and architecture
```

## Development

```bash
npm install
npm run build      # wireit -> rollup, all packages
npm run dev        # vite dev server for the examples
npm run dev:cdn    # plain static server for the buildless example
npm run dev:ssr    # SSR example

node bench/reactivity.mjs --compare bench/baseline.json
```

Build outputs, per package:

```
dist/development/<name>.js      unminified, workspace deps external  (npm, bundlers)
dist/development/<name>.d.ts    types
dist/<name>.min.js              minified, fully standalone           (CDN, <script>)
```

`dist/` is gitignored — bundles are never committed.

## Documentation

- [`docs/features/`](docs/features/) — the differentiators, each with evidence and caveats
- [`CLAUDE.md`](CLAUDE.md) — project parameters and conventions
- [`docs/CODE-PRINCIPLES.md`](docs/CODE-PRINCIPLES.md) — the bar every change must clear
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — the render pipeline and insert system
- [`docs/RELEASING.md`](docs/RELEASING.md) — how a change becomes a published version
- [`packages/ssr/README.md`](packages/ssr/README.md) — vera-native SSR: how it works, and its limits
- [`llms.txt`](llms.txt) — **the complete API in one file, written for AI context windows** and just as readable by people

## License

MIT
