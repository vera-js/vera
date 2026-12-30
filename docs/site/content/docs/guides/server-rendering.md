---
title: Server rendering
entry-id: verassr001
status: published
position: 10
summary: Send the page with its components already drawn, then bring them to life in the browser.
---
`@verajs/ssr` draws a component to a string of HTML. It runs in Node or in a Web Worker.

```sh
npm install @verajs/ssr @verajs/core @verajs/styles
```

```js
import { renderToString } from '@verajs/ssr';

const { html, styles, title } = await renderToString(new URL('./components/app.js', import.meta.url), {
  attributes: { 'user-id': id },
  props: { rows },
  location: request.url,
});

const text = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');
response.end(`<!doctype html><title>${text(title)}</title><style>${styles}</style>${html}`);
```

- The first argument is the file that defines the component. Export its class, or name its tag with the `tag` option.
- `props` passes values of any kind. `attributes` passes text.
- `location` is the address of this request. A full URL brings its host with it. With Node's own server, answer 400 when `request.url` does not start with `/`.
- Put `styles` first in the page's head, before any other CSS that uses layers.

Import `@verajs/ssr` before anything that imports `@verajs/renderer`. The renderer needs a document, and this package provides one.

## Start it in the browser

Wire `hydration` beside the renderer, then load the same component. Vera takes over the HTML that is there.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { hydration } from '@verajs/renderer/hydration';

wire([renderer, hydration]);
```

Without it, the browser draws the component a second time beside the first.

Both sides must draw from the same values. If they differ, Vera draws that component again and the console says `hydration-fallback`. The page is right, but the server's work was wasted.

## Wait for data

`renderToString` doesn't wait. For a component that loads something before it draws, or for a [router](/docs/guides/router), use `renderToStringAsync`. It takes the same options.

```js
connectedCallback() {
  init({ host: this, shadow: 'open' }, async () => {
    const state = createStore({ data: null });
    effect(() => { document.title = state.data?.title ?? '…'; });
    state.data = await fetch(this.dataset.url).then((r) => r.json());
    return () => html`<p>${state.data.title}</p>`;
  });
}
```

It waits up to two seconds, then sends what it has and prints `ssr-timeout`. Change that with the `timeout` option, in milliseconds.

## Know where the code runs

`isServer()`, from `@verajs/core`, is true while a page is drawn on a server. Don't test for `window` or `localStorage`: a server can have both.

Setup, drawing and effects all run on the server. Guard what belongs to one visitor, such as storage: `if (!isServer()) …`.

## Send slots

For components that use [slots without a shadow root](/docs/guides/slots), wire `slots` on the server too. In the browser, add one more module:

```js
import { hydrateSlots } from '@verajs/renderer/hydrate-slots';
wire([renderer, hydration, slots, hydrateSlots]);
```

Send the HTML as it came. A tool that removes comments breaks this.

## Handle an error

A component that throws makes the whole call reject. Catch it, and send a page that the browser draws by itself.

## Keep it safe

- Values in a template are escaped for you.
- `children`, and `attributes` given as a string, are not. Never build them from a request.
- `props` is for your own data. Don't pass a request's body as it is.
- If any part of the file's address comes from a request, pass `base`, the folder it must stay in.

```js
renderToString(new URL(`${page}.js`, components), { base: components });
```

## Know the limits

- `keyed` and `hold` don't work on a server. Use `map` alone in a template that both sides draw.
- A component is written before its children. If a child changes shared state in its setup, the parent's HTML doesn't show it.
- Draw a page in one call. Ids made for you can repeat between calls.
- The HTML comes all at once. There is no streaming.
- Run tests that use another document, such as jsdom, in a separate process.
