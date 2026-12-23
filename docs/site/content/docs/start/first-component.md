---
title: Your first component
entry-id: verafirst1
status: published
position: 1
summary: One HTML file, no install and no build step.
demo: counter
---
This is the component you are about to write. Press it.

## Write it in one file

Save this as `index.html` and open it in a browser.

```html
<!doctype html>
<script type="importmap">
  {
    "imports": {
      "@verajs/core": "https://cdn.jsdelivr.net/npm/@verajs/core/dist/vera.min.js",
      "@verajs/renderer": "https://cdn.jsdelivr.net/npm/@verajs/renderer/dist/vera-renderer.min.js"
    }
  }
</script>

<click-counter></click-counter>

<script type="module">
  import { init, createStore, wire, html } from '@verajs/core';
  import { renderer } from '@verajs/renderer';

  wire([renderer]);

  class ClickCounter extends HTMLElement {
    connectedCallback() {
      init({ host: this, shadow: 'open' }, () => {
        const state = createStore({ count: 0 });

        return () => html`
          <button @click=${() => state.count++}>Pressed: ${state.count}</button>
        `;
      });
    }
  }

  customElements.define('click-counter', ClickCounter);
</script>
```

## What each part does

- **The import map** tells the browser where each module is. It is part of the web platform, not a Vera feature.
- **`wire([renderer])`** gives Vera something to draw with. Do it once on a page, before the first component. With no renderer, a component shows nothing, and the console says so.
- **`init`** sets the component up when it is added to the page.
- **`createStore`** holds what changes. Read `state.count` while drawing, and the component draws again when it changes. There is no list of dependencies to keep.
- **`@click`** listens for a click. Any event's name works after the `@`.

## Pass it a value

A parent sets a property, with a dot before its name. The child reads it from `this`.

```js
// In the parent
html`<order-row .item=${row}></order-row>`

// In the child
init({ host: this, shadow: 'open' }, () => () => html`<p>${this.item.label}</p>`);
```

There is nothing to declare on either side. The value arrives as it is, so a list stays a list and a date stays a date.

## Use it with npm

The same component works in a project with a bundler. Install the two modules, and leave out the import map.

```sh
npm install @verajs/core @verajs/renderer
```

## If nothing shows

Open the browser's console. Every message from Vera begins with `[vera]`.
