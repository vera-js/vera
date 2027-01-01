# @vera-components/resizer

A bar you write between two elements, which resizes one of them: a sidebar, an inspector, a console.

```html
<div style="display:flex">
  <aside id="sidebar" style="width:240px;min-width:160px;max-width:480px">…</aside>
  <div data-vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="240"
       aria-controls="sidebar" aria-label="Sidebar width"></div>
  <div style="flex:1;min-width:0">…</div>
</div>
<script type="module">
  import '@vera-components/resizer';
</script>
```

**In the document** importing the package is enough. There is no element, and nothing is set up for a bar nobody touches. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. A shadow root is adopted:

<!-- recipe -->
```js
import { adopt } from '@vera-components/resizer';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <div style="display:flex">
    <aside style="width:200px">Files</aside>
    <div data-vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="200" aria-label="Files width"></div>
    <div>Editor</div>
  </div>`;
```

**What it resizes.** The element its `aria-controls` names; with no `aria-controls`, the one before it. One that stands after the bar, an inspector on the right, grows
as the bar goes toward the other side; right to left needs nothing.

**The axis is `aria-orientation`**, which is the line's own: `vertical` stands between left and right and changes the width, `horizontal`, a separator's
default, changes the height.

**The bounds are your CSS:** `min-width` and `max-width` (or the heights) of the element. A percentage holds too, and the bar does not say it as its limit.
In a flex row, or a column with a height, the room there is bounds it too: it stops where the others are at their own minimum, so give those a `min-width`. The bar finds that limit when
it gets there, and says it as `aria-valuemax` from then until the next change; before that it says a `max-width` in pixels, or none. A row
that scrolls, wraps or grows with its content has no such limit, and a grid or a block has none either: give the element a maximum there. In such a row a `transition` of yours on the element does not run
while it grows under a hand.

**Keys.** The arrows move it 10 pixels, with Shift 50; `data-vera-step-sizes="16 64"`, on the bar or on anything around it, gives your own two. Home and End go to the bounds; with neither a maximum nor a limit from its row, End does nothing. Enter collapses the element to nothing and
brings it back at the size it had; a bar inside the element it resizes does not collapse it. In a drag, Escape puts it back. A double click gives the size back to your CSS; on the bar of a collapsed element it opens it.
`data-vera-collapsible` on the bar, split-view's word for a pane, lets a drag collapse it too: past half its minimum width (or within 12 pixels of nothing where it has none) it collapses under the hand, and dragged back out it opens. Let go collapsed, it opens later at the size it had before the drag. Without it a drag never collapses. The rule and the usual steps are split-view's, so both feel the same under one hand.

**A key of yours.** A key you cancel is left alone, so a page can keep Enter for itself: `preventDefault()` in a `keydown` listener on the bar, or in a
capturing one further out. A listener on the document that does not capture comes too late.

**What you put in the bar** is yours: a press, a double click or a key on it does nothing here. So a line or a grip that is only drawn there needs `pointer-events: none`,
and the press then lands on the bar.

**Collapsed**, the element has `data-vera-collapsed` and `hidden`, which is `until-found` where the browser has it: find-in-page reaches its text and opens it.
Take `hidden` off and it is open again. Serve both and it starts collapsed.

**`resizerresize`** fires on the bar and bubbles, once for each drag, key or double click that changed something, and when find-in-page opens it. `detail` is
`{ size, collapsed, reason }`: whole pixels (0 while collapsed), and `pointer`, `keyboard` or `find`.

**Keeping the size.** Store `detail.size` and serve it as the element's inline style; the first paint is right with no script. In a flex row
whose width changes, or a flex column whose height does, that is `flex: 0 0 300px`; elsewhere `width: 300px` or `height: 300px`. The bar writes that same one
property and nothing else, so a rule in a media query that has to win over a dragged size needs `!important`.

**Where it does nothing.** A grid track of `fr` or a fixed length does not follow its item: use `auto`. The element shrinks within its track while it is dragged, and
at the end it is put back and nothing is told. Inside a `transform: scale()` the drag and the size are not of one measure.

**Words.** A screen reader hears "240 pixels" and "Collapsed". `data-vera-value-text="{count} px"` and `data-vera-collapsed-text` on the bar are your own;
`data-vera-value-text-one`, `-few`, `-other` and so on are the plural forms of the language around it.

**Off:** `aria-disabled="true"` on the bar.

**The look** is a line of 1 pixel in `--vera-border` with a wider place to press, wider still for touch, and `--vera-focus` when focused.
`data-vera-look="none"` on the bar or around it leaves the cursor. `@vera-components/resizer/resizer.css` is the same sheet for a `<link>`.

## The tag, `<vera-resizer>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-resizer>` is the bar between the two.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/resizer/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-resizer>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/resizer/behavior` and `@vera-components/resizer/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<div style="display: flex">
  <aside id="files" style="inline-size: 240px">…</aside>
  <vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="240" aria-controls="files" aria-label="Files width" collapsible></vera-resizer>
  <main style="flex: 1">…</main>
</div>
```

`collapsible`, `step-sizes`, `value-text` (with `-one`, `-few` and so on) and `collapsed-text` are the options of the marks with those names.

What it does comes from `@vera-components/resizer/behavior`: this package without the look, and the tag's setup. That entry can change in a minor version while this
package is below 1.0. The tag needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look with
no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
