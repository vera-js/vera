---
title: Templates
entry-id: veratempl1
status: published
position: 2
summary: Write markup with html, and put values, events and conditions in it.
---
A template is markup after the word `html`, between backticks. Put a value in with `${…}`.

```js
import { init, createStore, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);

customElements.define(
  'click-counter',
  class extends HTMLElement {
    connectedCallback() {
      init({ host: this, shadow: 'open' }, () => {
        const state = createStore({ count: 0 });
        return () => html`<button @click=${() => state.count++}>Clicked ${state.count} times</button>`;
      });
    }
  }
);

document.body.append(document.createElement('click-counter'));
```

The setup returns a function, `() => html`, not the template itself. Vera calls that function each time it draws, and changes only the values that differ.

## Show a value

- Text and numbers are shown as text. Markup in a string is never read as HTML.
- `null` and `undefined` show nothing.
- `true` and `false` show as words, so see conditions below.
- A template, a list of templates, or a page element is put in place.

## Set an attribute

`<p title=${value}>` sets an attribute, and `null` or `undefined` removes it. Mix text and values in one attribute: `<p class="a ${b} ${c}">`.

Write each name once in a tag. In `class="a" class=${x}`, the second is dropped.

For an attribute that is either there or not, put `?` before its name: `<p ?hidden=${value}>`.

## Set a property

An attribute can hold only text. To give an element a list, an object or a function, put a dot before the name: `<x-item .item=${value}>`. [Props and attributes](/docs/guides/props-and-attributes) says how the other side reads it.

## Listen to an event

`<button @click=${fn}>` calls `fn` with the event. Any event name works after the `@`.

`undefined`, `null` and `false` mean no listener, so `@click=${enabled && onClick}` is fine.

## Show something only sometimes

Choose between a template and `null`.

```js
html`<p>${cond ? html`<em>yes</em>` : null}</p>`
```

Don't write `${cond && …}`. When `cond` is `false`, the page shows the word "false".

If the part comes and goes often, keep it in the page and hide it. This is faster, since nothing is built again.

```js
html`<section>
  <p ?hidden=${items.length > 0}>empty</p>
  <ul ?hidden=${items.length === 0}>${rows}</ul>
  <p ?hidden=${!busy}>loading</p>
</section>`;
```

## Get the element itself

Put a function in the tag with no name: `<input ${fn}>`. Vera calls it with the element once it is in the page. A `signal` works there too, and holds the element in `.value`.

## Draw SVG

Use the `svg` tag for shapes written in a template of their own.

```js
return () => html`
  <svg viewBox="0 0 10 10">
    ${svg`<circle cx=${x} cy=${y} r=${r} fill=${color} />`}
  </svg>
`;
```

`svg` comes from `@verajs/core`. With `html` there, the circle is not drawn.

## Draw outside the component

`portal` draws into another element, such as a message at the end of the page. Call it in the setup.

```js
import { wire, define, html, createStore } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { portal } from '@verajs/renderer/portal';

wire([renderer]);

const state = createStore({ open: true, title: 'Saved' });
define('x-toast', () => {
  portal(document.body, () => (state.open ? html`<div role="status">${state.title}</div>` : ''));
  return () => html`<button @click=${() => (state.open = !state.open)}>toggle</button>`;
});
```

It goes away with the component. The component's own styles don't reach it.

## Put in HTML you trust

`<div .innerHTML=${trustedMarkup}></div>` reads a string as HTML. Clean it first unless you wrote it yourself.

## Close every tag

HTML has no `<div />`. Write `<div></div>`, or what follows ends up inside it. Tags such as `<input>` and `<br>` need no end.
