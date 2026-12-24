---
title: Directives
entry-id: veradirect
status: published
position: 11
summary: Add behavior to plain HTML with data-vd attributes.
---
A directive is an attribute that makes ordinary HTML do something. Use it on pages a server or a CMS writes, where there is no component.

```html
<div data-vd-state="{ open: false }">
  <button data-vd-on-click="{ open: !open }" data-vd-bind-aria-expanded="open">Menu</button>
  <nav data-vd-show="open">…</nav>
</div>
```

Install `@verajs/directives` with `@verajs/core`, then say which packs the page uses.

```js
import { wireDirectives, expressions, interactions } from '@verajs/directives';

wireDirectives([expressions, interactions]);
```

- **`data-vd-state`** holds values for this element and everything inside it. A value may use the keys written before it: `{ price: 20, cart: { total: price * 2 } }`. Keys inside `cart` don't see each other.
- **`data-vd-on-click`** changes them. The name after `on-` is the event.
- **`data-vd-show`** shows the element while its value is true.

HTML added to the page later works at once. A directive does nothing until its pack is wired.

## Use what someone typed

A handler reads the event through names that begin with `$`.

```html
<input data-vd-on-input="{ q: $value }" />
```

Typing gives `$value` and `$checked`, a key gives `$key`, and a click gives `$x`, `$y` and `$button`. A name the event doesn't have stops the whole handler.

To keep a field and a value the same in both directions, write `data-vd-sync="q"`.

## Show a value

- `data-vd-text="count"` sets the text.
- `data-vd-class="{ busy: count > 3 }"` adds a class while its value is true.
- `data-vd-style` sets CSS. Write names as in CSS, such as `'background-color'`.
- `data-vd-bind-aria-expanded="open"` sets any attribute after `bind-`. Ones that load or run something, such as `href` and `src`, are refused.

Values can use arithmetic, comparisons and `a ? b : c`. They can't hold JavaScript.

## Filter a list that is already there

`data-vd-list` hides and pages the items inside it. Your server still sends them all.

```js
import { wireDirectives, interactions, expressions, query } from '@verajs/directives';

wireDirectives([expressions, interactions, query]);
```

```html
<div data-vd-state="{ q: '', page: 1, counts: {} }" data-vd-query="q page">
  <input data-vd-sync="q" placeholder="filter" />
  <ul data-vd-list="{ items: 'li', search: 'q', page: 'page', size: 2, counts: 'counts' }">
    <li data-tag="fruit">apple</li>
    <li data-tag="fruit">banana</li>
    <li data-tag="tool">chisel</li>
  </ul>
  <p data-vd-text="counts.matched"></p>
  <button data-vd-on-click="{ page: page + 1 }" data-vd-show="page < counts.pages">next</button>
</div>
```

`data-vd-query="q page"` keeps those two values in the address, so the view can be shared as a link.

## Remember a choice

`data-vd-persist="theme"` keeps a value in the browser for the next visit. It is stored once the visitor changes it.

## Load part of a page

The `remote` pack adds `data-vd-fetch`. It takes an object: `url`, `on` for the event that starts it, and `into` for the element to fill. An answer sent as JSON changes the state. An answer sent as `text/html` is put in the page. Any other type is refused, and the page stays as it was.

HTML is taken only from your own site, and it can do what your page can do. Send only markup you would write yourself.

A fetch that starts by itself, when the page loads or the element comes into view, may only read. To let one address send, allow it where you wire the pack: `remote({ allowAutoSend: (url) => url.pathname === '/seen' })`.

## Ask again every so often

Give `remote` the `poll` module, then write `every` in the fetch.

```js
import { wireDirectives, expressions, interactions, remote } from '@verajs/directives';
import { poll } from '@verajs/directives/poll';

wireDirectives([expressions, interactions, remote({ poll })]);
```

```html
<button data-vd-fetch="{ url: '/thread/7', every: '30s 2m 5m', into: '#thread' }">Check now</button>
<ul id="thread">…</ul>
```

It asks after 30 seconds, then 2 minutes, then every 5. A new answer starts again from 30 seconds. The same answer leaves the page alone.

It stops while the page is hidden, and after 15 minutes without input.

## Call your own function

Register it by name, then call it from a handler.

```js
wireActions({ checkout: (ctx, event) => api.checkout(ctx.get('cart')) });
```

```html
<button data-vd-on-click="{ res: checkout() }">Buy</button>
```

## Hold HTML your users wrote

Put it inside an element with `data-vd-untrusted`, and wire the `untrusted` pack first. No directive inside it runs.

```js
import { untrusted } from '@verajs/directives/untrusted';

wireDirectives([untrusted, expressions, interactions]);
```

## Use them inside a component

Wire `directives` beside the renderer, and the attributes work in your [templates](/docs/guides/templates) too.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { wireDirectives, directives, interactions, expressions } from '@verajs/directives';

wire([renderer, directives]);
wireDirectives([expressions, interactions]);
```

## Find out why nothing happened

`rejections()` lists every directive that was refused, with its code. Import it from `@verajs/directives`.
