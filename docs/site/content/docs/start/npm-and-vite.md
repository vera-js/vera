---
title: With npm and Vite
entry-id: veranpm001
status: published
position: 2
summary: Install two modules and write a component in a project with a bundler.
---
Install the core and the renderer.

```sh
npm install @verajs/core @verajs/renderer
```

The core holds state and runs components. The renderer writes to the page. Vera needs no plugin to work with Vite.

## Write a component

Put this in the file your page loads first.

```js
import { define, createStore, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);

define({ tag: 'tap-counter', shadow: 'open' }, () => {
  const state = createStore({ count: 0 });

  return () => html`<button @click=${() => state.count++}>Tapped ${state.count} times</button>`;
});

document.body.append(document.createElement('tap-counter'));
```

- **`wire([renderer])`** runs once, before any component is defined.
- **`define`** writes the custom element class for you and registers its tag. A tag has a hyphen in it and is defined once.
- **The function you pass** is the setup. It runs once each time the element is added to the page, and returns the function that draws.
- **`shadow: 'open'`** gives the component a shadow root. Leave it out, or write `define('tap-counter', setup)`, to draw in the page itself.

You can also write the class yourself and call `init` in `connectedCallback`, as in [your first component](/docs/start/first-component). Both work the same way.

## Put components in their own files

Import them after `wire` has run. A static `import` runs before the rest of its file, wherever you write it, so this is wrong:

```js
wire([renderer]);
import './components/app.js';
```

Put the wiring in a file of its own, `wire.js`:

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);
```

Then import that file first:

```js
import './wire.js';
import './components/app.js';
```

Static imports run in the order you write them, and your build puts them in one file. `await import('./components/app.js')` after `wire` works too, but it makes a separate file, which the browser asks for later. Keep it for parts of your app that a page may never need.

An app that must wait for something before its components load, such as saved settings, keeps an `import()` after that wait:

```js
import './wire.js';
import { loadSettings } from './settings.js';

await loadSettings();
await import('./components/app.js');
```

If your `package.json` has `"sideEffects": false`, name these files in it, as in `"sideEffects": ["./src/wire.js", "./src/components/*.js"]`. A build may leave them out otherwise.

A component defined too early draws nothing, and the console says `no-renderer`.

## Add more modules

Each part of Vera is a package of its own. Install the ones you use, and wire those that ask for it in the same call.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

Always import `wire` from `@verajs/core`.

## Use TypeScript

The types come with each package. In a component made with `define`, the type of a prop follows its default.

If you write the class yourself, put `declare` before a field that other code sets.

```ts
class ChildElement extends HTMLElement {
  declare item?: { message: string };
}
```

Without `declare`, the field is written when the element is created, and a value set before that is lost.

## Know which build you run

Each package has two builds. The development build explains a mistake in full. The production build prints a short code. Vite picks the development build while you work and the production build when you build the site.

## Go on

- [Write JSX](/docs/start/jsx) in place of templates, if you prefer it.
- Learn how [state](/docs/guides/state) and [templates](/docs/guides/templates) work.
