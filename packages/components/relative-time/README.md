# @vera-components/relative-time

Your own `<time>`, kept as "3 hours ago" or "in 3 hours" in the page's language, and as the date once that says more, by a mark on it, with no element around it. The tag, `<vera-relative-time>`, does the same around it.

<!-- recipe -->
```js
import '@vera-components/relative-time/plain';

document.body.innerHTML = '<p>Posted <time datetime="2026-12-02T10:00:00Z" data-vera-relative-time>December 2, 2026</time></p>';
```

## On your own `<time>`

There is no look and no sheet to link, and it needs no core.

| `<vera-relative-time>` | On your own `<time>` |
| --- | --- |
| around it | `data-vera-relative-time` on it |
| `threshold`, `with-title` | `data-vera-threshold`, `data-vera-with-title` |
| `clock="manual"`, and `element.update(now)` | `data-vera-clock="manual"`, and `update(time, now)` from the same import |
| what is written wrong is named in development | the same, and a mark on another element is named |
| works in any shadow root | call `adopt(root)` from the same import, once for each root |

One that stands in the page at the import is written at once. One that is added later is heard a frame after it, by the start of an animation of nothing on it, so your text shows for that
frame; an `animation` of your own on it, or `animation: none !important`, takes that away. From then on each change of it is followed as below.

## The tag, `<vera-relative-time>`

What follows is of the tag. What it says of your text, of what shows and of the language holds for a marked `<time>` too.

### Your date, required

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

## As one file you can edit

`@vera-components/relative-time/kit` is `<vera-relative-time>` as one readable file, `kit/vera-relative-time.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/relative-time/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/relative-time/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-relative-time>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/relative-time/behavior` and `@vera-components/relative-time/kit`.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/relative-time` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
