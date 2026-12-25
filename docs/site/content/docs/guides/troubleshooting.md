---
title: Troubleshooting
entry-id: veratroubl
status: published
position: 15
summary: Read Vera's messages, and mend the mistakes people make most.
---
Open the browser's console and filter by `[vera]`. Every message from Vera begins with it.

## Read a message

The development build says what happened and how to mend it, with a code at the end in parentheses. The production build prints only the short form:

```text
[vera] router-redirect-loop: /checkout
```

Look up any code at `https://verajs.dev/e/` followed by the code. The code is the same in both builds.

With npm, a development server such as Vite's loads the development build. The `.min.js` files on a CDN are the production build. Some mistakes are named only in development, so try the page there first.

## Nothing shows

The code is `no-renderer`. A component was defined before the renderer was wired.

A static `import` runs before the rest of its file, so a `wire` below it comes too late. Put the wiring in a file of its own, `wire.js`, and import that first.

```js
import './wire.js';
import './components/app.js';
```

If there is no message, check that the setup returns something to draw.

## It shows once and never changes

- **`setup-returned-value`**: the setup returned a template. Return a function: ``return () => html`…` ``.
- **The store is made inside the drawing function**, so each draw starts again. Move it above the `return`.
- **A `Date` was changed in place.** Replace it: `state.when = new Date(…)`.
- **`no-collections`**: a `Map` or a `Set` in a store needs `wire(collections)`. Wire it before you create the store.
- **The object was changed directly**, not through the store.

[State](/docs/guides/state) explains each one.

## The page shows the word "false"

The code is `boolean-child`. `${open && …}` gives `false` when `open` is false. Use `null`:

```js
html`<p>${cond ? html`<em>yes</em>` : null}</p>`
```

## A component gets text in place of a list

The code is `attribute-value`. An attribute holds only text. Put a dot before the name to set a [property](/docs/guides/props-and-attributes): `.rows=${data}`.

## An effect throws

The code is `no-owner`. `effect` was called after an `await`, or later from a handler. Call it in the setup, before the first `await`.

## Something runs again and again

- **`render-loop`**: an effect or a template writes what it also reads. It keeps running, once each frame.
- **`sync-loop`**: the same in an effect with `timing: 'sync'`. Development stops it after 50 times.

Write only when the value is different, or move the write out.

## A component has no styles

The code is `unwired-styles`. Install `@verajs/styles` and add `styles` to your `wire` call.

## Slots show only their fallback

The code is `slots-unwired`. A component without a shadow root needs the [`slots` module](/docs/guides/slots), wired before anything draws.

## A list mixes up its rows

The code is `lists-unwired`. After the order changes, typed text shows beside the wrong item. Give each row a [key](/docs/guides/lists).

If the code is `keyed-duplicate-key`, two items share one.

## A link or an address does nothing

- **`router-no-match`**: no route has that path. Add one, or a last route for `/*rest`.
- **`router-no-renderer`**: add `router` to your `wire` call.
- **`router-string-guard`**: a guard returned text. Only `false` stops a route.

## A server-drawn page shows everything twice

The browser drew beside the server's HTML. Wire `hydration`, as in [server rendering](/docs/guides/server-rendering).

`hydration-fallback` means the two sides drew different things. The message names the first difference.

## A value is lost in TypeScript

A class field such as `item?: Item` is written when the element is created, over a value set before that. Put `declare` in front of it.

```ts
class ChildElement extends HTMLElement {
  declare item?: { message: string };
}
```

## A tag swallows what follows it

The code is `self-closed-tag`. HTML has no `<div />`. Write `<div></div>`.
