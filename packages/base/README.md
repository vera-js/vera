# @vera-components/base

One small CSS file for Vera's components **with no look of ours** (their `./structure` entries, or `data-vera-look="none"`). It gives back
the things a look of your own forgets first, and nothing else:

- **A size to press** (WCAG 2.5.8): 24 CSS px high at least for their buttons, fields, tabs, menu items and list options, and 24 × 24 for
  calendar days. A button with nothing in it, as a handle of a list, is 24 wide too. One with words is as wide as they are: see below.
- **A focus ring** on `:focus-visible`, in your `--vera-focus` color, or `--vera-accent`. In a tree it is on the row's label, and not around its whole branch.
- **An edge in forced colors**, where a background is not drawn. In any other mode it adds no border.
- **The marks that vanish in forced colors**, where a page draws them with a background or a shadow: the chosen row of a tree and the one that is
  this page, by a bar at its start; where a drag in a tree would put its items, and at which column of a table; and the held item of a sortable list or a
  kanban. In any other mode they are yours to draw. A tree's checkboxes are yours in every mode.

```css
@import '@vera-components/base/base.css';
```

or a `<link rel="stylesheet">` to the file. There is no script. A `<link>` in the document does not reach into a shadow root: put one in the root.

**No `layer()` on the import.** `@import '…/base.css' layer(app)` puts it in `app.vera`, which is another layer than ours, and where `app` comes after
`vera` it wins over our look. As written above, it needs no place in your order: before our packages or after them is the same.

**What a rule of yours does to it.** It is in the layer `vera.base`, at zero specificity. A rule of yours in no layer wins over it, and so
does one in a layer named after `vera`. That goes for a reset too: `* { border: 0; outline: none }` in no layer takes the edge and the ring away
again. Put a reset in a layer named before `vera`: `@layer reset, vera;`.

**The bar of a tree's chosen row** is a border at the start of its label, 4 px wide, on every row so that none moves as it is chosen; the others have it in the
page's own color. It is there with `data-vera-look="none"` alone. A border of your own at that place wins, and then the mark is yours to give.

**Beside our full look it changes nothing that the look sets**: the look is in `vera` itself, which wins over a layer inside it, in any order.
A control that the look leaves to the browser gets the 24 px and the ring there too: the trigger of a dialog or a menu, the input of a combobox
or a date picker, and the ring alone on a radio button.

**What it leaves alone:** the page's own buttons, also inside a `<vera-dialog>`; checkboxes and radio buttons, which keep the browser's size; and the size of
a link in a line of text, on which a least size does nothing. A button in a line of text can grow to 24 px and move its line.

**A narrow button is yours to widen.** Where a reset takes a button's padding away, one with a single letter or sign in it is narrower than 24 px:
give it padding. This file sets no least width there, and neither should you on a button with words: any `min-width` takes away what keeps a
flex item as wide as its content, and in a tight row the words then run into the next button.

**For every control on the page, and not Vera's alone**, write its first three rules yourself, beside this file or in its place:

```css
@layer app {
  :where(button, select, input:not([type='checkbox'], [type='radio'], [type='range'])) { min-block-size: 24px }
  :where(:focus-visible) { outline: 2px solid var(--vera-focus, Highlight); outline-offset: 2px }
  @media (forced-colors: active) { :where(button, select, input) { border: 1px solid ButtonText } }
}
```
