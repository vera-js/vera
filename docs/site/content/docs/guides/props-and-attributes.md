---
title: Props and attributes
entry-id: veraprops1
status: published
position: 4
summary: Give a component its values, from a template, from a script or from HTML.
---
A parent sets a property, with a dot before its name. The child reads it from the element. Neither side declares anything.

```js
// In the parent
html`<order-row .item=${row} .index=${i}></order-row>`

// The child
customElements.define('order-row', class extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => () => html`<p>${this.index}: ${this.item.label}</p>`);
  }
});
```

The child gets the value itself, not a copy: a list, a date or a store stays what it was. When the parent draws again with a new value, the child draws again too.

## Choose a property or an attribute

- **A property** carries any value. Use it for lists, objects, dates and stores.
- **An attribute** carries only text, and shows in the HTML. Use it for what a person writes by hand, and for CSS to match.

`<order-row item=${row}>`, with no dot, turns the object into text. The console says `attribute-value`.

## Set several at once

`props` takes an object of properties. Its names have no dot.

```js
import { props } from '@verajs/renderer/spread';

html`<calendar-day ${props({ date, events })}></calendar-day>`
```

## Give a value a default

Read it with a fallback, such as `this.date ?? defaultDate`. A class field is not a default here, because the value from the parent replaces it.

## Let other code set it

The above works from a Vera template. If plain JavaScript sets a property after the element is in the page, the component must declare it.

```js
import { define, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);

define({ tag: 'note-card', props: { heading: 'Untitled', tags: [] } }, (host) => () =>
  html`<h3>${host.heading}</h3><p>${host.tags.join(', ')}</p>`);

const card = document.createElement('note-card');
document.body.append(card);
card.heading = 'Groceries';
card.tags.push('home');
```

- The setup gets the element as its argument, `host`.
- Each element gets its own copy of an array or a plain object, one level deep. For a `Set` or a `Map`, declare `null` and create it in the setup.
- Declare only what other code sets. Keep the rest in a [store](/docs/guides/state) in the setup.

## Read an attribute

List the names in `attributes`. Each one becomes a property, with dashes turned into capitals.

```js
import { define, wire, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';

wire([renderer]);

define({ tag: 'tone-badge', props: { label: 'new' }, attributes: ['label', 'data-tone'] }, (host) => () =>
  html`<b>${host.label}</b> <small>${host.dataTone ?? 'plain'}</small>`);

const badge = document.createElement('tone-badge');
document.body.append(badge);
badge.setAttribute('label', 'beta');
badge.setAttribute('data-tone', 'warm');
badge.removeAttribute('label');
```

- The value is text, or `null` when the attribute is removed. It doesn't go back to the default.
- It works one way. Setting the property never changes the attribute.
- Don't list names the browser already uses, such as `hidden` or `title`. Read those with `host.getAttribute()`.

## Add methods

Methods go on the element, for the code that holds it. Inside one, `this` is the element.

```js
define(
  {
    tag: 'confirm-dialog',
    shadow: 'open',
    props: { shown: false },
    methods: {
      open() { this.shown = true; },
      close() { this.shown = false; },
    },
  },
  (host) => () => html`<div ?hidden=${!host.shown}><slot></slot><button @click=${() => host.close()}>OK</button></div>`
);

const dialog = document.createElement('confirm-dialog');
document.body.append(dialog);
dialog.open();
```

A method with a name the element already has, such as `focus`, replaces it.
