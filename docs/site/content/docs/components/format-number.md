---
title: Format number
entry-id: verbnumber
entry-type: component
status: published
summary: Writes a number, a price, a measure or a percentage in the page's language.
package: format-number
---
## Write it

Put a `<data>` inside `<vera-format-number>`. Its `value` is the plain number, and its text is what shows before the script runs.

```html
<vera-format-number currency="EUR">
  <data value="1234.5">1234.50 EUR</data>
</vera-format-number>
```

- Write `value` with a dot and no separators.
- The language is the nearest `lang` on the page. With none, it is the reader's own.
- When you change `value`, the text follows.

If the number never changes, you may not need this. Your server can write the finished text with `Intl.NumberFormat`.

## Choose the kind

- `currency` is a code such as `EUR` or `USD`.
- `unit` is a measure, such as `kilometer-per-hour`.
- `percent` is for a part of one, so `0.25` shows as 25%.

```html
<vera-format-number unit="kilometer-per-hour" unit-display="long"><data value="88">88 km/h</data></vera-format-number>
<vera-format-number percent><data value="0.25">25%</data></vera-format-number>
```

## Shorten it

`notation="compact"` writes a large number short, such as 1.2M.

```html
<vera-format-number notation="compact" maximum-significant-digits="2"><data value="1234567">1234567</data></vera-format-number>
```

## Set the decimals

`minimum-fraction-digits` and `maximum-fraction-digits` say how many. The rest is rounded.

## Show a plus sign

`sign-display="exceptZero"` writes + or - before every number but zero. Use it for a change.

The other attributes are the options of `Intl.NumberFormat`, written with dashes.

## Know what would surprise you

- Text you write in the `<data>` is replaced. Change `value` instead.
- A `<data>` that holds elements is left alone. Put an icon beside it.
- An option the browser refuses, such as a mistyped currency, is left out, with a warning in development. The number still shows.

For dates and times, use [local time](/docs/components/local-time).
