---
title: Slots
entry-id: veraslots1
status: published
position: 6
summary: Leave places in a component for the markup its user writes.
---
A `<slot>` marks where the user's own markup goes. In a component with a shadow root, the browser does this and there is nothing to add.

```js
init({ host: this, shadow: 'open' }, () => {
  return () => html`<h2>Title</h2><slot></slot>`;
});
```

What someone writes between the component's tags shows in place of `<slot>`.

## Use slots without a shadow root

Wire the `slots` module in the same call as the renderer, before anything draws.

```js
import { init, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { slots } from '@verajs/renderer/slots';

wire([renderer, slots]);

customElements.define(
  'my-card',
  class extends HTMLElement {
    connectedCallback() {
      init(this, () => () => html`<article>
          <header><slot name="header" @slotchange=${(e) => this.onHeader(e.target)}>Untitled</slot></header>
          <main><slot>Nothing here yet.</slot></main>
        </article>`);
    }
    onHeader(slot) {
      console.log('header is now:', slot.assignedElements().map((el) => el.textContent));
    }
  }
);
```

```html
<my-card>
  <h2 slot="header">Hello</h2>
  Body text goes to the default slot.
</my-card>
```

The markup is the same with a shadow root or without one. If you forget the module, the console says `slots-unwired`.

## Name a place

- `slot="header"` puts an element in `<slot name="header">`.
- Everything else, text included, goes in the slot with no name.
- If two slots have one name, the first gets the content.
- A name can be a value: `<slot name=${section}>`.

## Show something when it is empty

What you write inside `<slot>` shows while nothing is put there. It comes back if the content is removed.

A space or a new line between the tags counts as content for the slot with no name.

## Know when the content changes

Listen for `@slotchange` on the slot itself, as above. It runs when the slot is first filled and on each change. `event.target.assignedElements()` gives the elements.

It doesn't run for a slot that never gets anything.

To read the content at another time, call `slotted(host, 'header')` from `@verajs/renderer/slots`. Leave out the name for the slot with none. It works with a shadow root too.

## Style what is put in

With a shadow root, use `::slotted(img)` in the component's CSS. Without one, use an ordinary selector: the content is in the page.

## Know the limits without a shadow root

Here the content is moved into the place where the slot stood, so a few things differ:

- **Put `class` and `style` on an element around the slot.** A slot with content is no longer in the page, so what is on it does nothing.
- **Add next to a child with `child.before(node)` or `child.after(node)`.** `host.insertBefore(node, child)` throws, because the child has moved.
- **Find a slot through its event, not `querySelector`.** Only empty slots are in the page.
- **Write every slot in the template.** By default, one added by hand stays empty.
- **Copy the source markup, not a drawn component.** A copy made with `cloneNode` holds the drawn output as its content.

## Read the children yourself

If a component without a shadow root draws no `<slot>` and works on the children as they stand, say so with `static ownsChildren = true` on the class, or `ownsChildren: true` in `define`. The module then leaves them where they are, and so does the server when it renders the component with slots wired.

## Draw slots on a server

A [server-drawn page](/docs/guides/server-rendering) needs `slots` wired on both sides, and one more module in the browser.
