# @vera-components/local-time

`<vera-local-time>`: your own `<time>`, written in the reader's time zone and the page's language. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/local-time';

wire([renderer]);
document.body.innerHTML = `
  <vera-local-time date-style="long" time-style="short">
    <time datetime="2026-12-02T10:00:00Z">December 2, 2026, 10:00 UTC</time>
  </vera-local-time>`;
```

## Your date, required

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
