# @vera-components/format-number

`<vera-format-number>`: your own `<data value>`, written as a number, a currency, a unit or a percentage in the page's
language. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/format-number';

wire([renderer]);
document.body.innerHTML = `
  <vera-format-number currency="EUR"><data value="1234.5">1234.50 EUR</data></vera-format-number>`;
```

## When you need it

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
