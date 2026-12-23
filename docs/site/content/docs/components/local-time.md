---
title: Local time
entry-id: verclocalt
entry-type: component
status: published
summary: A date and time that each reader sees in their own time zone.
package: local-time
---
## Write it

Put your own `<time>` inside `<vera-local-time>`, with the moment in `datetime`.

```html
<vera-local-time date-style="long" time-style="short">
  <time datetime="2026-12-02T10:00:00Z">December 2, 2026, 10:00 UTC</time>
</vera-local-time>
```

- The text is rewritten in the reader's time zone and the page's language.
- Your own text shows until the script runs, so name the time zone in it.
- End `datetime` with `Z`, or with an offset such as `+02:00`. Without one, everyone sees the same hour.

There are no events. Change `datetime` or an attribute, and the text follows.

## Choose what shows

`date-style` and `time-style` are `full`, `long`, `medium` or `short`. If you write only one, only that half shows. Without any, you get a short date and the time.

To pick the parts yourself, name them.

```html
<vera-local-time weekday="long" day="numeric" month="long" year="numeric" hour="2-digit" minute="2-digit" hour-cycle="h23">
  <time datetime="2026-12-02T22:30:00Z">December 2, 2026, 22:30 UTC</time>
</vera-local-time>
```

You can't mix the styles with the parts. `hour-cycle` is `h23` or `h12`, and works with both.

## Show the time where it happens

For an event in one place, write its time zone. Add the zone's name so that readers can tell.

```html
<vera-local-time time-zone="Europe/Paris" time-zone-name="short">
  <time datetime="2026-12-02T22:30:00Z">December 2, 2026, 22:30 UTC</time>
</vera-local-time>
```

## Show a date with no time

Write only the date in `datetime`, such as `2026-12-02`. It stays December 2 for every reader.

## Know what it leaves alone

- A `<time>` with elements in it keeps your text. Put an icon beside it.
- A `datetime` in another format is not read, and your text stays.

For words such as "3 hours ago", use [relative time](/docs/components/relative-time).
