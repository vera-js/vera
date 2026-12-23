# @verajs/hmr

Redefine a component during development, and the live elements on the page run the new code. The element stays where
it is, with its attributes, its children, its focus and every reference to it. The old setup's cleanups run exactly
once, and the new setup runs.

> **Development only.** Wired behind your bundler's development flag, as below, it is not in the production bundle, and
> core's one check for it is in core's development build alone. Wired without the flag it ships, and it
> replaces `customElements.define` for your visitors too. While the version is 0.x, the API may change.

```sh
npm install --save-dev @verajs/hmr
```

Wire it in a module of its own:

```js
// wire.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { hmr } from '@verajs/hmr';

wire(import.meta.env.DEV ? [renderer, hmr] : [renderer]); // Vite's flag; use your bundler's own
```

and import that module on the entry's first line, before any module that defines a tag:

```js
// main.js
import './wire.js';
import './x-card.js';
```

An `import` runs before every line of its module, so a `wire()` written in `main.js` itself would come after `x-card.js`
had defined its tag. Keep `wire.js` free of a top-level `await` for the same reason: the imports beside it do not wait for
one.

After that, defining a tag again does not throw. `define('x-card', …)` or `customElements.define('x-card', …)` swaps
the live `<x-card>` elements to the new version in place. Studio's editor and a Vite plugin (`import.meta.hot`) are
callers of the same thing.

## With Vite

```js
// vite.config.js
import { hmrVite } from '@verajs/hmr/vite';
export default { plugins: [hmrVite()] };
```

In `vite dev`, saving a component module re-runs it, and its second `define` swaps the live elements in place: the page
keeps its state. The plugin is development-only (`apply: 'serve'`), loads only in Node (the `node` export condition), and
imports nothing, `vite` included.

- **Which modules:** one that calls `define(…)` or `customElements.define(…)`. A define reached another way (an alias, a
  helper in another module) is not seen, and that module reloads as Vite would.
- **Only when its exports are components:** nothing, what `define` returns (`export const XCard = define(…)`), or a class.
  Re-running a module leaves its importers holding the OLD exports, so a component module that also exported a store would
  leave two stores diverging; such a module is not swapped, and Vite updates it the usual way. The exports are read
  from the source as written, comments and strings included, so a comment holding some other `export` (a commented-out
  helper) reloads the module too, as does a module that builds source text holding one (codegen strings): slower,
  never a wrong swap.
- **Stores declared in the same file are made again** when it re-runs. Keep a store you want to outlive a save in its own
  module.

## Cost in development

Wired, hmr puts a forwarder in front of each class's `connectedCallback`, `disconnectedCallback` and
`attributeChangedCallback`. Its first version, which constructed each element through a stand-in class instead, took 26.3 ms
to create 10 000 components against 22.3 ms without it (+18%, the development build, headless Chrome, median of 8 fresh
pages each; 2026-10-25). The forwarders have not been measured.

## What a swap keeps

| | |
| --- | --- |
| The element | Its place in the page, its attributes, its children, its focus, and every reference to it, including the parent template's bindings |
| Stores at module scope | Untouched |
| Props | Their values. Code outside the component that reads them stays subscribed, unless the new version declares a different set of props; then it subscribes again on its next run |
| What the setup created | Not kept: the setup runs again |

What changes in place: the setup, `methods`, declared props (a newly declared prop gets its default), the class's
`connectedCallback`, `disconnectedCallback` and `attributeChangedCallback`, and `foreignNodes`.

## What a live element cannot take

These need a new element, which a live page cannot provide without breaking its bindings, so hmr requests a
**reload**:

- a change of shadow-root mode, since a root cannot be detached;
- `formAssociated` or `disabledFeatures`, which the platform fixes per tag.

The request is a cancelable `vera-hmr-reload` event on the element's window, with `detail: { tag, reason }`.
Uncanceled, that window reloads. A preview frame can cancel it and reload only itself.

A class component's constructor or class fields apply to new elements only, because an existing element is never
constructed again. Reload to apply them to live ones.

## Attributes

The platform fixes a tag's `observedAttributes` at its first definition. If a new version stops observing a name, the
name is filtered out. If it starts observing one, each element is watched for it with a `MutationObserver`, and the
name's current value is replayed once. Those deliveries are asynchronous, where the platform's own are synchronous,
until a reload.

## Rules

- **Wire it first, through `wire`.** hmr has to sit outside core's own `customElements.define` wrapper. It checks that
  when wired and refuses with `hmr-no-core` otherwise. A tag defined before hmr was wired keeps its real class, and
  redefining it throws `hmr-defined-first`.
- **Construct by tag or by the class `define` returns.** After a redefine, `define` still returns the registered class,
  so `new XCard()` and `instanceof` keep working.
- **Wiring it twice is harmless.** A second copy, or the module reloading itself, does nothing.
- **The class it registers is marked**: `Class[Symbol.for('vera.hot')] === true` (the mark's name is older than the
  package's). A component's registration guard reads it to tell a tag hmr manages (define again; hmr swaps it) from a real
  second copy of the package (warn and stand down).
- **It sees every tag defined after it is wired**, not only vera components: a third-party element gets the same
  forwarders, and a class without a `connectedCallback` or `attributeChangedCallback` gains one that does what the platform
  would have done. Development only, and the behavior is the same; it is what makes any tag redefinable.
- **One window's registry.** hmr patches the page's `customElements`; a component defined in an iframe's own realm is not
  covered.
- **One reload request per swap.** Several live elements of one tag that need a reload produce one event; another tag's
  swap produces its own.
