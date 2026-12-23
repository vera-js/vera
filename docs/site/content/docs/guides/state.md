---
title: State
entry-id: verastate1
status: published
position: 1
summary: Keep what changes in a store, and the component draws again when it does.
---
Put what changes in a store. Read it while drawing, and write to it like any object.

```js
import { define, createStore, wire, html, effect } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);

define({ tag: 'tap-counter', shadow: 'open' }, () => {
  const state = createStore({ count: 0 });

  effect(() => {
    document.title = `${state.count} taps`;
  });

  return () => html`<button @click=${() => state.count++}>Tapped ${state.count} times</button>`;
});

document.body.append(document.createElement('tap-counter'));
```

Create the store in the setup, above the `return`. A store made inside the drawing function is new on every draw, so it forgets everything.

## Know when a component draws again

- It draws again when something it read while drawing changes. There is no list to keep.
- Writes made together are drawn once, before the browser paints.
- Writing the value that is already there does nothing.
- Objects and arrays inside the store are followed too, and so are added and removed keys.

After any `await`, the page is up to date. To bring it up to date at once, in a test for example, call `flush()` from `@verajs/core`.

## Hold one value

Use `signal` for a single value, and read and write its `.value`.

```js
const focus = signal(null);
const user = signal({ name: 'Ada' }, { deep: true });
```

A plain signal follows only `.value` itself, not what is inside. That suits a long list whose rows you replace. With `deep: true`, changes inside count too.

## Work out a value from others

`computed`, from `@verajs/core`, runs its function once for each change of what it read, however often you read `.value`.

```js
init({ host: this, shadow: 'open' }, () => {
  const cart = createStore({ items: [{ price: 3 }, { price: 4 }], coupon: '' });
  const total = computed(() => cart.items.reduce((n, item) => n + item.price, 0));

  return () => html`
    <p>Total: ${total.value}</p>
    <button @click=${() => cart.items.push({ price: 5 })}>Add</button>
    <input .value=${cart.coupon} @input=${(e) => (cart.coupon = e.target.value)} />
  `;
});
```

Typing a coupon doesn't add the prices again, because `total` never read `coupon`.

## Do something when state changes

An `effect` runs after the component draws, and again when something it read changes. Return a function to clean up. It runs before the next run, and when the element is removed.

```js
effect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
});
```

- Call `effect` in the setup, before any `await`. Later it throws `no-owner`.
- To measure what was just drawn, pass `{ timing: 'layout' }` as the second argument.
- To run at once on every single write, pass `{ timing: 'sync' }`. Don't write what it reads, or it loops.
- To read a value without following it, wrap the read: `untrack(() => state.rows.length)`.

## Load data

`resource`, from `@verajs/store/resource`, runs a request and follows what it read.

```js
import { resource } from '@verajs/store/resource';

define('x-user', (host) => {
  const user = resource((signal) => fetch(`/api/users/${host.id}`, { signal }).then((r) => r.json()));
  return () =>
    user.loading ? html`<p>loading…</p>`
    : user.error ? html`<p>couldn't load</p>`
    : html`<h2>${user.value.name}</h2>`;
});
```

A newer request cancels the older one, and so does removing the component. On a server it doesn't fetch: the page shows the loading state, and the browser makes the request.

## Avoid changes Vera can't see

- **A `Date`, a typed array or a page element** is kept as it is. Changing it draws nothing, so replace it: `state.when = new Date(state.when.setHours(9))`.
- **A `Map` or a `Set`** needs `wire(collections)`, from `@verajs/store/collections`, before you create the store. Then replace an entry to change it.
- **The object you passed in** is not followed. Always write through the store.

## Save or send it

A store can't be cloned. `snapshot(state)` gives you a plain copy that can.
