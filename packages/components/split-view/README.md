# @vera-components/split-view

`<vera-split-view>`: your own panes side by side or stacked, with a bar between each two that resizes them.

<!-- recipe -->
```js
import '@vera-components/split-view';

document.body.innerHTML = `
  <vera-split-view sizes="240px 1fr 320px" style="block-size: 100vh">
    <nav aria-label="Files" style="min-width: 160px" data-vera-collapsible>Files</nav>
    <div>Editor</div>
    <aside aria-label="Terminal">Terminal</aside>
  </vera-split-view>`;
```

**The panes** are the element's own children, as many as there are. They are never moved or wrapped, so an editor or a terminal lives on in one.
A child with `hidden` is no pane for as long, and its bar goes too. Panels nest.

**`sizes`** has one size for each pane, hidden ones too, and the unit says what happens when the window changes: a pane in `px`, `em`, `rem`, `ch` or a viewport unit (`vw`, `svh`, `vi`; not `vmin` or `vmax`) keeps its size,
and those in `fr` share what is left, after paddings and borders, as `flex: 1` does. With none in `fr` the last open pane takes the rest. In a view too narrow for them the lengths shrink alike, and a drag there keeps what those in `px` show. There is no `%`: for 30% and 70% write `3fr 7fr`.
After a drag the lengths beside the bar are in `px`, and the shares have the same sum as before. Write `sizes` and the panes move; a drag writes it once, at its end.

**Bounds are your CSS:** each pane's `min-width` and `max-width` (or the heights, stacked), in lengths: a bar does not stop at one in percent. Both hold in a window of any size. A pane is a
`border-box`, so its bounds and its size are the whole box's, padding and all.
A bar moves the two panes beside it and stops where either is at a bound.

**Collapsing.** `data-vera-collapsible` on a pane allows it: by Enter on the bar beside it, or by dragging past half its minimum (with none, to its last 12 pixels). Its value is what is left, in `px`, `em` or `rem`, such as
`"48px"`; with none, or any other value, it is nothing. `data-vera-collapsed` on the pane is the state, yours to write too, so a button of your own toggles it. A pane with nothing left is out of reach of
Tab and of screen readers, and where the browser has `hidden="until-found"` find-in-page opens it. It comes back at the size it had.
A terminal or an editor in it measures itself again by the event or by a `ResizeObserver`.

**Keys on a bar:** the arrows move it 10 pixels, with Shift 50, following the writing direction (a resizer's `data-vera-step-sizes` is not read here). Home and End go as far as the bounds let it. Enter brings back a collapsed pane beside the bar, else collapses
the one before it, or after it where only that one may; with Shift it asks the one after it first. The last open pane stays open.
In a drag, Escape puts it back. A double click gives back the `sizes` the view was served with, and opens a collapsed pane beside the bar.

**`snap="25% 50% repeat(100px)"`** holds a dragged bar at those places, counted as `sizes` counts, from the view's start and in the panes alone: `240px` is a first pane of 240, and 50% is even panes; within `snap-threshold` pixels (12).

**`splitviewresize`** fires on the element and bubbles, once for each change made by hand or by find-in-page: `{ sizes, collapsed, pane, reason }`. `pane` is the one before the bar and `reason` is
`pointer`, `keyboard` or `find`. Store `sizes` and `collapsed`, and serve them in the markup.

**`splitviewresizing`** fires while a bar is dragged, for what you draw by the sizes (a canvas, a chart, a preview): at most once a frame, before it is painted, and only when
the sizes changed since the last one. Its detail is the one `splitviewresize` would have if the bar were let go there. Listen to both: a release sends `splitviewresize` last, with the final sizes, and no
`splitviewresizing` after it. A drag that ends where it began, by Escape or by hand, sends no `splitviewresize`, but one last `splitviewresizing` with the sizes it went back to, if you were told of others.
Keys, a double click and find-in-page send only `splitviewresize`: each is a finished change.
Do not write `sizes` in it: the drag does at its end, and Escape goes back to what the attribute says. What you change in the panes is taken in at the end of the drag; taking its bar out ends the drag, with no event.

**The bars** are the APG's window splitter: `role="separator"`, the share of the pane before it as `aria-valuenow`, and a name: that pane's own label or first heading, else `divider-label`,
else "Resize". Write your own `<div data-vera-part="divider">` between two panes for a grip in it, or for a name of its own: a press anywhere in it drags but on a link, button or field of yours; `aria-disabled="true"` on it fixes that one. **`disabled`** on the view fixes them all.

**The layout is `flex`**, and each pane has its own inline. `display: block` on the view puts an end to it with no `!important`, over a dragged layout too. On a phone:

```css
@media (max-width: 40rem) {
  vera-split-view { display: block }
  vera-split-view > [data-vera-part='divider'] { display: none }
}
```

**Before the script** the panes are blocks, one after the other. `data-vera-look="none"` drops the bars' look and keeps the layout.

**With no look of ours.** `import '@vera-components/split-view/structure'` in place of `@vera-components/split-view` registers the same element with the sizes, the bars by hand and by keys, the bounds, collapsing and the events, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/split-view/split-view.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the bars: they have no size and no color, so nobody can see or press one. Give `[data-vera-part="divider"]` a width of 24 CSS px where a finger presses it, by `[aria-orientation="vertical"]`, and a height by `[aria-orientation="horizontal"]`, a line in it, a mark for `:focus-visible`, and under forced colors an edge, since a background is not drawn.

**Not here:** a bar that moves more than the two panes beside it, a grid in two directions.

`@vera-components/split-view/element` exports `defineAs(tag)`, to register the element under a tag of your own, with no side effect at import.

## As one file you can edit

`@vera-components/split-view/kit` is `<vera-split-view>` as one readable file, `kit/vera-split-view.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/split-view/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/split-view/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-split-view>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/split-view/behavior` and `@vera-components/split-view/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/split-view` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
