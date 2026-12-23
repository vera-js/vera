---
title: Router
entry-id: verarouter
status: published
position: 9
summary: Give each view its own address, without loading a new page.
---
Install `@verajs/router`. An app with routes has three parts: a place for the view, links, and a list of routes.

```js
import { wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { router, initRouter } from '@verajs/router';

wire([renderer, router]);

customElements.define('app-shell', class extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <nav><a route href="/">Home</a> <a route href="/users/7">A user</a></nav>
      <main view="main"></main>`;

    const appRouter = initRouter(this, { view: 'main' });
    appRouter.addRoutes([
      { path: '/', title: 'Home', component: () => html`<p>Home</p>` },
      { path: '/users/:id', name: 'user', title: (params) => `User ${params.id}`,
        component: (params) => html`<p>User ${params.id}</p>` },
      { path: '/*rest', title: 'Not found', component: (params) => html`<p>No ${params.rest}</p>` },
    ]);
  }
});

document.body.innerHTML = '<app-shell></app-shell>';
```

- **`view="main"`** marks where the view is drawn.
- **`route`** on a link lets the router handle it. A link without it loads a page as usual.
- **`component`** returns the template to draw. It can be `async`.
- **`title`** sets the page's title.

Your server must answer each of these addresses too, or a reload finds nothing.

## Write a path

- `:id` matches one part of the address, and arrives in `params.id`.
- `:id?` may be missing.
- `*rest` matches everything left, as an array.

The most exact path wins, wherever it is in the list. `/users/new` comes before `/users/:id`, and `/*rest` comes last.

The part after `?` is not matched. Read it from the second argument, `to.query`.

## Go somewhere from code

```js
import { navigate, resolve } from '@verajs/router';

navigate('/users/5');
navigate('/login', 'replace');
navigate({ name: 'user', params: { id: 5 } });
```

`'replace'` leaves no entry to go back to. A route with a `name` lets you change its path later without changing the callers. `resolve('user', { id: 5 })` gives its address for a link. `back()`, `forward()` and `go(-2)` move through the history.

An address with no slash in front works as in a link: it replaces the last part of the current one.

## Put a view inside a view

A parent draws its own place, and `children` draw into it.

```js
{
  path: '/settings',
  component: () => html`<h1>Settings</h1><nav>…</nav><section view="main"></section>`,
  children: [
    { path: '/profile', component: () => html`<p>Profile</p>` },
    { path: '/billing', component: () => html`<p>Billing</p>` },
  ],
}
```

## Stop or redirect

Return `false` from a `before-route` handler to stop.

```js
router.on('before-route', async (to, from) => {
  if (to.path.startsWith('/admin') && !(await isAdmin())) {
    navigate('/login', 'replace');
    return false;
  }
});
```

Here `router` is what `initRouter` returned. Only `false` stops it. Returning a path doesn't redirect, and the view is drawn. A handler that throws also stops it.

To always send one address to another, use `redirect`: `{ path: '/old', redirect: '/new' }`.

A check in the browser hides a view. It doesn't protect data, so check on your server too.

## Mark the current link

The router adds the class `active` and `aria-current="page"` to a link for the current address. A link to a parent of it gets `active-within`.

## Serve from a folder

Write routes as if the app were at the root, and name the folder once.

```js
import { setBasePath } from '@verajs/router';
setBasePath('/app');
```

Write links with the folder in them, such as `/app/users`, so they also work in a new tab. `resolve` does this for you.

## Handle a failure

If a view throws, the page stays as it was. `navigate` rejects. For a link, listen for the event:

```js
addEventListener('vera:route-error', ({ detail: { path, error } }) => {
  toast(`Could not open ${path}`);
  report(error);
});
```

## Know the limits

- The router doesn't see a link inside a child component's shadow root. Keep routed links in the router's own markup, or in a component without a shadow root.
- Browsers limit how often an address can change. Wait for a pause before you write one on each key press.
- On a server, use [`renderToStringAsync`](/docs/guides/server-rendering). The other function doesn't wait for the route.
