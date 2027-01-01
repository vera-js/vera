# @vera-components/range

Your own `<input type="range">`, drawn with a fill, ticks and a value text, by marks on it. Yours stays the control and the form field, so keys, touch, submit, reset and what a screen reader
adjusts are the platform's, and it works before the script runs. One thumb, or two on one track. The tag, `<vera-range>`, does the same around it.

<!-- recipe -->
```js
import '@vera-components/range/plain';

document.body.innerHTML = `
  <label for="volume">Volume</label> <span id="shown"></span>
  <input id="volume" name="volume" type="range" value="40" data-vera-range data-vera-unit="percent" data-vera-value-in="shown">`;
const volume = document.querySelector('#volume');
volume.value = 65;
volume.dispatchEvent(new Event('input'));
```

## On your own input

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/range/dist/vera-range.css" />`, or import `@vera-components/range/range.css` with a bundler. The import
keeps the fill, the ticks and the text true, and needs no core.

| `<vera-range>` | On your own input |
| --- | --- |
| `scale` | the value of the mark: `data-vera-range="sm"`, `"lg"` |
| `variant`, `orientation`, `origin`, `unit` | `data-vera-variant`, `data-vera-orientation`, `data-vera-origin`, `data-vera-unit` |
| `data-vera-part="value"` | `data-vera-value-in`, with the id of the element whose text is kept |
| two sliders in the tag | two marked ones in an element of yours with `data-vera-range-pair`, which has the unit, the value text's id and, upright, the orientation too |
| `data-vera-look="none"` | the same, on the input |
| what is written wrong is named in development | the same, and a mark on another element, or an id nothing has |
| works in any shadow root | link `range.css` in it, and call `adopt(root)` from the same import, once for each root |

```html
<fieldset data-vera-range-pair data-vera-value-in="price">
  <legend>Price</legend> <span id="price"></span>
  <input type="range" name="from" aria-label="Lowest price" min="0" max="500" value="80" data-vera-range>
  <input type="range" name="to" aria-label="Highest price" min="0" max="500" value="300" data-vera-range>
</fieldset>
```

One that stands in the page at the import is served at once. One that is added later is heard a frame after it, by the start of an animation of nothing on it, or at once as it is moved; an
`animation` of your own on it, or `animation: none !important`, takes the first away. A change of the `<datalist>` itself is read at the next change of an attribute of the slider.

## The tag, `<vera-range>`

What follows is of the tag. What it says of two thumbs, of following the value, of the unit and of the look holds for marked inputs too.

### Your slider, required

