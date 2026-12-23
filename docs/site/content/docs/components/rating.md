---
title: Rating
entry-id: vercrating
entry-type: component
status: published
summary: Stars that show a rating, beside your own words.
package: rating
---
## Write it

Write the number in `value`, and the same rating in words inside `<vera-rating>`.

```html
<vera-rating value="3.7">3.7 out of 5</vera-rating>
```

- The words are what a screen reader reads. The stars are only drawn.
- The words also show before the script runs.
- When you change `value`, change the words too. The element doesn't write them.

If only the stars should show, hide the words with a style that keeps them for screen readers. Don't leave them out.

It has no events and nothing to press. To let people choose a rating, use a [radio group](/docs/components/radio-group) with `appearance="rating"`.

## Change the number of stars

There are five stars. `max` changes that.

```html
<vera-rating value="6.4" max="10">6.4</vera-rating>
```

- The last star is filled in part, to a tenth.
- A `value` below 0 shows no filled stars, and one above `max` fills them all.
- At most 20 stars are drawn. With a larger `max`, such as 100, the value is scaled to fit them.

If `value` is missing or isn't a number, every star is empty.

## Change the size and the shape

The stars follow `font-size`. `--vera-rating-glyph` takes any CSS shape in place of the star.

```html
<vera-rating value="2" style="font-size:2em;--vera-rating-glyph:circle(45%)">2 of 5</vera-rating>
```

## Leave the stars out

With `data-vera-look="none"`, only your words show.
