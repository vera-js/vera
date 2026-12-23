---
title: Carousel
entry-id: verbcarous
entry-type: component
status: published
summary: A list of slides that people swipe, scroll or move with buttons.
package: carousel
---
## Write it

Put your own list inside `<vera-carousel>`. Each `<li>` is a slide.

```html
<vera-carousel aria-label="Rooms">
  <ul><li>Garden room</li><li>Sea room</li><li>Attic</li></ul>
  <button type="button" data-vera-part="previous" hidden>Previous</button>
  <button type="button" data-vera-part="next" hidden>Next</button>
  <div data-vera-part="pages"></div>
</vera-carousel>
```

- `aria-label` says what the slides are.
- Write the two buttons `hidden`. They show when the script runs and there is more than one page.
- The empty `pages` box gets a dot for each page. Leave it out if you don't want dots.
- With no script, people get your plain list.

## Show several slides at once

`--vera-carousel-slide` is how wide a slide is, and `--vera-carousel-gap` is the space between two. Here two and a half slides show.

```html
<vera-carousel aria-label="Rooms" style="--vera-carousel-slide:40%;--vera-carousel-gap:8px">…</vera-carousel>
```

A page is then one screen of slides, not one slide.

## Go around at the end

At the last page, the next button does nothing. With `rewind`, it goes back to the start.

## Know which page shows

`carouselchange` comes once the scroll has stopped on another page. Pages count from 0.

```js
carousel.addEventListener('carouselchange', ({ detail }) => {
  console.log(detail.index, detail.pages, detail.reason);
});
```

`reason` is `button`, `scroll` or `script`. To move it from your code, call `carousel.goTo(2)`.

## Change the words

Each dot is named "Page 2 of 4", and a screen reader says the same after a move. `page-label="Screen {n} of {count}"` changes that.

## Know what it can't do

- It doesn't play by itself, loop without an end, or move when a mouse drags it.
- When one slide shows at a time, Tab can't reach links in the others. The buttons bring those slides into view.
