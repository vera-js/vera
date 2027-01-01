# @vera-components/local-time

Your own `<time>`, written in the reader's time zone and the page's language, by a mark on it, with no element around it. The tag, `<vera-local-time>`, does the same around it.

<!-- recipe -->
```js
import '@vera-components/local-time/plain';

document.body.innerHTML = '<time datetime="2026-12-02T10:00:00Z" data-vera-local-time data-vera-date-style="long" data-vera-time-style="short">December 2, 2026, 10:00 UTC</time>';
```

## On your own `<time>`

There is no look and no sheet to link, and it needs no core.

| `<vera-local-time>` | On your own `<time>` |
| --- | --- |
| around it | `data-vera-local-time` on it |
| `date-style`, `time-style`, `weekday` and every other option | the same with `data-vera-` before it: `data-vera-date-style="long"` |
| what is written wrong is named in development | the same, and a mark on another element is named |
| works in any shadow root | call `adopt(root)` from the same import, once for each root |

One that stands in the page at the import is written at once. One that is added later is heard a frame after it, by the start of an animation of nothing on it, so your text shows for that
frame; an `animation` of your own on it, or `animation: none !important`, takes that away. From then on each change of it is followed as below.

## The tag, `<vera-local-time>`

What follows is of the tag. What it says of your text, of what shows and of the language holds for a marked `<time>` too.

### Your date, required

Write the `<time>` with its `datetime`, and as its text the same moment with its zone named: that text is what shows with
no script and from a server. The element rewrites it and nothing else, in the text node already there, and leaves the
last text when it goes. Change `datetime` or any attribute at any time; the text follows in the microtask after. Text you
write is replaced while the element is connected. A `<time>` holding elements is left as it is.

`datetime` is read as HTML writes it: `2026-12-02` or `2026-12-02T10:00:00Z` (or `+02:00`). Anything else is left alone,
because engines disagree about other spellings.

- **A date alone is never moved by a zone.** December 2 is December 2 for every reader (`new Date('2026-12-02')` shown
  in Los Angeles is December 1). Its time attributes are not read, nor `time-zone`.
- **A time with no offset names no zone**, so it shows as written for everyone, and development warns
  `local-time-no-offset`.

## What shows

The attributes are `Intl.DateTimeFormat`'s options: `date-style` and `time-style`, or the parts `weekday`, `year`,
`month`, `day`, `hour`, `minute`, `second` and `time-zone-name` (Intl refuses the two kinds together). With none, a short
date and the time of day. `hour-cycle` overrides the language's clock.

`time-zone="Europe/Paris"` writes the moment there instead of at the reader's, for an event that happens in one place.
Add `time-zone-name="short"` so the reader can tell.

An attribute Intl refuses is left out, the rest stand, and development names it (`local-time-bad-option`).

The language is the nearest `lang`, through shadow roots, else the reader's browser's. A `lang` changed above the
element is followed at its next change; set `lang` on the element to change it at once.

## Before the script, and on a server

`@verajs/ssr` leaves your text: a server does not know the reader's zone. When the element is defined its text replaces
yours before that frame is painted, so a line may change its width. Another framework hydrating the same `<time>` should
be told its text may differ (React: `suppressHydrationWarning`).

## Your own tag

`@vera-components/local-time/element` registers nothing at import: `defineAs(tag)` registers the element under a tag of
your own and returns its class.

## As one file you can edit

`@vera-components/local-time/kit` is `<vera-local-time>` as one readable file, `kit/vera-local-time.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/local-time/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/local-time/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-local-time>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/local-time/behavior` and `@vera-components/local-time/kit`.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/local-time` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
