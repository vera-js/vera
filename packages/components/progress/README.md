# @vera-components/progress

Your own `<progress>`, drawn as a bar or a ring by a mark on it, with no element around it. It stays the accessible control, so a screen reader gets its role, value
and busy state from the platform, and it works before the script runs. The tag, `<vera-progress>`, does the same around your `<progress>`.

<!-- recipe -->
```js
import '@vera-components/progress/plain';

document.body.innerHTML = `
  <label for="upload">Upload</label> <span id="upload-value"></span>
  <progress id="upload" value="0" max="100" data-vera-progress data-vera-value-in="upload-value" data-vera-done="Upload complete"></progress>`;
document.querySelector('#upload').value = 38;
```

## On your own `<progress>`

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/progress/dist/vera-progress.css" />`, or import `@vera-components/progress/progress.css`
with a bundler. A bar needs nothing else. The import is for a ring, a buffer, a value text and a word at the end, and for the development checks. It needs no core.

| `<vera-progress>` | On your own `<progress>` |
| --- | --- |
| the look, `scale="sm"` | `data-vera-progress`, `data-vera-progress="sm"`, and `progress.css` |
| `variant`, `shape="circle"`, `buffer`, `unit` | `data-vera-variant`, `data-vera-shape`, `data-vera-buffer`, `data-vera-unit`: the same words |
| a `data-vera-part="value"` inside | `data-vera-value-in="its-id"` on the `<progress>`, and the text anywhere in the same root |
| `done-label` | `data-vera-done` |
| `data-vera-look="none"` | the same, on the `<progress>` |
| the name and the value text checked in development | the same, and a mark on something that is no `<progress>`, or an id nothing has, is named |
| works in any shadow root | link `progress.css` in it, and call `adopt(root)` from the same import, once for each root |

A bar is heard by the start of an animation of nothing in `progress.css`, a frame after it is added; one that stands in the page at the import is drawn at once. An `animation` of your
own on it, or `animation: none !important`, takes that away. From then on its value is followed as below.

## The tag, `<vera-progress>`

What follows is of the tag. What it says of following a value, of the value text, of the end and of the look holds for a marked `<progress>` too.

### Your bar, required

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

## As one file you can edit

`@vera-components/progress/kit` is `<vera-progress>` as one readable file, `kit/vera-progress.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/progress/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/progress/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-progress>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/progress/behavior` and `@vera-components/progress/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/progress` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
