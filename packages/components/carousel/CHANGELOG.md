# @vera-components/carousel

## 0.1.1

### Patch Changes

- d65aac2: `autoplay` (or `autoplay="8000"`, in milliseconds) on `<vera-carousel>` turns the page by itself, once there is a `<button type="button" data-vera-part="pause" hidden>` of yours in it. It waits under the pointer, with the focus inside, on a hidden page and out of sight, stops for good when the user turns a page or presses pause, and does not play under reduced motion. `carouselchange` has the reason `autoplay` for it.
- 5f63406: A little smaller, with nothing changed in how they work.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
