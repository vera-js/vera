# Architecture notes

The parts of VeraJS that are not obvious from reading a single file.

---

## The render pipeline

**There is exactly one render pipeline, and everything goes through it** — component renders and
route renders alike. It is the `'render'` insert chain.

### Registration

`inserts` is a `Map<insertName, callback[]>`. Each chain is a **dense, priority-sorted array** —
`wire({ on: name, fn, priority })` splices the callback in at its ordered slot, with the priorities
carried beside the chain. It was indexed by priority once (`array[50]` for the renderer), which
left 50 holes that every hot-path walk paid for — roughly 238 ns per store read. Dense storage is
why registration order never matters and iteration costs only what is registered.

Two things register into `'render'`:

| Priority | Registered by | Does |
| ---: | --- | --- |
| 50 | `wire([renderer])` | renders the template; core resolves `_$r$ ?? shadowRoot ?? element` at dispatch |
| 75 | `wire([autoloader(…)])` | discovers undefined custom elements and lazy-loads them |

**Nothing is registered until an app wires it.** Core used to self-register a default renderer
(`template.innerHTML = content`) at module scope; it was removed in 0.2.0, because it was safe only
inside core's own bundle and every app paid for a renderer it immediately replaced. With nothing on
`'render'`, a component warns once rather than drawing through an escaping default.

Wiring a second callback at 50 **replaces** the first, because a taken priority replaces rather than
appends — that is how a renderer is swapped, and the duplicate is named in a development warning so
two modules both claiming 50 is not silent.

> **Priority is required, and validated.** A non-finite priority (`undefined`, `NaN` — what
> `parseInt` of a bad config produces) would both break replacement (`indexOf(NaN)` never matches)
> and sort to the front, so `wire` throws on it in development rather than misbehaving quietly.

### Execution

Both call sites iterate the whole chain:

```js
inserts.get('render')?.forEach((callback) => callback(template, element, ...args));
```

- `packages/core/src/hooks/drawInto.ts` — component renders, deferred through the render
  scheduler (an animation frame by default) and coalesced by a flag, so N writes in a tick cost
  one pass.
- `packages/router/src/services.ts` — route renders, into the resolved `[view=...]` outlet.

Because the router runs the *same* chain, a route render also triggers the autoloader at priority
75. That is how lazily-loaded components inside a routed view get discovered without the router
knowing anything about the autoloader.

### Consequence: configuration must precede definition

The renderer chain is **global mutable state** (`wire`), so a component that defines itself
before configuration runs renders with nothing on the `'render'` chain. Core ships no default
renderer — it did once, was removed in 0.2.0, and with nothing registered a component warns once in
development and paints nothing.

This bites in a way that is easy to miss, because **static `import` declarations are hoisted**:

```js
wire([renderer]);
import './components/app.js';   // WRONG - evaluated BEFORE the line above
```

```js
import './wire.js';             // correct - its own file, holding wire([renderer]), imported first
import './components/app.js';
```

Static imports are evaluated in the order they are written, and a bundler keeps them in one file. `await import()` after `wire`
is correct too, and makes a file of its own of each component, fetched after the first.

