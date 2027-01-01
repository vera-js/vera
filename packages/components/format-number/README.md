# @vera-components/format-number

Your own `<data value>`, written as a number, a currency, a unit or a percentage in the page's language, by a mark on it, with no element around it. The tag, `<vera-format-number>`, does the same around it.

<!-- recipe -->
```js
import '@vera-components/format-number/plain';

document.body.innerHTML = '<data value="1234.5" data-vera-format-number data-vera-currency="EUR">1234.50 EUR</data>';
```

## On your own `<data>`

There is no look and no sheet to link, and it needs no core.

| `<vera-format-number>` | On your own `<data>` |
| --- | --- |
| around it | `data-vera-format-number` on it |
| `currency`, `unit`, `notation` and every other option | the same with `data-vera-` before it: `data-vera-currency="EUR"` |
| `percent` | `data-vera-percent`. `"false"` is not one, as a framework writes it |
| what is written wrong is named in development | the same, and a mark on another element is named |
| works in any shadow root | call `adopt(root)` from the same import, once for each root |

One that stands in the page at the import is written at once. One that is added later is heard a frame after it, by the start of an animation of nothing on it, so your text shows for that
frame; an `animation` of your own on it, or `animation: none !important`, takes that away. From then on each change of it is followed as below.

## The tag, `<vera-format-number>`

What follows is of the tag. What it says of your text, of what shows and of the language holds for a marked `<data>` too.

### When you need it

For a `value` a script changes after the page is served, and for hand-written pages. A number that does not change needs only
the page's language, which a server or a template knows as well as the browser does: call `Intl.NumberFormat` there and send
finished text.

## Your number, required

Write the `<data>` with its `value` plainly (a dot, no separators) and the number as its text: that text is what shows
with no script and from a server. The element rewrites it and nothing else, in the text node already there, and leaves
the last text when it goes. Change `value` (the attribute or the property) at any time; the text follows in the microtask
after. Text you write is replaced while the element is connected. A `<data>` holding elements is left as it is.

The value goes to Intl as text, so an engine that reads strings exactly keeps digits a JavaScript number would lose.

## What shows

The attributes are `Intl.NumberFormat`'s options. `currency="EUR"` makes it money, `unit="kilometer"` a measure, and
`percent` a share of one (`0.25` reads 25%); with more than one, the first of these wins. Then `currency-display`,
`currency-sign`, `unit-display`, `notation`, `compact-display`, `sign-display`, `minimum-integer-digits`,
`minimum-fraction-digits`, `maximum-fraction-digits`, `minimum-significant-digits`, `maximum-significant-digits`,
`rounding-priority`, `rounding-increment`, `rounding-mode`, `trailing-zero-display` and `use-grouping` (`always`, `auto`
or `min2`: an attribute is text, so `false` is not one; `min2` is the way to keep a four-digit number whole).

An attribute Intl refuses is left out, the rest stand, and development names it (`format-number-bad-option`): a mistyped
`currency` gives the plain number, not a wrong one.

The language is the nearest `lang`, through shadow roots, else the reader's browser's. A `lang` changed above the
element is followed at its next change; set `lang` on the element to change it at once.

## Before the script, and on a server

`@verajs/ssr` leaves your text. When the element is defined its text replaces yours before that frame is painted, so a
line may change its width. If another framework hydrates the same `<data>`, send the text already formatted.

## Your own tag

`@vera-components/format-number/element` registers nothing at import: `defineAs(tag)` registers the element under a tag
of your own and returns its class.

## As one file you can edit

`@vera-components/format-number/kit` is `<vera-format-number>` as one readable file, `kit/vera-format-number.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/format-number/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/format-number/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-format-number>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/format-number/behavior` and `@vera-components/format-number/kit`.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/format-number` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
