---
title: Relative time
entry-id: vercrelati
entry-type: component
status: published
summary: A time written as "3 hours ago" or "in 3 hours", and kept up to date.
package: relative-time
---
## Write it

Put your own `<time>` inside `<vera-relative-time>`, with the moment in `datetime`.

```html
<p>Posted <vera-relative-time><time datetime="2026-12-02T10:00:00Z">December 2, 2026</time></vera-relative-time></p>
```

- Write the date as the text. It shows until the script runs.
- A time needs `Z` or an offset such as `+02:00` at its end. Without one, your text stays as it is.
- A date alone, such as `2026-12-02`, counts whole days: "today", "yesterday", "in 3 days".
- The words follow the nearest `lang`.

There are no events. The words change by themselves, and when you change `datetime`.

## Choose when the date takes over

After 30 days, either way, the date shows in place of the words. `threshold` changes that number of days. `0` always shows the date, and `Infinity` never does.

```html
<p>Founded <vera-relative-time threshold="Infinity"><time datetime="2016-03-01T09:00:00Z">March 1, 2016</time></vera-relative-time></p>
```

## Show the full date too

`with-title` puts the full date in the `title` of the `<time>`. Only people with a mouse can count on seeing it. If the exact moment matters, write it on the page beside the words.

## Use your own clock

The words count from the reader's clock. To count from your server's, write `clock="manual"` and call `update()` with the time.

```js
for (const each of document.querySelectorAll('vera-relative-time[clock="manual"]')) each.update(serverNow());
```

`serverNow` is your own function. It gives a `Date` or a number of milliseconds. The words then change only when you call `update()`, or when an attribute changes.

## Know what to avoid

- Seconds are not shown. Under half a minute it says "now".
- Keep it out of a live region, such as `role="log"` or `role="status"`. A screen reader could read out each change.
- A `<time>` with elements in it keeps your text.

For a date in the reader's own time zone, use [local time](/docs/components/local-time).
