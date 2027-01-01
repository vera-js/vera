# @vera-components/lightbox

`<vera-lightbox>`: your own links to images, opened full screen in a modal dialog, with the browser's own swipe between them,
pinch and keys to zoom.

<!-- recipe -->
```js
import '@vera-components/lightbox';

document.body.innerHTML = `
  <vera-lightbox>
    <a href="harbor.jpg"><img src="harbor-small.jpg" alt="The harbor at dawn" width="300" height="200"></a>
    <a href="boat.jpg"><img src="boat-small.jpg" alt="A boat at the quay" width="300" height="200"></a>
  </vera-lightbox>`;
```

With no script each link opens its image, a new tab works, and the page prints.

- **The images** are the element's links (`<a href>`), in order; an image's text is its thumbnail's `alt`, else the link's text.
  A plain click opens the viewer on it. A click with Ctrl, Cmd, Shift or Alt, a middle click, and one the page canceled are the
  browser's.
- **The viewer** is a native modal `<dialog>`, made at the first opening: the rest of the page is inert while it is open, and Escape
  closes it. It opens with the focus on its close button. Closing gives focus to the link of the image last seen, scrolled into view. A page that closes it and opens it again
  at once (`dialog.close()`, then `open(n)`) gets the new opening whole: the close is told a task later, and by then it is open again.
- **Moving between images** is the browser's own swipe and snap, with its fling, and the previous and next buttons, the arrow keys
  (right to left too), Home and End. A press while the list still slides goes on from the image it is sliding to, so three quick
  presses are three images; a finger or the wheel on the list takes over from there. The count ("2 of 5") turns as the list passes halfway, not once the snap has ended; once it
  has settled, the image is said and `lightboxchange` fires, once, with the image it rests on and not the ones it passed.
- **Zoom:** pinch, double tap, Ctrl with the wheel or a trackpad's pinch, `+` and `-`, and the zoom button; the arrow keys move a
  zoomed image. It zooms to the image's own pixels, and at least twice. A pinch never stops a swipe: begun mid-swipe it zooms
  the image moving into frame, and the swipe ends on it.
- **Captions:** a link in a `<figure>` inside the element has its `<figcaption>`, as text, under the image; else the link's
  `title`. The image is described by it (`aria-describedby`), unless it says what the `alt` says.
- **Only the image shown and its neighbors load.** One that does not load says so, with a link to it and a button to try again.
- **Actions of the page's own** go in the bar from a `<template data-vera-part="actions">` in the element, cloned at the first
  opening (inert in the page, whole in server markup). A click on one fires `lightboxaction`, bubbling, with `detail: { value,
  index, item }` (`value` is its `value` attribute, else its text; `item` the shown image's link); a link's own default runs.
  An `<a data-vera-href="image">` takes the shown image's `href`, so `download` saves it. Being cloned, an action keeps no
  listener of its own: listen on the element. `aria-disabled="true"` turns one off. The element's `index` is the image shown,
  -1 while closed; it is `undefined` until the element is defined and connected, so read it after `customElements.whenDefined`.
- **Words** are attributes, read at each opening: `label` (the viewer's name), `count-text` (`{n}` and `{count}`, in the page's
  numerals), `close-text`, `previous-text`, `next-text`, `zoom-text`, `failed-text`, `failed-link-text`, `retry-text`.
- **The look** is dark whatever the page's scheme: `--vera-lightbox-bg` and `--vera-lightbox-fg`. `data-vera-look="none"` drops the
  colors and the bar's look; the viewer still fills the screen, swipes and zooms, and the bar stands at its foot.
- **With no look of ours.** `import '@vera-components/lightbox/structure'` in place of `@vera-components/lightbox` registers the same element with the full screen, the swipe, the zoom and the keys, and none of the look: the background, the caption's shade and the buttons are yours. Give it your own CSS, directives and motion, or link ours: `@vera-components/lightbox/lightbox.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. A `display` of your own on something the element hides shows it: add `:not([hidden])`. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.
- **What axe says of an open viewer:** `scrollable-region-focusable`, on the list of images: it scrolls, and neither it nor anything in it is a Tab stop, on purpose, since there is nothing in it to press. The arrow keys turn the images from wherever the focus is in the viewer, and the previous and next buttons do too, so a keyboard reaches every one.
- **Not yet:** an event before a change that a page can cancel: a swipe is the browser's own scroll.

**Measured by hand** on a Galaxy S25 Ultra, in an Android WebView (Chromium 158). Chrome for Android itself, Safari on iOS and iPadOS,
and Firefox for Android are not measured yet.

## As one file you can edit

`@vera-components/lightbox/kit` is `<vera-lightbox>` as one readable file, `kit/vera-lightbox.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/lightbox/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/lightbox/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-lightbox>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/lightbox/behavior` and `@vera-components/lightbox/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/lightbox` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
