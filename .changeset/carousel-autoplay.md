---
'@vera-components/carousel': patch
---

`autoplay` (or `autoplay="8000"`, in milliseconds) on `<vera-carousel>` turns the page by itself, once there is a `<button type="button" data-vera-part="pause" hidden>` of yours in it. It waits under the pointer, with the focus inside, on a hidden page and out of sight, stops for good when the user turns a page or presses pause, and does not play under reduced motion. `carouselchange` has the reason `autoplay` for it.
