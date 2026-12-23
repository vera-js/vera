---
title: Stores between components
entry-id: verashared
status: published
position: 8
summary: Share state by keeping the store outside the components that use it.
---
Create the store outside the setup. Every component that reads it draws again when it changes.

```js
import { wire, define, html, createStore } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { portal } from '@verajs/renderer/portal';

wire([renderer]);

const state = createStore({ open: true, title: 'Saved' });
define('x-toast', () => {
  portal(document.body, () => (state.open ? html`<div role="status">${state.title}</div>` : ''));
  return () => html`<button @click=${() => (state.open = !state.open)}>toggle</button>`;
});
```

Here the button and the message both read `state`. A component in another file can too: export `state` from a module and import it where you need it. There is no provider to set up.

A component leaves the store when it is removed, so you have nothing to undo.

## Keep it private when you can

Leave a store in the setup unless something else needs it. There, each element has its own. Outside, all of them share one.

## Pass it down instead

A store or a signal can also be a [property](/docs/guides/props-and-attributes).

```js
html`<order-row .item=${row} .index=${i}></order-row>`
```

The child gets the same store, not a copy. Whichever side changes it, everything that read it draws again. This suits a part that works on whatever it is given.

## Follow a store without a component

An effect belongs to the component being set up. Elsewhere, name an owner and start it yourself.

```js
import { createStore, effect } from '@verajs/core';

const state = createStore({ log: [], added: 0 });
let seen = -1;
effect(() => { seen = state.added; }, { owner: {}, timing: 'sync' }).run();
state.log.push('a');
state.added++;
```

`run()` starts it, and `stop()` on the same effect ends it. The owner can be any object.

## Work out a shared value once

A `computed` can live beside the store and be read by many components. It works only while something reads it, so there is nothing to stop.

## Copy or save it

`snapshot` gives a plain copy, which can be cloned, sent or saved.

```js
import { createStore, snapshot } from '@verajs/core';

const user = createStore({ name: 'Ana' });
const state = createStore({ profile: null });
state.profile = { user, tags: new Set(['admin']) };

const plain = snapshot(state);
const copy = structuredClone(plain);
```

To edit a draft without changing the original, make a second store from the copy.

```js
import { createStore, snapshot } from '@verajs/core';

const settings = createStore({ theme: 'light', size: 14 });
const draft = createStore({ ...snapshot(settings), theme: 'dark' });
draft.size = 16;
```

## Be careful on a server

A store outside a component lives as long as the server does, so every request shares it. Never keep one person's data in it.

`isServer()`, from `@verajs/core`, is true while a page is drawn on a server. Use it to guard storage and cookies: `if (!isServer()) …`.

## Avoid two copies of the core

Stores and components must use the same `@verajs/core`. On a page with an import map, give it one address and use it everywhere.

## Don't read another element's props

You can read `sensor.reading` from another component, but you stop following it once that element is removed and put back. Share a store that both read.