(Core's own `html` produces the shape `@verajs/renderer` accepts. A different renderer is wired on
`'render'` and its templates are written with its own tag — the seam is asserted by
`tests/foreign-renderer.test.mjs` rather than offered as a supported mode; see the 2026-09-04 decision
that retired the lit-html offer from the docs. `setHtml`, which swapped core's tag, was removed in the
lean-core rebuild: a component writes the other renderer's tag directly.)

---

## Module independence and the duplicated `inserts` map

Each production bundle is fully standalone — `dist/*.min.js` inlines every dependency, including
`@verajs/inserts`. So loading two bundles from a CDN gives you **two separate `inserts` maps**:

```
vera.min.js         -> its own inserts Map
vera-router.min.js  -> a different inserts Map
```

A module therefore takes the registry it writes to, rather than carrying one. `@verajs/router` keeps
no registry at all and is handed core's:

```js
import { wire } from '@verajs/core';
import { router } from '@verajs/router';
wire([router]);     // router now shares core's registry
```

Without this the router would render through its own default renderer and ignore the one the app
configured on core. This reads identically under a bundler and on a CDN page, which is why it
replaced `connectInserts` — a replay function that was load-bearing in one mode and ceremonial in
the other, and that was removed in 0.2.0 along with the concept.

This duplication is the deliberate cost of modules that do not depend on core — never "fix" it
by making bundles share global state.

---

## Effect ordering

`init()` seeds `element._$h$` and calls the setup with the element as the owner; when it returns, the first pass of
every hook it registered runs, then the render it returned is installed through the setup's returned render.
Hooks carry a priority, and lower runs first:

| Priority | Hook |
| ---: | --- |
| 50 | the setup's returned render |
| 60 | a `'layout'` effect |
| 75 | `effect` |

So the order is **render → layout effects → effects** — React's: `useLayoutEffect` measures the DOM the render just
made, and a write it makes re-renders in the same flush, before paint; `effect` runs after every layout effect.
(Until 2026-10-08 layout effects ran BEFORE the render and saw the previous render's DOM.)

---

## Reactivity

`createStore` wraps its target in a proxy (`services/createProxy.ts`). On **get**, the currently
executing hook is recorded as a dependency of that object/property pair; on **set**, the recorded
callbacks re-run. Tracking is per-property rather than per-store, so unrelated properties do not
re-render.

Bookkeeping is deliberately weak-referenced — `proxyCallbacks` is a
`WeakMap<object, Map<key, Set<WeakRef<hook>>>>` (a weak collection's inner map is a `WeakMap`, so a
tracked entry key is not retained) and an element holds its hooks strongly — so detached elements
and their subscriptions are not retained. Anything that stores a strong element reference defeats
this.

**How a value is reactive is decided per TYPE, through the `'store'` insert**: core's handler for
plain objects and arrays, nothing for everything else, then each `'store'` insert in priority order may
return a different handler — claiming a type (`@verajs/store/collections` claims `Map`/`Set`) or
wrapping core's (`examples/cdn-js/src/inserts/computed.js` wraps `get`, `batch.js` wraps `set`). Every
proxy of a type shares one handler core owns, and `wire` decides every type again into those handlers,
so a module wired late reaches every existing store; nothing is decided per store, read or write. This replaced three per-access extension points (`'proxy-handler'` on every read, `'set-handler'`
on every write, `'collection'` on every collection method read) in the lean-core rebuild.

## Naming namespaces — who writes what

Every name the framework puts into a page's shared namespaces follows one rule, enforced by the
naming audit of 2026-09-10:

- **Authors write `data-vd-*` and `--vera-*`.** `data-vd-*` is the directives vocabulary (the
  engine scans exactly this prefix); `--vera-*` are the published theming variables. Packages
  with their own authored attributes self-namespace under `data-` with the package word
  (`data-autoload`, `data-autoload-dir`, `data-autoload-ignore`).
- **The machine writes `data-vm-*` and `--vm-*`, and an author never does.** Markers
  (`data-vm-motion`, `data-vm-native`, `data-vm-armed`, `data-vm-on`, `data-vm-back`, `data-vm-held`,
  `data-vm-served` on a root a server pass marked, `data-vm-pass="host"` on the whole-page server pass's kinetics
  sheet,
  `data-vm-light`, `data-vm-select`, `data-vm-unassigned` — light slots' carrier, a standard
  `<ins hidden>` — and the value-discriminated `data-vm-sheet="motion"` / `data-vm-sheet="styles"`),
  one event, `vm:motion:wait` (`./playback` asking kinetics when a play is over),
  plumbing variables (`--vm-p`, `--vm-s`, `--vm-so`, `--vm-r0`, `--vm-r1`), and generated keyframes
  names (`vm-<hash>`). The machine adds no element of its own name: an undefined dashed name matches
  `:not(:defined)` forever. The test: if a name appears in an
  author's code, it is not `vm`. Keeping machine names out of the scanned `data-vd-*` prefix is
  load-bearing — a marker inside it files an `unknown-directive` refusal on every page
  (`data-vd-a` was such a marker until this audit).
- **Events carry the prefix of the package's authored family**, because authors listen for them
  by name: core/router dispatch `vera:*` (`vera:route-error`, `vera:after-route`), directives
  dispatch `vd:*` (`vd:motion:active`). Custom element tags are `vera-*`; per-element component
  attributes are bare, platform-style (`<vera-select multi>`).