There is no default render: a slider the script made would be no slider before the script runs. Write the `<input
type="range">` inside the element, anywhere but in another custom element (it is that element's), and name it with a `<label>` or `aria-label`. In development a host with
none warns `range-no-control`, one with no name `range-no-name`, and one with a third slider `range-third-input` (only the
first two are served).

`min`, `max` and `step` are never written, and `value` only to keep [two thumbs](#two-thumbs) in order. What is written
onto your input: marks (`data-vera-range`, `data-vera-variant`, `data-vera-orientation`, the host's `data-vera-look`),
private custom properties in its `style`, and `aria-valuetext` when you ask for a unit. All of it comes off when the
element leaves.

### Two thumbs

Write two sliders: the first is the low end, the second the high.

```html
<fieldset>
  <legend>Price</legend>
  <vera-range>
    <span data-vera-part="value"></span>
    <input type="range" name="from" aria-label="Lowest price" min="0" max="500" value="80">
    <input type="range" name="to" aria-label="Highest price" min="0" max="500" value="300">
  </vera-range>
</fieldset>
```

- Before the script runs they are two working sliders, one after the other. Then the second is laid over the first: one
  track, with the fill between the thumbs. Neither is moved in the page, so each keeps its label, its name in the form
  and its place in the Tab order. The focus ring is on the thumb the keys move.
- A press on the track moves the thumb nearer to it. Two thumbs on one value each have the side they can move toward; at
  an end of the track, only one can move, and it has the whole track. A disabled one keeps its half: a press there does
  nothing.
- **Neither passes the other.** Moved past it, by pointer, by key or by a script that dispatches `input`, a thumb stops at the
  other's value. That is written in the `input` (or `change`) event, in a capture listener on `<vera-range>`: listeners on
  the input, and any above that hear it bubble, read the value it stopped at. Only a capture listener above the element
  runs earlier and can read the value past it. A thumb held against the other fires `input` with the same value.
- **Values in the wrong order trade places**, in silence: the page was served with 300 before 80, a reset put that back, or
  a limit moved. A script that moves both writes both, then dispatches one `input`.
- Give both the same `min` and `max`. Different ones are not supported, and development warns `range-two-scales`. `step` may
  differ: each stops at its own last step before the other.
- The value part shows both, as the language writes a range (`Intl.NumberFormat`'s `formatRange`): "80–300", or "20–80%"
  with a unit, and one number when they are equal. Each input's `aria-valuetext` is its own value.
- A screen reader is told each slider's own `min` and `max`, and the value it stopped at. The other thumb is not said as a
  limit: for a native slider the limits are `min` and `max`, [ARIA in HTML](https://www.w3.org/TR/html-aria/) says not to write `aria-valuemin` or
  `aria-valuemax` on one, and `min` and `max` are yours. So name the two for what they are ("Lowest price", "Highest price").
- The ticks are one `<datalist>`'s, the first input's or else the second's. `origin` does nothing.
- The element is a positioned block then (`display: block`, upright `inline-block`), and the second slider is placed on the
  first with CSS anchor positioning. A browser without it shows two sliders, one after the other, as `data-vera-look="none"`
  does; they still stop at each other. Give no `position` to an element around only one of the inputs, or the second
  cannot find the first.

### Following the value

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

### The value text and the unit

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

### The look

| Attribute | Values |
| --- | --- |
| `variant` | `brand` (default), `neutral` |
| `scale` | `sm`, `md` (default), `lg` |
| `orientation` | `vertical` is upright, and up is more; absent, across |
| `origin` | a number on the slider's scale where the fill starts, such as `0` on -50 to 50; absent, `min`; not with two thumbs |

Ticks are the `<option>`s of the input's own `<datalist>` (`list="…"`): one per option that is a number on the scale. Their
labels are not shown: the ticks are one gradient on the input, with no element per tick to hold a word. For a few named
stops (Low, High), write them in your own markup under the slider.

**Not served: a value bubble that follows the thumb** (Shoelace's tooltip, MUI's value label). The value part stays where
you write it. Under a finger a bubble over the thumb is hidden by the finger itself, and the thumb's place is held in
private properties that may change. A value part beside the slider shows the same text and is never covered.

The slider fills its container; a vertical one is `10em` tall. Set `inline-size` on the input for another length, which
is its length either way. `--vera-range-size` is the thumb's diameter, and the track is three tenths of it. The colors are
the shared tokens: `--vera-accent`, `--vera-fg`, `--vera-border` (the track), `--vera-border-control` (its edge and the
ticks), `--vera-surface` (the thumb), `--vera-focus`. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. Nothing is animated. Forced colors keep it in system colors.

`data-vera-look="none"` on the element or the input leaves the engine's own slider. Before the script runs, and in server
markup, the slider is the engine's own too, so its width changes when the element is defined unless you set one.

`readonly` and `required` do not apply to a range in HTML, and this element does not add them.

### Your own tag

`@vera-components/range/element` registers nothing at import: `defineAs(tag)` registers the element under a tag of
your own and returns its class.

## As one file you can edit

`@vera-components/range/kit` is `<vera-range>` as one readable file, `kit/vera-range.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/range/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/range/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-range>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/range/behavior` and `@vera-components/range/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/range` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
