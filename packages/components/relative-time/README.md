# @vera-components/relative-time

`<vera-relative-time>`: your own `<time>`, kept as "3 hours ago" or "in 3 hours" in the page's language, and as the date
once that says more. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/relative-time';

wire([renderer]);
document.body.innerHTML = `
  <p>Posted <vera-relative-time><time datetime="2026-12-02T10:00:00Z">December 2, 2026</time></vera-relative-time></p>`;
```

## Your date, required

Write the `<time>` with its `datetime` and the date as its text. That text is what shows with no script and from a
server. The element rewrites it and nothing else, in the text node already there, and leaves the last words when it
goes. Change `datetime` at any time; the words follow in the microtask after. The words are the element's while it is
connected: text you write is replaced. A `<time>` holding elements is left as it is.

`datetime` is read as HTML writes it: `2026-12-02` or `2026-12-02T10:00:00Z` (or `+02:00`). Anything else is left alone,
because engines disagree about other spellings.

- **A time needs its offset.** Without one your text stays as written and development warns: a count could be hours wrong.
- **A date alone is a whole day**, counted in the reader's calendar days: "today", "yesterday", "in 3 days". No zone
  moves it.

## The words

"now" under half a minute, then minutes, hours, days, and past the threshold the date. A count is rounded to the
nearest. There are no seconds: a text that changes every second distracts.

`threshold` is in days, either way: 30 when absent, `"0"` for always the date, `"Infinity"` for never ("3 years ago").
A threshold over 30 says months and years, at their average lengths.

The language is the nearest `lang`, through shadow roots, else the reader's browser's. A `lang` changed above the
element is followed when the words next change.

## The clock

Every element in a document shares one timer, set for the nearest change, so "3 hours ago" is next looked at an hour
after it appeared. Changes due within a second of each other are written together. There is no timer while the
page is hidden (everything is read again on return, and when the window takes focus) or while nothing is left to change.

**Your own clock.** `clock="manual"` takes an element off the shared one. Call `update()` when its words should change, as often as you
like, or `update(now)` with a `Date` or milliseconds to count from a time of yours: a server's, where the reader's clock is wrong, or a
fixed one in a test. That time is kept until the next call, also when the element moves in the page, and dropped when it goes back to the shared clock.

```js
for (const each of document.querySelectorAll('vera-relative-time[clock="manual"]')) each.update(serverNow());
```

## Who can read the full date

`with-title` puts the full date in the `<time>`'s `title`, unless it has its own. It is off by default because a `title`
reaches a mouse and little else: not touch, not the keyboard, and a screen reader may say it as well as the words or not
at all. When the exact moment matters, write it on the page beside the words.

The words are never announced. Keep the element out of a live region (a `role="log"` chat, say), where each change could
be spoken; development warns `relative-time-live`.

## Before the script, and on a server

`@verajs/ssr` leaves your text: the server knows neither the reader's clock nor when a cached page is read. When the
element is defined the words replace it before that frame is painted, so a line may change its width. Another framework
hydrating the same `<time>` should be told its text may differ (React: `suppressHydrationWarning`).

In development, warnings name a missing `<time datetime>`, a `datetime` that cannot be read, a time with no offset, a bad
`threshold` and a `<time>` holding elements.

## Your own tag

`@vera-components/relative-time/element` registers nothing at import: `defineAs(tag)` registers the element under a tag
of your own and returns its class.
