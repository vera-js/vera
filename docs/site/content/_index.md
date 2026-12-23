---
title: Vera
entry-id: verahome01
entry-type: section
entry-children: [section, page]
status: published
summary: Build pages and apps with web components, and load only the parts you use.
demo: counter
---
That button is a component. This is all of it:

```js
import { define, createStore, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);

define({ tag: 'click-counter', shadow: 'open' }, () => {
  const state = createStore({ count: 0 });

  return () => html`<button @click=${() => state.count++}>Pressed: ${state.count}</button>`;
});
```

[Write your first component](/docs/start/first-component). It takes one HTML file, with nothing to install.

## Use it your way

- [Without a build step](/docs/start/without-a-build): an import map and a script in the page.
- [With npm and Vite](/docs/start/npm-and-vite), in JavaScript or TypeScript.
- [With JSX](/docs/start/jsx), if you like it better than templates.

## Take the parts you need

- [Components](/docs/components): buttons, dialogs, menus, tables and more. Each is a package of its own.
- [Directives](/docs/guides/directives): behavior written as attributes, on plain HTML.
- [Motion](/docs/guides/motion): elements that appear as people scroll.
- [Server rendering](/docs/guides/server-rendering): send finished HTML, then bring it to life.
- [Router](/docs/guides/router): pages with addresses, without a reload.
