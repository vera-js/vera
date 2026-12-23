---
title: Meter
entry-id: vercmeter1
entry-type: component
status: published
summary: A bar that shows how much there is of something, such as battery or disk space.
package: meter
---
## Write it

Add `data-vera-meter` to your own `<meter>`, inside a `<label>`.

```html
<p><label>Battery <meter data-vera-meter min="0" max="100" low="20" high="60" optimum="100" value="45">45%</meter></label></p>
<p><label>Disk used <meter data-vera-meter value="0.8">80%</meter></label></p>
```

- `value` is the amount. It goes from `min` to `max`, which are 0 and 1 if you leave them out.
- The label gives the meter its name.
- The text inside is for a browser that can't draw a meter.

There are no events. To change the bar, set `value` in your code.

## Say what is good and what is bad

A plain meter has one color, because 80% full is neither good nor bad until you say so.

`low` and `high` cut the range into three parts. `optimum` is a number in the part that is good.

- In the good part, the bar has the success color.
- One part away, it has the warning color. The battery above is there.
- Two parts away, it has the danger color.

Color alone doesn't reach everyone. If the state matters, say it in words beside the meter.

## Change the width

Set `--vera-meter-width` in your CSS. It is 10em without it.

## Show how far a task is

A meter shows an amount that can go up and down. For work that moves toward its end, use [progress](/docs/components/progress).

## Style it before the script runs

On a page that your server sends, load the package's `meter.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
