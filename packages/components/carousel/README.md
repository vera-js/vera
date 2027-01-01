# @vera-components/carousel

`<vera-carousel>`: your own list of slides, scrolled and snapped by the browser, with your own buttons. Nothing is cloned or moved.

<!-- recipe -->
```js
import '@vera-components/carousel';

document.body.innerHTML = `
  <vera-carousel aria-label="Rooms">
    <ul><li>Garden room</li><li>Sea room</li><li>Attic</li></ul>
    <button type="button" data-vera-part="previous" hidden>Previous</button>
    <button type="button" data-vera-part="next" hidden>Next</button>
    <div data-vera-part="pages"></div>
  </vera-carousel>`;
```

With no script it is a plain list and the buttons stay hidden.

- **The slides** are the children of the first `<ul>` or `<ol>` that is a child of the element, or of your `data-vera-part="slides"`.
  Touch, the trackpad, and Tab to a link in a slide move it, as they move any scroller.
- **How wide:** `--vera-carousel-slide` (`100%` without it; `40%` shows two and a half) and `--vera-carousel-gap`.
- **Pages** are the places it can stop: each starts at the first slide the one before did not show whole. They are worked out again when
  the size or the slides change.
- **The buttons** are yours, with your words or icon and a name. At an end one is `aria-disabled` and keeps focus. `rewind` makes next go
  to the start from the end, and previous to the end from the start. Both are hidden when there is one page.
- **`data-vera-part="pages"`**, an empty box of yours, gets a button for each page, named "Page 2 of 4", the current one with
  `aria-current="true"`. `page-label="Screen {n} of {count}"` gives your own words, with the numbers in the page's numerals, and
  `page-label-one`, `page-label-few`… a language's plural forms of `{count}`. They are buttons, not tabs. The current one follows the scroll
  as it moves, a frame at a time, and a press's is its page at once; the change is still told once, at rest.
- **`goTo(index)`** scrolls to a page, from 0.
- **`carouselchange`** bubbles once the scroll has been still for 150 ms on another page: `detail` is `{ index, pages, reason }`, `reason`
  `button`, `scroll`, `script` or `autoplay`. A scroll of the user's that stalls for longer is taken as ended, and the rest of it is another change; one by a button or `goTo` is waited for, about a second. A change of size or of the slides fires nothing by itself; a press or a scroll of the user's that is under way is still told, and so is a scroll that starts together with one that leaves the slide shown where it was (a slide put at the end). One that starts together with a change that moves that slide (a slide put before it, a new width) is not.
- **Said to a screen reader:** the page's name, once, after a button or the user's own scroll. A page `autoplay` turns is not said.
- **One slide at a time:** the others are `inert` once the scroll is still, never one that holds focus. With several in view none
  is: focus brings a slide into sight. Whether the browser's find reaches an inert slide was not tested.
- **A hidden slide** is none of the pages, and while there is one nothing is made inert.
- **By keyboard:** the buttons move it, and so does Tab to a link or a field in a slide. The list itself is not made a Tab stop: an engine
  that makes none of its own reaches a list of plain slides by the buttons only.
- **Reduced motion:** the buttons jump.
- **Right to left** follows the list's direction.
- **Down:** where your CSS snaps the list on y (`scroll-snap-type: y mandatory`, or `block`), the pages go down it. The look is across, so
  write the rest too: the list `flex-direction: column; overflow-y: auto` and a `block-size`, and each slide its own `block-size`.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look of the page dots; the scrolling stays.
- **With no look of ours.** `import '@vera-components/carousel/structure'` in place of `@vera-components/carousel` registers the same element with the scrolling, the snapping and the page dots' buttons, and none of the look. The dots are empty buttons, so they need a size and a mark of yours. Give it your own CSS, directives and motion, or link ours: `@vera-components/carousel/carousel.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. A `display` of your own on something the element hides shows it: add `:not([hidden])`. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.
- **Not in this version:** an endless loop, dragging with a mouse.

## Playing by itself

`autoplay` turns the page every 5 seconds, and `autoplay="8000"` every 8, in milliseconds; 3000 is the least, whatever is written. After the
last page comes the first. Think twice: many readers never see the second slide, and what matters belongs on the page.

```html
<vera-carousel aria-label="Rooms" autoplay="8000">
  <button type="button" data-vera-part="pause" hidden>Pause</button>
  <ul><li>Garden room</li><li>Sea room</li><li>Attic</li></ul>
  <button type="button" data-vera-part="previous" hidden>Previous</button>
  <button type="button" data-vera-part="next" hidden>Next</button>
</vera-carousel>
```

- **Your pause button is needed** (WCAG 2.2.2): without one it does not play, and development says so. Write it before the slides, so that
  the keyboard comes to it first. Its state is `aria-pressed`, true while paused, so its words stay the same: "Pause", not "Play" in turn. For an icon that changes, style
  `[data-vera-part="pause"][aria-pressed="true"]`.
- **It waits** while the pointer is on the carousel or the focus in it, while the page is hidden, and while the slides are out of sight. The page shown then has its whole time again.
- **It stops for good** when the user turns the page, by a button or by a scroll, and when they press pause. Only the pause button starts it again, at once, though the
  pointer and the focus are on it. `goTo` does not stop it.
- **Reduced motion:** it does not play, and the button is hidden, also when the setting changes meanwhile. So it is with one page.
- **A screen reader** hears no page the timer turned. Once it is stopped, or while the focus is in it, a page the user turns to is said as ever.

## As one file you can edit

`@vera-components/carousel/kit` is `<vera-carousel>` as one readable file, `kit/vera-carousel.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/carousel/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/carousel/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-carousel>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/carousel/behavior` and `@vera-components/carousel/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/carousel` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
