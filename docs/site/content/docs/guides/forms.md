---
title: Forms
entry-id: veraforms1
status: published
position: 7
summary: Read what people type, set what a control shows, and label it.
---
Set the field's `.value` from a store, and write to the store when someone types.

```js
init({ host: this, shadow: 'open' }, () => {
  const cart = createStore({ coupon: '' });

  return () => html`
    <input .value=${cart.coupon} @input=${(e) => (cart.coupon = e.target.value)} />
  `;
});
```

Anything that reads `cart.coupon` now follows the field.

## Keep what someone typed

Vera writes `.value` only when the value you give it changes. If the store doesn't change, the text in the field stays as typed.

## Set checkboxes and radio buttons

Use `!checked` in place of `.checked`.

```js
html`<input type="radio" name="pick" !checked=${state.picked === 'one'} />
     <input type="radio" name="pick" !checked=${state.picked === 'two'} />`
```

Choosing one radio button clears the other with no event. The `!` makes Vera compare with what the page shows now, so the two never drift apart.

Don't use `!value` on a text field unless you mean to overwrite what is typed.

## Set a select

Bind `.value` on the `<select>`. Vera sets it after the options are drawn, and again on each draw. For `<select multiple>`, bind `?selected=${…}` on each `<option>` instead.

## Turn a control off

`?disabled=${busy}` adds the attribute when `busy` is true, and takes it away when it isn't.

## Label a field

Write the `<label>` and the field in the same template. `for`, `aria-labelledby` and `aria-describedby` work by id, and an id is not found across a shadow root. The browser gives no message when that happens.

If the label must be in the page and the field in the component, draw the component without a shadow root.

## Show a hint and an error

The `labeled` hook connects a field to its label, hint and errors.

```js
import { labeled } from '@verajs/hooks/labeled';

const wiring = labeled(input, { host: field, label, hint, count, errors: [required, tooLong] });
wiring.show(required);
wiring.show(null);
wiring.release();
```

- `host` is your component's element. The others are elements too.
- `show(required)` adds that error to the field's description and marks the field as invalid. `show(null)` clears it.
- `release()` puts every attribute back.
- All the parts must be in the same shadow root as the field, or all in the page.

## Put the cursor in a later form

Browsers follow `autofocus` only for the first such field drawn after the page loads. This makes it work for every one.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { elements } from '@verajs/renderer/elements';

const autofocus = { mount: (element) => element.focus() };

wire([
  renderer,
  elements,
  { on: 'element', fn: (el) => (el.hasAttribute('autofocus') ? autofocus : undefined), priority: 50 },
]);
```

Wire it before anything draws.

## Make your own form control

Pass `formAssociated: true` to `define`. The browser's form callbacks, such as `formResetCallback`, go in `methods`. Call `attachInternals()` once for each element and keep what it returns, because the setup runs again when the element is put back.

## Handle a field drawn on a server

When a [server-drawn page](/docs/guides/server-rendering) starts up, Vera keeps what someone typed before the script arrived.
