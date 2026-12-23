---
title: Lightbox
entry-id: verblightb
entry-type: component
status: published
summary: Opens your pictures full screen, to swipe through and zoom.
package: lightbox
---
## Write it

Put links to your large pictures inside `<vera-lightbox>`, each around its small one.

```html
<vera-lightbox>
  <a href="harbor.jpg"><img src="harbor-small.jpg" alt="The harbor at dawn" width="300" height="200"></a>
  <a href="boat.jpg"><img src="boat-small.jpg" alt="A boat at the quay" width="300" height="200"></a>
</vera-lightbox>
```

- A press on a link opens its picture over the page. With no script, the link goes to the picture.
- The `alt` of the small picture names the large one too.
- Every link inside is taken as a picture, so keep other links outside.

## Know how people move

- Swipe, press the buttons, or use the arrow keys, Home and End.
- Zoom with two fingers, a double tap, the button, or `+` and `-`.
- Escape closes it. The focus goes to the link of the picture last seen.

## Add captions

Put a link in a `<figure>`, and its `<figcaption>` shows under the picture. Only its text is used.

```html
<figure>
  <a href="harbor.jpg"><img src="harbor-small.jpg" alt="The harbor at dawn" width="300" height="200"></a>
  <figcaption>The first frame, wide</figcaption>
</figure>
```

## Add a button of your own

Write it in a `<template>` directly inside the element. This one downloads the picture that shows.

```html
<template data-vera-part="actions"><a data-vera-href="picture" download>Download</a></template>
```

A press sends `lightboxaction` from the element, with `value`, `index` and `item` in `detail`. Listen there: a listener on the button itself is lost.

## Use it from your code

`open(2)` opens the third picture. `index` is the one that shows, and -1 while it is closed. `lightboxchange` comes when another picture has settled.

```js
lightbox.addEventListener('lightboxchange', ({ detail }) => {
  console.log(detail.index, detail.count);
});
```

## Change the words

Set `label`, `count-text`, `close-text`, `previous-text`, `next-text` and `zoom-text` before the first opening.
