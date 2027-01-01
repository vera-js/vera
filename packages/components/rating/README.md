# @vera-components/rating

A rating shown as stars, beside your own words, by a mark on their element. The tag, `<vera-rating>`, does the same around them.

<!-- recipe -->
```js
import '@vera-components/rating/plain';

document.body.innerHTML = '<span data-vera-rating data-vera-value="3.7">3.7 out of 5</span>';
```

## On your own element

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/rating/dist/vera-rating.css" />`, or import `@vera-components/rating/rating.css` with a bundler. The
import adds the stars, and needs no core.

| `<vera-rating>` | On your own element |
| --- | --- |
| `value`, `max` | `data-vera-rating data-vera-value="3.7"`, `data-vera-max` |
| `data-vera-look="none"` | the same: only your words show |
| a missing word or value named in development | the same |
| works in any shadow root | link `rating.css` in it, and call `adopt(root)` from the same import, once for each root |

One that stands in the page at the import has its stars at once. One that is added later has them a frame after it, by the start of an animation of nothing on it; an `animation` of your own
on it, or `animation: none !important`, takes that away. From then on a change of its value is followed, and words you write over ours leave the stars there.

## The tag, `<vera-rating>`

What follows is of the tag. What it says of the words, of the value and of the look holds for a marked element too.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/rating';

wire([renderer]);
document.body.innerHTML = '<vera-rating value="3.7">3.7 out of 5</vera-rating>';
```

This element draws, so it needs the renderer. Where `<vera-rating>` is in the page's HTML already, put the `wire` line in a file
of its own and import that file first: imports run before the lines under them.

**Choosing** a rating is `<vera-radio-group appearance="rating">` (`@vera-components/radio-group`): your own radios, with a form
value. This one only shows one.

**The words are yours and stay.** A screen reader reads them, a translation changes them, and a page with no script has them.
The stars are decoration, hidden from assistive technology, so there is no role and no name to give. To show only stars, hide
the words visually and keep them in the page. Development warns where there are none.

**`value`** is held to 0 and `max`, and drawn to a tenth of a star; missing or not a number, every star is empty. **`max`** is the
number of stars, 5 unless you say. At most 20 are drawn, and the value is scaled to them. The element does not write the words, so change them with the value.

**Look.** `font-size` is the size. `--vera-rating-glyph` is any CSS shape (`circle(45%)`, `polygon(…)`, `path(…)`). An empty star is an
outline, its middle in `--vera-surface`. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops them
all. A server renders the stars' markup; the look arrives with the script.

**With no look of ours.** `import '@vera-components/rating/structure'` in place of `@vera-components/rating` registers the same element with the value held to its range and the stars' own elements, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/rating/rating.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the stars: with no rule of yours only your words show. They are empty `<i>` elements in `[data-vera-part="stars"]`, each with `data-fill` from 0 to 10, its tenths. Tell a full one from an empty one by shape too, not by color alone, and under forced colors by system colors, since a background is not drawn there.

## As one file you can edit

`@vera-components/rating/kit` is `<vera-rating>` as one readable file, `kit/vera-rating.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/rating/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/rating/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-rating>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/renderer`, `@verajs/styles`, `@vera-components/rating/behavior` and `@vera-components/rating/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/rating` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
