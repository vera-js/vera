# @vera-components/progress

`<vera-progress>`: your own `<progress>`, drawn as a bar or a ring. Yours stays the accessible control, so a screen
reader gets its role, value and busy state from the platform, and it works before the script runs.

<!-- recipe -->
```js
import '@vera-components/progress';

document.body.innerHTML = `
  <vera-progress done-label="Upload complete">
    <label for="upload">Upload</label> <span data-vera-part="value"></span>
    <progress id="upload" value="0" max="100"></progress>
  </vera-progress>`;
document.querySelector('#upload').value = 38;
```

## Your bar, required

There is no default render: a bar the script made would be no bar before the script runs. Write the `<progress>` inside
the element, anywhere, and name it with a `<label>` or `aria-label`. In development a host with none warns
`progress-no-control`, and one with no name `progress-no-name`. The element writes only marks onto it
(`data-vera-progress`, `data-vera-variant`, `data-vera-shape`, the host's `data-vera-look`, and a ring's angle as a
private custom property in its `style`) and takes them off when it leaves.

**A plain bar alone needs only CSS.** This is an element because a ring's angle, the value text and the one announcement
need script.

## Following the value

Write `value` and `max` as you would on any `<progress>`, as attributes or as properties: the platform reflects the
properties into the attributes, so one observer hears both and nothing polls. The look and the text follow in the
microtask after the write, before the page can paint. Read in the same task, the text is still the old one, after a
`flush()` too.

No `value` attribute is indeterminate. `progress.value = null` is `0`, not indeterminate: call
`removeAttribute('value')`.

## The value text

Write `<span data-vera-part="value"></span>` where you want it. Its text is the element's to fill: a whole percentage,
rounded down (99.7% is never "100%"), or with `unit="megabyte"` the value in that unit (any unit `Intl.NumberFormat`
knows; another warns `progress-bad-unit` and gives a plain number). The language is the nearest `lang`, through shadow
roots, else the reader's browser's; a `lang` changed above the element is followed at the next value. It is empty while
indeterminate.

Keep it out of a live region (`aria-live`, `role="status"`, `<output>`), which would speak every change; development
warns `progress-live-value`. The text is written into the text node that is there, so one a framework holds stays live; a value
part that holds elements is yours and left as written, which development warns as `progress-value-markup`. Keep it out of the `<label>` too, where it would be part of the bar's name. The bar itself
reports its own value and max to a screen reader, whatever the `unit`; write `aria-valuetext` on it if yours needs other
words.

## Announcing the end

Nothing is announced unless you write `done-label`. Then it is said once, through the document's one polite region
(`@verajs/hooks/announce`), when a bar seen incomplete reaches its `max`, a bar removed in that same task included. Never
a tick, never a bar that was served full, and never twice for one `<progress>`: a new run that should speak takes a new
`<progress>`.

## The look

| Attribute | Values |
| --- | --- |
| `shape` | `circle` is a ring; absent, a bar |
| `variant` | `brand` (default), `neutral`, `danger` (striped as well as colored; say what failed in text) |
| `scale` | `sm`, `md` (default), `lg` |
| `buffer` | how much is ready ahead of the value, in the bar's units (`buffer="70"` with `max="100"`): a lighter fill behind it. A bar only; not announced, so say it in text if it matters |

The bar fills its container; set a `width` on the `<progress>` for less. `--vera-progress-size` is the bar's thickness
or the ring's diameter. The colors are the shared tokens: `--vera-accent`, `--vera-fg`, `--vera-danger`,
`--vera-border` (the track), `--vera-border-control` (the bar's edge), `--vera-surface` (the stripes). In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.

Busy is a sliding segment or a turning ring. Under reduced motion it is a segment in the middle, or a ring in three
parts, pulsing slowly: still busy, and unlike any value. The slide moves a background, which the engine repaints; the
ring's turn and the pulse move a transform and an opacity. Forced colors keep both in system colors.

`data-vera-look="none"` on the element or the bar leaves the engine's own bar. Before the script runs, and in server
markup, the bar is the engine's own too, so its width changes when the element is defined unless you set one.

**With no look of ours.** `import '@vera-components/progress/structure'` in place of `@vera-components/progress` registers the same element with the value text, the announcement when it is done, and a ring's angle as `--_vera-progress-at`, which is the look's own and may change, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/progress/progress.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** nothing at first: it is the browser's own bar. `shape="circle"` is a bar too then. To draw your own, `appearance: none` on the `<progress>`, and its value by `::-webkit-progress-value` and `::-moz-progress-bar`, each in a rule of its own. Tell `:indeterminate` from a value by shape or motion, keep an edge along the whole length, and use system colors under forced colors, since a background is not drawn.

## Your own tag

`@vera-components/progress/element` registers nothing at import: `defineAs(tag)` registers the element under a tag of
your own and returns its class.
