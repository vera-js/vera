# @vera-components/range

`<vera-range>`: your own `<input type="range">`, drawn with a fill, ticks and a value text. Yours stays the control and
the form field, so keys, touch, submit, reset and what a screen reader adjusts are the platform's, and it works before
the script runs. One thumb; two are not built yet. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/range';

wire([renderer]);
document.body.innerHTML = `
  <vera-range unit="percent">
    <label for="volume">Volume</label> <span data-vera-part="value"></span>
    <input id="volume" name="volume" type="range" value="40">
  </vera-range>`;
const volume = document.querySelector('#volume');
volume.value = 65;
volume.dispatchEvent(new Event('input'));
```

## Your slider, required

There is no default render: a slider the script made would be no slider before the script runs. Write the `<input
type="range">` inside the element, anywhere but in another custom element (it is that element's), and name it with a `<label>` or `aria-label`. In development a host with
none warns `range-no-control`, one with no name `range-no-name`, and one with a second slider `range-one-input` (only the
first is served).

`min`, `max`, `step` and `value` are never written. What is written onto your input: marks (`data-vera-range`,
`data-vera-variant`, `data-vera-orientation`, the host's `data-vera-look`), private custom properties in its `style`, and
`aria-valuetext` when you ask for a unit. All of it comes off when the element leaves.

## Following the value

The fill, the value text and `aria-valuetext` are read together, at:

| What happened | When it shows |
| --- | --- |
| The user moved it (`input`, `change`) | in the event |
| `value`, `min`, `max`, `step` or `list` written as an attribute, or the input or its options swapped | in the microtask after, before paint |
| A form reset | a task later, when the form has put the value back |
| The page shown: loaded, reloaded or restored | at `pageshow` |
| Focus arrived on it | at `focusin` |
| **A script wrote `input.value = 65`** | **not by itself** |

The last one is the platform's: an input's `value` property is not reflected into an attribute and fires no event, and
this element does not replace the property on your node. Say it: `input.dispatchEvent(new Event('input'))` after the
write. It need not bubble, so your own delegated listeners are not called. Until then the thumb is right and the fill,
the text and the spoken text are the old value's.

A `<datalist>` outside the element is read with the input, and its own later changes are not followed.

## The value text and the unit

Write `<span data-vera-part="value"></span>` where you want it. Its text is the element's to fill: the value as a number,
or with `unit="degree"` in that unit (any unit `Intl.NumberFormat` knows; another warns `range-bad-unit` and gives a plain
number). The language is the nearest `lang`, through shadow roots, else the reader's browser's; a `lang` changed above
the element is followed at the next value.

With a unit, the same text is written as the input's `aria-valuetext`, so what is read and what is seen agree. One you
wrote yourself is left as yours. With no unit the screen reader has the native value, and nothing is written.

Keep the text out of a live region (`aria-live`, `role="status"`, or an `<output>` without `aria-live="off"`): the slider
already says each step, and development warns `range-live-value`. Keep it out of the `<label>` too, where it would be part
of the slider's name (`range-value-in-label`).

Keep only text inside it: elements there are replaced at the first value written (`range-value-markup`), so the value
shown is never an old one, even after a page translator has wrapped it.

## The look

| Attribute | Values |
| --- | --- |
| `variant` | `brand` (default), `neutral` |
| `scale` | `sm`, `md` (default), `lg` |
| `orientation` | `vertical` is upright, and up is more; absent, across |
| `origin` | a number on the slider's scale where the fill starts, such as `0` on -50 to 50; absent, `min` |

Ticks are the `<option>`s of the input's own `<datalist>` (`list="…"`): one per option that is a number on the scale. Their
labels are not shown: the ticks are one gradient on the input, with no element per tick to hold a word. For a few named
stops (Low, High), write them in your own markup under the slider.

**Not served: a value bubble that follows the thumb** (Shoelace's tooltip, MUI's value label). The value part stays where
you write it. Under a finger a bubble over the thumb is hidden by the finger itself, and the thumb's place is held in
private properties that may change. A value part beside the slider shows the same text and is never covered.

The slider fills its container; a vertical one is `10em` tall. Set `inline-size` on the input for another length, which
is its length either way. `--vera-range-size` is the thumb's diameter, and the track is three tenths of it. The colors are
the shared tokens: `--vera-accent`, `--vera-fg`, `--vera-border` (the track), `--vera-border-control` (its edge and the
ticks), `--vera-surface` (the thumb), `--vera-focus`. Every selector is zero specificity (a pseudo-element's rule weighs
that pseudo-element), so any rule of yours wins. Nothing is animated. Forced colors keep it in system colors.

`data-vera-look="none"` on the element or the input leaves the engine's own slider. Before the script runs, and in server
markup, the slider is the engine's own too, so its width changes when the element is defined unless you set one.

`readonly` and `required` do not apply to a range in HTML, and this element does not add them.

## Your own tag

`@vera-components/range/element` registers nothing at import: `defineAs(tag)` registers the element under a tag of
your own and returns its class.
