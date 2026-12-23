---
title: Without a build step
entry-id: veranobld1
status: published
position: 3
summary: An import map, one script, and the modules a page needs.
---
A browser can load Vera from a CDN or from your own server. There is nothing to install.

## Start with two modules

Save this as an HTML file and open it.

```html
<script type="importmap">
  { "imports": {
      "@verajs/core":     "https://cdn.jsdelivr.net/npm/@verajs/core@0.5.3/dist/vera.min.js",
      "@verajs/renderer": "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.6/dist/vera-renderer.min.js"
  } }
</script>

<script type="module">
  import { define, createStore, wire, html } from '@verajs/core';
  import { renderer } from '@verajs/renderer';

  wire([renderer]);

  define({ tag: 'tap-counter', shadow: 'open' }, () => {
    const state = createStore({ count: 0 });

    return () => html`<button @click=${() => state.count++}>Tapped ${state.count} times</button>`;
  });

  document.body.append(document.createElement('tap-counter'));
</script>
```

The import map gives each name an address. Put it before the first module script.

## Pin the versions

Keep the version in each address, such as `@0.5.3`. Without one, the CDN can hand your page a new release at any time.

While Vera is at 0.x, a change in the middle number can break your code. Read the changes before you move to it.

## Add a module

Add one line to the map for each module, then import it by its name.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { router } from '@verajs/router';

wire([renderer, router]);
```

These are the files to map, each in its package's `dist` folder:

- **`@verajs/styles`**, `vera-styles.min.js`: [CSS for components](/docs/guides/styles).
- **`@verajs/renderer/keyed`**, `vera-renderer-keyed.min.js`: [lists](/docs/guides/lists) whose rows move.
- **`@verajs/renderer/slots`**, `vera-renderer-slots.min.js`: [slots](/docs/guides/slots) without a shadow root.
- **`@verajs/store/collections`**, `vera-store-collections.min.js`: `Map` and `Set` in a store.
- **`@verajs/store/resource`**, `vera-store-resource.min.js`: data loaded from a server.
- **`@verajs/router`**, `vera-router.min.js`: [pages with addresses](/docs/guides/router).
- **`@verajs/directives`**, `vera-directives.min.js`: [behavior written as attributes](/docs/guides/directives).
- **`@verajs/motion/starter`**, `vera-motion-starter.min.js`: [motion](/docs/guides/motion) in one file.
- **`@verajs/autoloader`**, `vera-autoloader.min.js`: components loaded by their tag name.

Every `@verajs/renderer/…` file must have the same version as the renderer. A mix can fail while the page runs.

## Keep to one core

Map `@verajs/core` once, and import `wire` only from it. If two apps on a page load different versions of the core, give each one its own renderer address too. The console says `renderer-two-cores` when they share one.

## Load components by their tag

The autoloader fetches a component's file the first time its tag appears.

```js
import { wire } from '@verajs/core';
import { autoloader } from '@verajs/autoloader';

const autoload = autoloader(import.meta.url, 'components');
wire(autoload);
autoload();
```

```html
<my-page data-autoload>
  <user-card></user-card>
</my-page>
```

Here `<user-card>` loads `components/user-card.js`, next to the file that calls `autoloader`. Keep that file in a folder of its own, since the loader can reach anything inside it.

## Serve the files yourself

Copy each package's `dist` folder to your server, and map the names to your own addresses, such as `/vendor/core/vera.min.js`.

## Read the messages

These files are the production build, so a message is a short code. [Troubleshooting](/docs/guides/troubleshooting) says how to look one up.
