---
title: Styles
entry-id: verastyle1
status: published
position: 5
summary: Write CSS that belongs to a component, and let a page change its colors.
---
Styles are a module of their own. Install `@verajs/styles` and wire it beside the renderer.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

Then give the class a `static styles`.

```js
import { init, html } from '@verajs/core';
import { css } from '@verajs/styles';

class Card extends HTMLElement {
  static styles = css`
    :host { display: block; padding: 1rem; }
    h2 { margin: 0; }
  `;
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      return () => html`<h2>Title</h2><slot></slot>`;
    });
  }
}
customElements.define('x-card', Card);
```

`:host` is the component itself. If the styles do nothing, the console says `unwired-styles`: the module was not wired.

With `define`, pass the same value as the `styles` option. For several sheets, use an array. A `false` entry is skipped.

## Choose where the component draws

- **With a shadow root** (`shadow: 'open'`), the page's rules don't reach in, and the component's don't reach out.
- **Without one**, the component draws in the page itself, called light DOM. Its rules still apply only inside its own tag, and `:host` still works. The page's rules reach it too.

Older browsers have no `@scope`: Safari before 17.4 and Firefox before 128. There, the rules of a component without a shadow root apply to the whole page.

## Change a color while it runs

`static styles` is read once and shared by every element of that tag. Put what changes in a custom property.

```js
import { init, createStore, html, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { css, styles } from '@verajs/styles';

wire([renderer, styles]);

customElements.define(
  'x-tinted',
  class extends HTMLElement {
    static styles = css`p { color: var(--accent, blue); }`;

    connectedCallback() {
      init({ host: this, shadow: 'open' }, () => {
        const state = createStore({ accent: 'blue' });
        return () => html`
          <div style="--accent: ${state.accent}">
            <p>tinted</p>
            <button @click=${() => (state.accent = 'red')}>Redden</button>
          </div>
        `;
      });
    }
  }
);

document.body.append(document.createElement('x-tinted'));
```

## Offer theme tokens

A custom property passes through a shadow root, so a page can set it from outside. `var(--accent, blue)` uses the page's `--accent`, or blue when there is none. Name the ones you mean to offer, and give each a fallback.

The [ready-made components](/docs/components) work this way. Each one's page lists its theme tokens.

## Override a component's styles

Without a shadow root, a component's rules in the page sit in a cascade layer named `vera`. Any rule you write outside a layer beats them.

If your CSS uses layers, as Tailwind 4 does, state the order first.

```css
@layer theme, base, vera, components, utilities;
@import "tailwindcss";
```

Without that line, the component's rules beat your utilities, and the console says `layer-order`.

A reset outside a layer beats them too: `* { margin: 0 }` would move a component's popups and dialogs. Put it in a layer named before `vera`.

```css
@layer reset, vera;
@layer reset { * { margin: 0; padding: 0; } }
```

### Keep a button as wide as its words

A button should be at least 24px wide and high, so that a finger can hit it. For a button with words, get the width from its padding: 12px on each side is always enough. Don't write a `min-width`.

```css
.my-button {
  min-height: 24px;
  padding-inline: max(0.875em, 12px);
}
```

In a flex row, a button's `min-width` is `auto` until you set one, and `auto` keeps it as wide as its words. Any length takes that away, `24px` too. In a tight row the button then shrinks, and its words run into the next one.

A button with only an icon has no words to lose. Give it a `min-width` and `flex: none`.

## Keep user text out of css

A value inside `` css`…` `` is read as CSS, so it can add rules of its own. Put only your own constants there. A user's value goes in a custom property: `el.style.setProperty('--accent', value)`.

## Style one element in its markup

`data-vd-css` holds rules for one element and what is inside it. `:scope` is the element. It is a [directive](/docs/guides/directives), so wire it as one.

```js
import { wireDirectives } from '@verajs/directives';
import { scopedCss } from '@verajs/styles/css';

wireDirectives([scopedCss]);
```

```html
<article data-vd-css=":scope { padding: 1rem } h2 { margin: 0 }">
  <h2>Title</h2>
</article>
```

A browser without `@scope` gets none of these rules.
