# @vera-components/lightbox

`<vera-lightbox>`: your own links to pictures, opened full screen in a modal dialog, with the browser's own swipe between them,
pinch and keys to zoom. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/lightbox';

wire([renderer]);
document.body.innerHTML = `
  <vera-lightbox>
    <a href="harbor.jpg"><img src="harbor-small.jpg" alt="The harbor at dawn" width="300" height="200"></a>
    <a href="boat.jpg"><img src="boat-small.jpg" alt="A boat at the quay" width="300" height="200"></a>
  </vera-lightbox>`;
```

With no script each link opens its picture, a new tab works, and the page prints.

- **The pictures** are the element's links (`<a href>`), in order; a picture's text is its thumbnail's `alt`, else the link's text.
  A plain click opens the viewer on it. A click with Ctrl, Cmd, Shift or Alt, a middle click, and one the page canceled are the
  browser's.
- **The viewer** is a native modal `<dialog>`, made at the first opening: the rest of the page is inert while it is open, and Escape
  closes it. Closing gives focus to the link of the picture last seen, scrolled into view. A page that closes it and opens it again
  at once (`dialog.close()`, then `open(n)`) gets the new opening whole: the close is told a task later, and by then it is open again.
- **Moving between pictures** is the browser's own swipe and snap, with its fling, and the previous and next buttons, the arrow keys
  (right to left too), Home and End. The count ("2 of 5") turns as the list passes halfway, not once the snap has ended; once it
  has settled, the picture is said and `lightboxchange` fires.
- **Zoom:** pinch, double tap, Ctrl with the wheel or a trackpad's pinch, `+` and `-`, and the zoom button; the arrow keys move a
  zoomed picture. It zooms to the picture's own pixels, and at least twice. A pinch never stops a swipe: begun mid-swipe it zooms
  the picture moving into frame, and the swipe ends on it.
- **Captions:** a link in a `<figure>` inside the element has its `<figcaption>`, as text, under the picture; else the link's
  `title`. The picture is described by it (`aria-describedby`), unless it says what the `alt` says.
- **Only the picture shown and its neighbors load.** One that does not load says so, with a link to it and a button to try again.
- **Actions of the page's own** go in the bar from a `<template data-vera-part="actions">` in the element, cloned at the first
  opening (inert in the page, whole in server markup). A click on one fires `lightboxaction`, bubbling, with `detail: { value,
  index, item }` (`value` is its `value` attribute, else its text; `item` the shown picture's link); a link's own default runs.
  An `<a data-vera-href="picture">` takes the shown picture's `href`, so `download` saves it. Being cloned, an action keeps no
  listener of its own: listen on the element. `aria-disabled="true"` turns one off. The element's `index` is the picture shown,
  -1 while closed; it is `undefined` until the element is defined and connected, so read it after `customElements.whenDefined`.
- **Words** are attributes, read at each opening: `label` (the viewer's name), `count-text` (`{n}` and `{count}`, in the page's
  numerals), `close-text`, `previous-text`, `next-text`, `zoom-text`, `failed-text`, `failed-link-text`, `retry-text`.
- **The look** is dark whatever the page's scheme: `--vera-lightbox-bg` and `--vera-lightbox-fg`. `data-vera-look="none"` drops the
  colors and the bar's look; the viewer still fills the screen, swipes and zooms.
- **Not yet:** an event before a change that a page can cancel: a swipe is the browser's own scroll.

**Measured by hand** on a Galaxy S25 Ultra, in an Android WebView (Chromium 158). Chrome for Android itself, Safari on iOS and iPadOS,
and Firefox for Android are not measured yet.
