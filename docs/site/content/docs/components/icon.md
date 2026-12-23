---
title: Icon
entry-id: verbicon01
entry-type: component
status: published
summary: An SVG picture that a screen reader skips, unless you give it a name.
package: icon
---
## Write it

Put your own `<svg>` inside `<vera-icon>`, and give the `<svg>` a size.

```html
<vera-icon>
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l5 5L20 7"/></svg>
</vera-icon> Saved
```

- Your `<svg>` stays as you wrote it, and shows before any script runs.
- `1em` makes it as large as the text around it. `currentColor` gives it the color of the text.
- An `<svg>` of yours keeps the size you gave it.

## Name it when it stands alone

An icon beside its words needs no name, and a screen reader skips it. When there are no words, add `label`.

```html
<vera-icon label="Settings"><svg viewBox="0 0 24 24" width="1em" height="1em">…</svg></vera-icon>
```

In a button with only an icon, the icon's `label` is the button's name.

```html
<button><vera-icon src="#close" label="Close"></vera-icon></button>
```

Don't write `role`, `aria-label` or `aria-hidden` on `<vera-icon>`. It sets them itself.

## Use a sprite

A sprite is one SVG file that holds many icons. `src` is its address and the icon's `id`.

```html
<vera-icon src="/icons.svg#check"></vera-icon>
```

If the sprite is already in the page, `src="#check"` is enough. These icons are as large as the text around them. To change that, size them in your CSS:

```css
vera-icon svg { width: 2rem; height: 2rem; }
```

## Know what would surprise you

- The sprite must be on your own site. Browsers show nothing from another one.
- `data:` and `blob:` addresses are refused.
- In a shadow root, `src="#check"` finds only a sprite in that same root. Use a file there.
- With both an `<svg>` inside and a `src`, the `<svg>` shows.
- An icon with `src` needs the script, or a [page drawn on your server](/docs/guides/server-rendering).
