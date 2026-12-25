---
title: Components without a look
entry-id: veranolook
status: published
position: 14
summary: Keep what a component does, and draw it yourself.
---
A [ready-made component](/docs/components) comes with a look. If you want to draw all of it yourself, import its `structure` entry instead. You get the same element, with its keys, its roles and its events, and none of our colors, spacing or shapes.

```js
import '@vera-components/tabs/structure';
```

That line takes the place of `import '@vera-components/tabs'`. The HTML stays the same.

Import one of the two on a page, never both. The first to load is the one the page has.

## Check that you need it

Two smaller steps are often enough:

- **To change colors**, keep our look and set its [theme tokens](/docs/guides/styles#offer-theme-tokens).
- **To drop the look on one element**, write `data-vera-look="none"` on it. The others keep theirs.

Use `structure` when nothing on the page wants our look. The page then doesn't load it.

## Pick a component

These have a `structure` entry today: button, carousel, combobox, dialog, input, lightbox, switch and tabs. More come later, menu, checkbox, radio group and calendar among them. Until then, most of the others take `data-vera-look="none"`, and their README says so.

## Draw it with your own CSS

Write the tabs as always.

```html
<vera-tabs>
  <div slot="tabs">
    <button type="button" value="overview">Overview</button>
    <button type="button" value="specs">Specs</button>
  </div>
  <section data-value="overview">The overview.</section>
  <section data-value="specs" hidden>The specs.</section>
</vera-tabs>
```

Then style your own buttons. The element keeps `aria-selected` right on each tab, so your CSS can read it.

```css
vera-tabs [slot="tabs"] button {
  min-height: 24px;
  padding: 8px 14px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
}

vera-tabs [aria-selected="true"] {
  text-decoration: underline 2px;
  text-underline-offset: 6px;
}

vera-tabs [slot="tabs"] button:focus-visible {
  outline: 2px solid;
  outline-offset: -2px;
}
```

## Link our look as a file

Each of these components also has its look as plain CSS. Link it beside the `structure` entry, and the component looks as it does with the plain import.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@vera-components/tabs@0.2.4/dist/vera-tabs.css">
```

With a build tool, write `import '@vera-components/tabs/tabs.css'`.

The file's rules sit in the `vera` layer, so any rule you write outside a layer beats them.

A `<link>` in the page doesn't reach into a shadow root. If the component is inside one, put a `<link>` in that root too.

## Add motion or directives

Your buttons and panels are ordinary HTML, so [motion](/docs/guides/motion) and [directives](/docs/guides/directives) work around them and on them. Here the tabs rise as they scroll into view.

```html
<div data-vd-motion="fade-up">
  <vera-tabs>…</vera-tabs>
</div>
```

Don't put a motion inside a tab's closed panel yet. Some browsers play it while the panel is closed, so nobody sees it.

Leave alone what the component writes: `hidden`, `tabindex`, `role` and every `aria-` attribute. Read them in your CSS, but don't set them from a directive or a script.

## Do what the look did

Our look also did some work for people. It is yours now:

- **Focus.** Someone using the keyboard must see where they are. Keep the browser's outline, or draw your own on `:focus-visible`.
- **The chosen one.** Show it by more than a color. The tabs above use an underline. In a combobox, Enter takes the option with `aria-selected="true"`, and nothing marks it until you do.
- **Forced colors.** Windows can replace a page's colors with the reader's own. Backgrounds and shadows are lost, so don't let one of them be the only sign.
- **Size.** Make everything that can be pressed [at least 24px wide and high](/docs/guides/styles#keep-a-button-as-wide-as-its-words).
- **Empty parts.** Some buttons that a component makes have nothing in them. The dots of a carousel need a size and a mark, and the clear button of an input needs a symbol.
- **Hidden things.** If you set `display` on something the component hides, it shows. Add `:not([hidden])` to that rule.

Each component's README says what else it leaves to you, under "With no look of ours".
