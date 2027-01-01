# @vera-components/alert

A message that sits in the page: your own heading, text and buttons in an element of yours, by a mark on it. For a message that comes and goes by itself, use
`@vera-components/toast`. The tag, `<vera-alert>`, does the same around them.

<!-- recipe -->
```js
import '@vera-components/alert/plain';

document.body.innerHTML = `
  <div data-vera-alert data-vera-variant="warning">
    <h3>Storage almost full</h3>
    <p>2% left. <a href="/plans">See plans</a></p>
    <button type="button" data-vera-part="close" aria-label="Dismiss">×</button>
  </div>`;
```

## On your own element

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/alert/dist/vera-alert.css" />`, or import `@vera-components/alert/alert.css` with a bundler. The
import does the rest, and needs no core.

| `<vera-alert>` | On your own element |
| --- | --- |
| the look, `variant`, `variant-label` | `data-vera-alert`, `data-vera-variant`, `data-vera-variant-label`: the same words, and `alert.css` |
| `announce` | `data-vera-say` |
| `data-vera-look="none"`, `data-vera-motion="none"` | the same |
| `beforealertclose`, `alertclose` | the same, on your element |
| the severity said, a group named by its title, a cancelable dismissal, focus moved on | the same |
| the close button's name and the severity's language checked in development | the same |
| works in any shadow root | link `alert.css` in it, and call `adopt(root)` from the same import, once for each root |

One that stands in the page at the import was served with it. One that is added later is heard a frame after it, by the start of an animation of nothing in `alert.css`: an `animation`
of your own on it, or `animation: none !important`, takes its words and its close away.

## The tag, `<vera-alert>`

What follows is of the tag. What it says of the severity, of speaking, of dismissing and of motion holds for a marked element too.

- **Severity is a word as well as a color.** `variant` is `info`, `success`, `warning` or `danger` (without one it is `neutral`, and no word is said), said as "Information:",
  "Success:", "Warning:" or "Error:" before the title. `variant-label` gives your own word or your page's language, with a
  colon after it unless it ends in punctuation of its own; empty says none. The word is never shown, never copied, and adds no node to your markup.
- **Served with the page, it says nothing**; a screen reader meets it in its place. **Added later**, or shown again by
  removing `hidden`, it is said once, politely, through `@verajs/hooks/announce`. `announce="none"`, `"polite"` or
  `"assertive"` decides instead. The box itself is never a live region.
- **Limits:** an alert added by script to a page that only then loads this package counts as served: give it
  `announce="polite"`. A framework that renders its whole first page after this package loaded counts as adding: give
  those alerts `announce="none"`.
- **Named by its title** (the first heading, or `data-vera-part="title"`) as a `group`, never a landmark.
- **Dismissing:** a press on `data-vera-part="close"` fires `beforealertclose` (cancelable), goes out
  (below), then hides the alert and fires `alertclose`. The alert is hidden, never removed: remove yours there.
- **Focus**, if it was inside, moves to the next focusable element in the same document or shadow root, else the one
  before, without scrolling. With none it falls to the page, as it does for any hidden element.
- **Motion:** an alert added after the page, or shown again by removing `hidden`, comes in with a short slide; one served
  with the page is already in place and does not move. Closed, it goes out toward its inline end and gives back its height,
  so what follows moves up, then it is `hidden` and `alertclose` fires, the motion's length after the press (about .4s).
  An app that acts at the press itself listens for `beforealertclose`, which fires at once. `--vera-alert-duration` (.2s), `--vera-alert-easing`
  (ease) and `--vera-alert-distance` (its own width; negative goes the other way) tune it. Under reduced motion it changes at once, and so does an alert with `data-vera-motion="none"` on it or on any
  ancestor in its own tree (once on `<body>` for the page; a shadow root stops it, as it stops any selector), which keeps its look and drops only the motion: it then costs what it would with no motion at all.
- **Presets of your own:** any other `variant` is yours, colored by one rule setting `--vera-alert-accent`:
  `vera-alert[variant="brand"]{--vera-alert-accent:rebeccapurple}`. Give it a `variant-label` too: a variant of yours has no
  word of its own, and color is never the only sign.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look.

## As one file you can edit

`@vera-components/alert/kit` is `<vera-alert>` as one readable file, `kit/vera-alert.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/alert/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/alert/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-alert>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/alert/behavior` and `@vera-components/alert/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/alert` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
