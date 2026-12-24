# @vera-components/base

One small CSS file for Vera's components **with no look of ours** (their `./structure` entries, or `data-vera-look="none"`). It gives back
the three things a look of your own forgets first, and nothing else:

- **A size to press:** 24 × 24 CSS px at least (WCAG 2.5.8) for their buttons, fields, tabs, menu items, list options and calendar days.
- **A focus ring** on `:focus-visible`, in your `--vera-focus` color, or `--vera-accent`.
- **An edge in forced colors**, where a background is not drawn. In any other mode it adds no border.

```css
@import '@vera-components/base/base.css';
```

or a `<link rel="stylesheet">` to the file. There is no script. A `<link>` in the document does not reach into a shadow root: put one in the root.

**No `layer()` on the import.** `@import '…/base.css' layer(app)` puts it in `app.vera`, which is another layer than ours, and where `app` comes after
`vera` it wins over our look. As written above, it needs no place in your order: before our packages or after them is the same.

**What a rule of yours does to it.** It is in the layer `vera.base`, at zero specificity. A rule of yours in no layer wins over it, and so
does one in a layer named after `vera`. That goes for a reset too: `* { border: 0; outline: none }` in no layer takes the edge and the ring away
again. Put a reset in a layer named before `vera`: `@layer reset, vera;`.

**Beside our full look it changes nothing**: the look is in `vera` itself, which wins over a layer inside it, in any order.

**What it leaves alone:** the page's own buttons, also inside a `<vera-dialog>`; checkboxes and radio buttons, which keep the browser's size; and the size of
a link in a line of text, on which a least size does nothing. A button in a line of text can grow to 24 px and move its line.

**For every control on the page, and not Vera's alone**, write the three rules yourself in place of this file:

```css
@layer app {
  :where(button, select, input:not([type='checkbox'], [type='radio'], [type='range'])) { min-inline-size: 24px; min-block-size: 24px }
  :where(:focus-visible) { outline: 2px solid var(--vera-focus, Highlight); outline-offset: 2px }
  @media (forced-colors: active) { :where(button, select, input) { border: 1px solid ButtonText } }
}
```
